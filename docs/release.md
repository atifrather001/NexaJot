# Release

## Artifacts

| Platform | Artifact | Notes |
|----------|----------|-------|
| macOS (Apple Silicon + Intel) | `Jotly by NexaSecureAI_<version>_aarch64.dmg` / `_x64.dmg` | DMG with branded background, app + Applications symlink |
| Windows 10/11 | `Jotly by NexaSecureAI_<version>_x64-setup.exe` (NSIS) and `.msi` (WiX) | per-user install, no admin prompt |

## Versioning

`tauri.conf.json` `version` + `CHANGELOG.md` move together. Pre-1.0 phases use
minor bumps (0.1.0 … 0.11.0).

## Web version

`docs/app` is the built web version. GitHub Pages serves it at
<https://atifrather001.github.io/NexaJot/app/> once it is on `main`. Rebuild and
commit it in the same pull request as every version bump, so its version and
**Check for Updates** match the release:

```bash
cd apps/desktop && npm ci && npm run build:web
```

## macOS: sign + notarize

1. Import the **Developer ID Application** certificate into the CI keychain:
   ```bash
   security create-keychain -p "$KEYCHAIN_PW" build.keychain
   security import cert.p12 -k build.keychain -P "$CERT_PW" -T /usr/bin/codesign
   security set-key-partition-list -S apple-tool:,apple: -s -k "$KEYCHAIN_PW" build.keychain
   ```
2. Pass signing identity at build time:
   ```bash
   APPLE_SIGNING_IDENTITY="Developer ID Application: NexaSecureAI LLC (TEAMID)" \
   APPLE_ID="release@nexasecureai.com" APPLE_PASSWORD="app-specific-password" \
   APPLE_TEAM_ID="TEAMID" pnpm tauri build
   ```
3. Tauri signs with the hardened runtime and the entitlements in
   `apps/desktop/src-tauri/entitlements.plist`, then notarizes via the Apple ID.
4. Verify:
   ```bash
   spctl --assess --type execute --verbose=4 "Jotly by NexaSecureAI.app"   # accepted
   codesign --verify --deep --strict --verbose=2 "Jotly by NexaSecureAI.app"
   xcrun stapler validate "Jotly by NexaSecureAI.dmg"
   ```

> `entitlements.plist` grants: network client/server (sync + clipper loopback),
> user-selected files, audio input (voice notes), biometric (Touch ID unlock),
> keychain access group, and JIT for the WebView. App Sandbox is off because the
> app needs to bind a loopback port and read the notes database directly.

## Windows: sign

1. Provide an Authenticode certificate thumbprint via
   `WINDOWS_CERTIFICATE_THUMBPRINT` (or a `.pfx` through `WINDOWS_CERTIFICATE`).
2. Tauri signs both the NSIS `.exe` and the WiX `.msi` (SHA-256, timestamped).
3. Verify:
   ```powershell
   Get-AuthenticodeSignature "Jotly by NexaSecureAI_0.11.0_x64-setup.exe" | Format-List
   ```

## Updates

The app never updates itself. **Check for Updates** (`src-tauri/src/updates.rs`)
reads the newest published GitHub release, downloads the installer for the
computer into Downloads, checks it against the SHA-256 GitHub publishes for the
file, and opens it. The user finishes the install.

- Keep the file names the release workflow gives the `.dmg`, `-setup.exe` and
  `.msi`. A copy in Program Files gets the `.msi`, every other Windows copy the
  `-setup.exe`.
- Drafts and pre-releases are ignored. Until a file is attached, computers that
  need it are told that it isn't available yet.
- No updater signing key is needed, so `createUpdaterArtifacts` stays `false`.

## CI

`.github/workflows/ci.yml` builds both platforms and uploads artifacts. The
`bench` job enforces the section-2 budgets (installer size, cold start, idle
memory, search latency). A release is cut only when the bench job is green and
`cargo audit` / `pnpm audit` are clean.

## Pre-release checklist

- [ ] All tests pass (`cargo test --workspace`, `node --test` for tokens/i18n/clipper).
- [ ] Contrast test green (WCAG 2.2 AA).
- [ ] Bench budgets within target (Apple Silicon + Windows).
- [ ] CHANGELOG entry written.
- [ ] DMG notarized + stapled; MSI/EXE signed.
- [ ] DMG, setup EXE and MSI all attached to the published release.
- [ ] `THIRD_PARTY_LICENSES.md` regenerated.
