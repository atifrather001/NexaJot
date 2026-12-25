//! Check for Updates: one click finds the newest GitHub release, downloads the
//! installer for this computer into Downloads, checks it against the SHA-256
//! GitHub publishes for it, and opens it. The user finishes the install.
//!
//! Nothing runs on its own: the network is only used after a click. The result
//! shows in a small window of its own (`updates.html`).

use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{Emitter, Manager};

const APP: &str = "NexaJot";
const REPO: &str = "https://github.com/atifrather001/NexaJot";
const API: &str = "https://api.github.com/repos/atifrather001/NexaJot/releases/latest";
/// The update window's label.
pub const WINDOW: &str = "updates";
/// Give up when nothing arrives for this long.
const STALL: Duration = Duration::from_secs(60);

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum Status {
    Idle,
    Checking,
    Current {
        version: String,
    },
    Downloading {
        version: String,
        received: u64,
        total: u64,
    },
    Ready {
        version: String,
        opened: bool,
        mac: bool,
    },
    Error {
        message: String,
    },
}

impl Status {
    fn busy(&self) -> bool {
        matches!(self, Status::Checking | Status::Downloading { .. })
    }
}

#[derive(Default)]
pub struct Updates(Mutex<Inner>);

struct Inner {
    status: Status,
    /// Counts checks, so a cancelled one can't report anything any more.
    run: u64,
    task: Option<tauri::async_runtime::JoinHandle<()>>,
}

impl Default for Inner {
    fn default() -> Self {
        Inner {
            status: Status::Idle,
            run: 0,
            task: None,
        }
    }
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    #[serde(default)]
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    #[serde(default)]
    state: String,
    size: u64,
    digest: Option<String>,
    browser_download_url: String,
}

fn parse_version(v: &str) -> Option<(u64, u64, u64)> {
    let mut parts = v
        .trim()
        .trim_start_matches('v')
        .split('.')
        .map(|p| p.parse().ok());
    let version = (parts.next()??, parts.next()??, parts.next()??);
    parts.next().is_none().then_some(version)
}

/// The release file for this computer, as named by the release workflow.
/// `msi`: this copy was installed with the MSI package.
fn installer_name(version: &str, os: &str, msi: bool) -> Option<String> {
    let end = match os {
        "macos" => "universal.dmg",
        "windows" if msi => "x64_en-US.msi",
        "windows" => "x64-setup.exe",
        _ => return None,
    };
    Some(format!("NexaJot.by.NexaSecureAI_{version}_{end}"))
}

/// The MSI installs for everyone, in Program Files. The setup .exe installs for
/// one user, so opening it there would leave two copies of NexaJot.
fn installed_by_msi() -> bool {
    let (Ok(exe), Some(dir)) = (std::env::current_exe(), std::env::var_os("ProgramFiles")) else {
        return false;
    };
    cfg!(windows) && exe.starts_with(dir)
}

fn sha256_of(path: &Path) -> std::io::Result<String> {
    let mut file = std::fs::File::open(path)?;
    let mut hash = Sha256::new();
    let mut buf = vec![0; 1 << 20];
    loop {
        match file.read(&mut buf)? {
            0 => return Ok(format!("{:x}", hash.finalize())),
            n => hash.update(&buf[..n]),
        }
    }
}

fn disk_error(e: std::io::Error) -> String {
    match e.kind() {
        ErrorKind::StorageFull | ErrorKind::QuotaExceeded => {
            "There isn't enough free disk space for the download.".into()
        }
        _ => format!("{APP} can't save to your Downloads folder."),
    }
}

fn offline(_: reqwest::Error) -> String {
    "Couldn't reach GitHub. Check your internet connection and try again.".into()
}

/// A half-finished download, removed unless it was completed (also when the
/// check is cancelled, which drops it).
struct Part(PathBuf);

impl Drop for Part {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

/// Everything a check depends on, so tests can use a made-up GitHub.
struct Check<'a> {
    api: &'a str,
    repo: &'a str,
    current: &'a str,
    installer: &'a (dyn Fn(&str) -> Option<String> + Sync),
    downloads: &'a Path,
}

impl Check<'_> {
    /// The verified installer of a newer version, or None when up to date.
    async fn run(
        &self,
        mut progress: impl FnMut(&str, u64, u64),
    ) -> Result<Option<(String, PathBuf)>, String> {
        let client = reqwest::Client::builder()
            .user_agent(APP)
            .connect_timeout(Duration::from_secs(20))
            .read_timeout(STALL)
            .build()
            .map_err(offline)?;

        let res = client.get(self.api).send().await.map_err(offline)?;
        match res.status().as_u16() {
            200 => {}
            403 | 429 => {
                return Err(
                    "GitHub is limiting requests from your network. Try again in an hour.".into(),
                )
            }
            code => {
                return Err(format!(
                    "GitHub couldn't be checked (error {code}). Try again later."
                ))
            }
        }
        let body = res.bytes().await.map_err(offline)?;
        let unreadable = || "GitHub's answer couldn't be read. Try again later.".to_string();
        let release: Release = serde_json::from_slice(&body).map_err(|_| unreadable())?;
        let newest = parse_version(&release.tag_name).ok_or_else(unreadable)?;
        if parse_version(self.current).is_none_or(|current| newest <= current) {
            return Ok(None);
        }
        let version = format!("{}.{}.{}", newest.0, newest.1, newest.2);

        let name = (self.installer)(&version);
        let asset = release
            .assets
            .iter()
            .find(|a| Some(&a.name) == name.as_ref() && a.state != "starter")
            .ok_or_else(|| {
                format!("{APP} {version} is out, but its installer for this computer isn't available yet. Try again later.")
            })?;
        let digest = asset
            .digest
            .as_deref()
            .and_then(|d| d.strip_prefix("sha256:"))
            .map(str::to_ascii_lowercase)
            .filter(|d| d.len() == 64 && d.bytes().all(|b| b.is_ascii_hexdigit()));
        let ours = format!("{}/releases/download/", self.repo).to_ascii_lowercase();
        let trusted = asset
            .browser_download_url
            .to_ascii_lowercase()
            .starts_with(&ours);
        let Some(digest) = digest.filter(|_| trusted) else {
            return Err(format!(
                "The {version} installer couldn't be verified, so it wasn't downloaded."
            ));
        };

        // Already downloaded earlier? Use it. A different file with that name is left alone.
        let (stem, ext) = asset.name.rsplit_once('.').unwrap_or((&asset.name, ""));
        let mut file = self.downloads.join(&asset.name);
        let mut number = 2;
        while file.exists() {
            if sha256_of(&file).is_ok_and(|d| d == digest) {
                return Ok(Some((version, file)));
            }
            file = self.downloads.join(format!("{stem} ({number}).{ext}"));
            number += 1;
        }

        progress(&version, 0, asset.size);
        let mut res = client
            .get(&asset.browser_download_url)
            .send()
            .await
            .map_err(offline)?;
        if res.status().as_u16() != 200 {
            return Err(format!(
                "The download failed (error {}). Try again later.",
                res.status().as_u16()
            ));
        }
        std::fs::create_dir_all(self.downloads).map_err(disk_error)?;
        let mut part_name = file.clone().into_os_string();
        part_name.push(".download");
        // Declared before the open file, so the file is closed before it is removed.
        let part = Part(part_name.into());
        let mut out = std::fs::File::create(&part.0).map_err(disk_error)?;
        let mut hash = Sha256::new();
        let (mut received, mut shown) = (0u64, Instant::now());
        while let Some(chunk) = res.chunk().await.map_err(offline)? {
            hash.update(&chunk);
            out.write_all(&chunk).map_err(disk_error)?;
            received += chunk.len() as u64;
            if shown.elapsed() > Duration::from_millis(150) {
                shown = Instant::now();
                progress(&version, received, asset.size);
            }
        }
        drop(out);
        if format!("{:x}", hash.finalize()) != digest {
            return Err("The download was damaged, so it was deleted. Try again.".into());
        }
        std::fs::rename(&part.0, &file).map_err(disk_error)?;
        Ok(Some((version, file)))
    }
}

/// Open the installer. False when the system couldn't.
fn open_installer(file: &Path) -> bool {
    use std::process::Command;
    if cfg!(target_os = "macos") {
        return Command::new("open")
            .arg(file)
            .status()
            .is_ok_and(|s| s.success());
    }
    let mut cmd = if file.extension().is_some_and(|e| e == "msi") {
        let mut c = Command::new("msiexec");
        c.arg("/i").arg(file);
        c
    } else {
        Command::new(file)
    };
    cmd.spawn().is_ok()
}

/// Show the installer in its folder.
fn reveal(file: &Path) {
    use std::process::Command;
    let _ = if cfg!(target_os = "macos") {
        Command::new("open").arg("-R").arg(file).spawn()
    } else {
        Command::new("explorer")
            .arg(file.parent().unwrap_or(file))
            .spawn()
    };
}

fn set(app: &tauri::AppHandle, run: u64, status: Status) {
    let updates = app.state::<Updates>();
    let mut inner = updates.0.lock().unwrap();
    if inner.run == run {
        inner.status = status.clone();
        let _ = app.emit_to(WINDOW, "updates-state", status);
    }
}

fn start(app: &tauri::AppHandle) {
    let updates = app.state::<Updates>();
    let mut inner = updates.0.lock().unwrap();
    if inner.status.busy() {
        return;
    }
    inner.run += 1;
    inner.status = Status::Checking;
    let _ = app.emit_to(WINDOW, "updates-state", Status::Checking);
    let (app, run) = (app.clone(), inner.run);
    inner.task = Some(tauri::async_runtime::spawn(async move {
        let current = app.package_info().version.to_string();
        let result = match app.path().download_dir() {
            Err(_) => Err(format!("{APP} can't find your Downloads folder.")),
            Ok(downloads) => {
                Check {
                    api: API,
                    repo: REPO,
                    current: &current,
                    installer: &|v| installer_name(v, std::env::consts::OS, installed_by_msi()),
                    downloads: &downloads,
                }
                .run(|version, received, total| {
                    let version = version.to_string();
                    set(
                        &app,
                        run,
                        Status::Downloading {
                            version,
                            received,
                            total,
                        },
                    )
                })
                .await
            }
        };
        let status = match result {
            Ok(None) => Status::Current { version: current },
            Ok(Some((version, file))) => {
                let opened = open_installer(&file);
                if !opened {
                    reveal(&file);
                }
                Status::Ready {
                    version,
                    opened,
                    mac: cfg!(target_os = "macos"),
                }
            }
            Err(message) => Status::Error { message },
        };
        set(&app, run, status);
    }));
}

/// Stop a check or download. Called when the update window closes.
pub fn cancel(app: &tauri::AppHandle) {
    let updates = app.state::<Updates>();
    let mut inner = updates.0.lock().unwrap();
    if inner.status.busy() {
        inner.run += 1;
        inner.status = Status::Idle;
        if let Some(task) = inner.task.take() {
            task.abort();
        }
    }
}

/// Check now and show the result in the update window. The window is made on
/// another thread: on Windows, making one inside an event handler hangs.
pub fn show(app: &tauri::AppHandle) {
    start(app);
    if let Some(win) = app.get_webview_window(WINDOW) {
        let _ = win.show();
        let _ = win.set_focus();
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        let made = tauri::WebviewWindowBuilder::new(
            &app,
            WINDOW,
            tauri::WebviewUrl::App("updates.html".into()),
        )
        .title("Check for Updates")
        .inner_size(460.0, 170.0)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .center()
        .focused(true)
        .build();
        if let Err(e) = made {
            tracing::warn!("update window failed to open: {e}");
        }
    });
}

#[tauri::command]
pub async fn check_for_updates(app: tauri::AppHandle) {
    show(&app);
}

#[tauri::command]
pub fn updates_state(updates: tauri::State<'_, Updates>) -> Status {
    updates.0.lock().unwrap().status.clone()
}

/// A button in the update window: "retry", "quit" or "close".
#[tauri::command]
pub async fn updates_act(app: tauri::AppHandle, action: String) {
    match action.as_str() {
        "retry" => start(&app),
        "quit" => app.exit(0),
        _ => {
            if let Some(win) = app.get_webview_window(WINDOW) {
                let _ = win.close();
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::StatusCode;
    use axum::routing::get;

    const NAME: &str = "NexaJot.by.NexaSecureAI_9.0.0_universal.dmg";

    fn body() -> Vec<u8> {
        b"installer".repeat(50_000)
    }

    /// What the made-up GitHub answers.
    struct Fake {
        tag: &'static str,
        name: &'static str,
        digest: Option<String>,
        url: Option<&'static str>,
        code: u16,
        served: Vec<u8>,
    }

    impl Default for Fake {
        fn default() -> Self {
            Fake {
                tag: "v9.0.0",
                name: NAME,
                digest: Some(format!("sha256:{:x}", Sha256::digest(body()))),
                url: None,
                code: 200,
                served: body(),
            }
        }
    }

    type Outcome = Result<Option<(String, PathBuf)>, String>;

    async fn check(fake: Fake, dir: &Path) -> (Outcome, Vec<u64>) {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}/NexaJot", listener.local_addr().unwrap());
        let link = fake.url.map(String::from);
        let link = link.unwrap_or(format!("{base}/releases/download/v9.0.0/{NAME}"));
        let release = serde_json::json!({ "tag_name": fake.tag, "assets": [{
            "name": fake.name, "state": "uploaded", "size": body().len(),
            "digest": fake.digest, "browser_download_url": link,
        }]});
        let (code, served) = (StatusCode::from_u16(fake.code).unwrap(), fake.served);
        let router = axum::Router::new()
            .route(
                "/NexaJot/latest",
                get(move || async move { release.to_string() }),
            )
            .route(
                "/NexaJot/releases/download/v9.0.0/{file}",
                get(move || async move { (code, served) }),
            );
        let server = tokio::spawn(async move { axum::serve(listener, router).await });
        let mut seen = vec![];
        let result = Check {
            api: &format!("{base}/latest"),
            repo: &base,
            current: "0.40.0",
            installer: &|v| installer_name(v, "macos", false),
            downloads: dir,
        }
        .run(|_, received, _| seen.push(received))
        .await;
        server.abort();
        (result, seen)
    }

    fn files(dir: &Path) -> Vec<String> {
        let mut names: Vec<_> = std::fs::read_dir(dir)
            .unwrap()
            .map(|f| f.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        names
    }

    #[test]
    fn versions_and_installer_names() {
        assert!(parse_version("v0.40.0") > parse_version("0.39.9"));
        assert!(parse_version("1.10.0") > parse_version("1.9.9"));
        for bad in ["", "1.2", "1.2.3.4", "1.2.3-beta", "nightly"] {
            assert_eq!(parse_version(bad), None, "{bad}");
        }
        let name = |os, msi| installer_name("0.39.0", os, msi);
        // The names on the 0.39.0 release.
        assert_eq!(
            name("macos", false).unwrap(),
            "NexaJot.by.NexaSecureAI_0.39.0_universal.dmg"
        );
        assert_eq!(
            name("windows", false).unwrap(),
            "NexaJot.by.NexaSecureAI_0.39.0_x64-setup.exe"
        );
        assert_eq!(
            name("windows", true).unwrap(),
            "NexaJot.by.NexaSecureAI_0.39.0_x64_en-US.msi"
        );
        assert_eq!(name("linux", false), None);
    }

    #[tokio::test]
    async fn downloads_once_and_reuses_the_file() {
        let dir = tempfile::tempdir().unwrap();
        let (result, seen) = check(Fake::default(), dir.path()).await;
        let expected = Ok(Some(("9.0.0".to_string(), dir.path().join(NAME))));
        assert_eq!(result, expected);
        assert_eq!(seen[0], 0);
        assert_eq!(std::fs::read(dir.path().join(NAME)).unwrap(), body());
        assert_eq!(files(dir.path()), [NAME]);

        let (result, seen) = check(Fake::default(), dir.path()).await;
        assert_eq!(result, expected);
        assert!(seen.is_empty(), "nothing is downloaded again");
    }

    #[tokio::test]
    async fn another_file_with_the_same_name_is_kept() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join(NAME), "mine").unwrap();
        let (result, _) = check(Fake::default(), dir.path()).await;
        let file = result.unwrap().unwrap().1;
        assert!(file.ends_with("NexaJot.by.NexaSecureAI_9.0.0_universal (2).dmg"));
        assert_eq!(std::fs::read(dir.path().join(NAME)).unwrap(), b"mine");
    }

    #[tokio::test]
    async fn up_to_date() {
        let dir = tempfile::tempdir().unwrap();
        for tag in ["v0.40.0", "v0.39.0"] {
            let fake = Fake {
                tag,
                ..Fake::default()
            };
            assert_eq!(check(fake, dir.path()).await.0, Ok(None));
        }
        assert!(files(dir.path()).is_empty());
    }

    #[tokio::test]
    async fn nothing_unverified_is_kept() {
        let dir = tempfile::tempdir().unwrap();
        let d = Fake::default;
        let cases = [
            (
                "damaged",
                Fake {
                    served: b"x".to_vec(),
                    ..d()
                },
            ),
            (
                "verified",
                Fake {
                    digest: None,
                    ..d()
                },
            ),
            (
                "verified",
                Fake {
                    digest: Some("sha256:12".into()),
                    ..d()
                },
            ),
            (
                "verified",
                Fake {
                    url: Some("https://example.com/x.dmg"),
                    ..d()
                },
            ),
            (
                "isn't available yet",
                Fake {
                    name: "other.zip",
                    ..d()
                },
            ),
            ("error 404", Fake { code: 404, ..d() }),
            (
                "couldn't be read",
                Fake {
                    tag: "nightly",
                    ..d()
                },
            ),
        ];
        for (expected, fake) in cases {
            let message = check(fake, dir.path()).await.0.unwrap_err();
            assert!(message.contains(expected), "{message}");
            assert!(files(dir.path()).is_empty());
        }
    }

    /// Cancelling drops the check; the half-written file must go with it.
    #[tokio::test]
    async fn cancelling_leaves_nothing_behind() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let dir = tempfile::tempdir().unwrap();
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}/NexaJot", listener.local_addr().unwrap());
        let release = serde_json::json!({ "tag_name": "v9.0.0", "assets": [{
            "name": NAME, "state": "uploaded", "size": 1_000_000,
            "digest": format!("sha256:{}", "0".repeat(64)),
            "browser_download_url": format!("{base}/releases/download/v9.0.0/{NAME}"),
        }]})
        .to_string();
        tokio::spawn(async move {
            // The release, then a download that stops half way.
            for (length, body) in [
                (release.len(), release.into_bytes()),
                (1_000_000, vec![7; 500_000]),
            ] {
                let (mut socket, _) = listener.accept().await.unwrap();
                let _ = socket.read(&mut [0; 4096]).await;
                let head = format!(
                    "HTTP/1.1 200 OK\r\nContent-Length: {length}\r\nConnection: close\r\n\r\n"
                );
                socket.write_all(head.as_bytes()).await.unwrap();
                socket.write_all(&body).await.unwrap();
                if length > body.len() {
                    std::future::pending::<()>().await;
                }
            }
        });
        let api = format!("{base}/latest");
        let check = Check {
            api: &api,
            repo: &base,
            current: "0.40.0",
            installer: &|v| installer_name(v, "macos", false),
            downloads: dir.path(),
        };
        let mut run = Box::pin(check.run(|_, _, _| ()));
        let written = async {
            while files(dir.path()).is_empty() {
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        };
        tokio::select! {
            _ = &mut run => panic!("the download can't finish"),
            _ = written => {}
        }
        assert_eq!(files(dir.path()), [format!("{NAME}.download")]);
        drop(run);
        assert!(files(dir.path()).is_empty());
    }
}
