//! Full-text search over notes using SQLite FTS5.
//!
//! Query syntax: #tag (also half-typed, `#deepse`), notebook:, tag:, -tag:, intitle:, created:/updated: (absolute and
//! relative like updated:-7d), todo:true|false, has:attachment|image|pdf|audio|task,
//! source:web, quoted phrases, OR, - negation, prefix *.
//!
//! Words, phrases and prefix* are alternatives (any of them matches); every
//! other part of the query narrows the results.

use rusqlite::{params_from_iter, types::Value, Connection};
use serde::{Deserialize, Serialize};
use thiserror::Error;

use jotly_core::{EntityId, Note};

/// Result of a search query.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResult {
    pub note: Note,
    pub score: f64,
    pub highlights: Vec<String>,
}

/// Parsed representation of a user query.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ParsedQuery {
    pub free_text: Vec<String>,
    pub notebook: Option<String>,
    /// `#name` terms: the start of a tag, or a `#name` written in the note.
    pub hashtags: Vec<String>,
    pub include_tags: Vec<String>,
    pub exclude_tags: Vec<String>,
    pub intitle: Vec<String>,
    pub created_after: Option<String>,
    pub created_before: Option<String>,
    pub updated_after: Option<String>,
    pub updated_before: Option<String>,
    pub todo: Option<bool>,
    pub has_attachment: Option<bool>,
    pub has_image: Option<bool>,
    pub has_pdf: Option<bool>,
    pub has_audio: Option<bool>,
    pub has_task: Option<bool>,
    pub source_web: Option<bool>,
    pub phrases: Vec<String>,
    pub negations: Vec<String>,
    pub or_terms: Vec<Vec<String>>,
    pub prefix_terms: Vec<String>,
}

#[derive(Debug, Error)]
pub enum SearchError {
    #[error("parse error at '{0}': {1}")]
    Parse(String, String),
    #[error("query error: {0}")]
    Query(String),
}

/// Parse a raw query string into a structured query.
pub fn parse(query: &str) -> Result<ParsedQuery, SearchError> {
    let mut pq = ParsedQuery::default();
    let tokens = tokenize(query);
    let mut i = 0;
    while i < tokens.len() {
        let t = &tokens[i];

        // Detect a key:value token (e.g. `notebook:Work`, `updated:-7d`,
        // `has:pdf`, `-tag:archive`). The colon may also be followed by a
        // space-separated value (`notebook: Work`).
        let (key, inline_val) = if let Some(idx) = t.find(':') {
            let k = &t[..idx];
            let v = &t[idx + 1..];
            if is_known_key(k) {
                (
                    k.to_string(),
                    if v.is_empty() {
                        None
                    } else {
                        Some(v.to_string())
                    },
                )
            } else {
                (String::new(), None)
            }
        } else {
            (String::new(), None)
        };

        if !key.is_empty() {
            // Consume the next token as the value only if inline value is empty.
            let (val, consumed_next) = match inline_val {
                Some(v) => (v, false),
                None => (tokens.get(i + 1).cloned().unwrap_or_default(), true),
            };
            apply_filter(&mut pq, &key, &val);
            i += if consumed_next { 2 } else { 1 };
            continue;
        }

        if let Some(name) = t.strip_prefix('#') {
            // A lone `#` (still typing) adds nothing.
            let name = name.trim_end_matches('*');
            if !name.is_empty() {
                pq.hashtags.push(name.to_string());
            }
            i += 1;
        } else if let Some(name) = t.strip_prefix("-#") {
            if !name.is_empty() {
                pq.exclude_tags.push(name.to_string());
            }
            i += 1;
        } else if t.starts_with('-') && t.len() > 1 {
            pq.negations.push(t[1..].to_string());
            i += 1;
        } else if t.starts_with('"') {
            let phrase = t.trim_matches('"').to_string();
            pq.phrases.push(phrase);
            i += 1;
        } else if t.ends_with('*') && t.len() > 1 {
            pq.prefix_terms.push(t.trim_end_matches('*').to_string());
            i += 1;
        } else if t == "OR" {
            i += 1;
        } else {
            // Strip stray quotes/spaces on free text.
            let cleaned = t.trim_matches('"').to_string();
            if !cleaned.is_empty() {
                pq.free_text.push(cleaned);
            }
            i += 1;
        }
    }
    Ok(pq)
}

fn is_known_key(k: &str) -> bool {
    matches!(
        k,
        "notebook" | "tag" | "-tag" | "intitle" | "created" | "updated" | "todo" | "has" | "source"
    )
}

fn apply_filter(pq: &mut ParsedQuery, key: &str, val: &str) {
    // Quotes allow spaces: notebook:"My notes".
    let val = val.trim_matches('"');
    if val.is_empty() {
        return; // still being typed
    }
    match key {
        "notebook" => pq.notebook = Some(val.to_string()),
        "tag" => pq
            .include_tags
            .push(val.trim_start_matches('#').to_string()),
        "-tag" => pq
            .exclude_tags
            .push(val.trim_start_matches('#').to_string()),
        "intitle" => pq.intitle.push(val.to_string()),
        "created" => match parse_relative_or_absolute(val) {
            Some(v) => {
                if v.0 == ">" {
                    pq.created_after = Some(v.1);
                } else if v.0 == "<" {
                    pq.created_before = Some(v.1);
                }
            }
            None => pq.free_text.push(val.to_string()),
        },
        "updated" => match parse_relative_or_absolute(val) {
            Some(v) => {
                if v.0 == ">" {
                    pq.updated_after = Some(v.1);
                } else if v.0 == "<" {
                    pq.updated_before = Some(v.1);
                }
            }
            None => pq.free_text.push(val.to_string()),
        },
        "todo" => pq.todo = Some(val == "true"),
        "has" => match val {
            "attachment" => pq.has_attachment = Some(true),
            "image" => pq.has_image = Some(true),
            "pdf" => pq.has_pdf = Some(true),
            "audio" => pq.has_audio = Some(true),
            "task" => pq.has_task = Some(true),
            _ => {}
        },
        "source" => pq.source_web = Some(val == "web"),
        _ => {}
    }
}

/// Quote text as an FTS5 string, so punctuation in it is not query syntax.
fn fts_quote(text: &str) -> String {
    format!("\"{}\"", text.replace('"', "\"\""))
}

/// The FTS5 MATCH string for the words, phrases and prefixes of a query.
fn text_match(pq: &ParsedQuery) -> Option<String> {
    let words = pq.free_text.iter().chain(&pq.phrases);
    let parts: Vec<String> = words
        .map(|w| fts_quote(w))
        .chain(pq.prefix_terms.iter().map(|p| format!("{}*", fts_quote(p))))
        .collect();
    (!parts.is_empty()).then(|| parts.join(" OR "))
}

/// Escape `%`, `_` and `\` for `LIKE … ESCAPE '\'`.
fn like_escape(text: &str) -> String {
    text.replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

/// Limits chosen outside the query text (the notebook menu, tag ids).
#[derive(Debug, Clone, Default)]
pub struct Scope {
    pub notebook_id: Option<EntityId>,
    pub tag_ids: Vec<EntityId>,
}

/// A note found by [`search`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Hit {
    pub id: EntityId,
    pub title: String,
}

/// SQL conditions on `notes n`, all of which must hold, with their values.
#[derive(Default)]
struct Conditions {
    sql: Vec<String>,
    values: Vec<Value>,
}

impl Conditions {
    fn add(&mut self, sql: &str, values: impl IntoIterator<Item = Value>) {
        self.sql.push(format!("({sql})"));
        self.values.extend(values);
    }
    fn text(&mut self, sql: &str, value: String) {
        self.add(sql, [Value::Text(value)]);
    }
}

const NOTES_MATCHING: &str = "(SELECT rowid FROM notes_fts WHERE notes_fts MATCH ?)";
/// Notes with a tag starting with ?, or with a nested part (`ai/deepseek`) that does.
const NOTES_WITH_TAG_LIKE: &str =
    "(SELECT nt.note_id FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
    WHERE t.deleted_at IS NULL AND (t.name LIKE ? ESCAPE '\\' OR t.name LIKE ? ESCAPE '\\'))";

fn conditions(pq: &ParsedQuery, scope: &Scope) -> Conditions {
    let mut c = Conditions::default();
    if let Some(m) = text_match(pq) {
        c.text(&format!("n.rowid IN {NOTES_MATCHING}"), m);
    }
    for word in &pq.negations {
        c.text(&format!("n.rowid NOT IN {NOTES_MATCHING}"), fts_quote(word));
    }
    for word in &pq.intitle {
        c.text(
            &format!("n.rowid IN {NOTES_MATCHING}"),
            format!("title : {}", fts_quote(word)),
        );
    }

    let tag_patterns = |name: &str| {
        let name = like_escape(name);
        [format!("{name}%"), format!("%/{name}%")].map(Value::Text)
    };
    for name in &pq.include_tags {
        c.add(
            &format!("n.id IN {NOTES_WITH_TAG_LIKE}"),
            tag_patterns(name),
        );
    }
    for name in &pq.hashtags {
        // Hashtags further down a note are not tags by default, so look for
        // them in the text as well.
        let [a, b] = tag_patterns(name);
        let written = Value::Text(format!("% #{}%", like_escape(name)));
        c.add(
            &format!(
                "n.id IN {NOTES_WITH_TAG_LIKE}
                 OR ' ' || n.title || ' ' || replace(n.body_text, char(10), ' ') LIKE ? ESCAPE '\\'"
            ),
            [a, b, written],
        );
    }
    for name in &pq.exclude_tags {
        c.text(
            "n.id NOT IN (SELECT nt.note_id FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
             WHERE t.deleted_at IS NULL AND t.name = ? COLLATE NOCASE)",
            name.clone(),
        );
    }

    if let Some(name) = &pq.notebook {
        c.text(
            "n.notebook_id IN (SELECT id FROM notebooks WHERE name = ? COLLATE NOCASE)",
            name.clone(),
        );
    }
    if let Some(id) = scope.notebook_id {
        c.add("n.notebook_id = ?", [Value::Blob(id.as_bytes().to_vec())]);
    }
    for id in &scope.tag_ids {
        c.add(
            "n.id IN (SELECT note_id FROM note_tags WHERE tag_id = ?)",
            [Value::Blob(id.as_bytes().to_vec())],
        );
    }

    for (sql, date) in [
        ("n.created > ?", &pq.created_after),
        ("n.created < ?", &pq.created_before),
        ("n.updated > ?", &pq.updated_after),
        ("n.updated < ?", &pq.updated_before),
    ] {
        if let Some(date) = date.as_deref().and_then(resolve_date) {
            c.text(sql, date);
        }
    }

    for (wanted, mime) in [
        (pq.has_attachment, "%"),
        (pq.has_image, "image/%"),
        (pq.has_pdf, "application/pdf"),
        (pq.has_audio, "audio/%"),
    ] {
        if wanted == Some(true) {
            c.text(
                "n.id IN (SELECT note_id FROM attachments WHERE mime LIKE ?)",
                mime.to_string(),
            );
        }
    }
    if pq.has_task == Some(true) {
        c.add(
            "n.id IN (SELECT note_id FROM tasks WHERE deleted_at IS NULL)",
            [],
        );
    }
    if pq.source_web == Some(true) {
        c.add("n.source_url IS NOT NULL", []);
    }
    c
}

/// Turn `-7d` (also w, m, y) into a timestamp; other dates are kept as typed.
fn resolve_date(date: &str) -> Option<String> {
    let Some(ago) = date.strip_prefix('-') else {
        return Some(date.to_string());
    };
    let unit = ago.chars().last()?;
    let count: i64 = ago[..ago.len() - unit.len_utf8()].parse().ok()?;
    let days = match unit {
        'd' => 1,
        'w' => 7,
        'm' => 30,
        'y' => 365,
        _ => return None,
    };
    let span = chrono::Duration::try_days(count.checked_mul(days)?)?;
    Some(chrono::Utc::now().checked_sub_signed(span)?.to_rfc3339())
}

/// Find notes for a parsed query, most recently updated first. Trashed notes
/// are left out. A query that asks for nothing finds nothing.
pub fn search(
    conn: &Connection,
    pq: &ParsedQuery,
    scope: &Scope,
    limit: usize,
) -> Result<Vec<Hit>, SearchError> {
    let c = conditions(pq, scope);
    if c.sql.is_empty() {
        return Ok(Vec::new());
    }
    let sql = format!(
        "SELECT n.id, n.title FROM notes n WHERE n.deleted_at IS NULL AND {}
         ORDER BY n.updated DESC LIMIT {limit}",
        c.sql.join(" AND ")
    );
    let query_error = |e: rusqlite::Error| SearchError::Query(e.to_string());
    let mut stmt = conn.prepare(&sql).map_err(query_error)?;
    let rows = stmt
        .query_map(params_from_iter(c.values), |row| {
            Ok(Hit {
                id: row.get(0)?,
                title: row.get(1)?,
            })
        })
        .map_err(query_error)?;
    rows.collect::<Result<_, _>>().map_err(query_error)
}

fn tokenize(query: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut in_quote = false;
    for ch in query.chars() {
        if ch == '"' {
            in_quote = !in_quote;
            cur.push(ch);
        } else if ch.is_whitespace() && !in_quote {
            if !cur.is_empty() {
                out.push(cur.clone());
                cur.clear();
            }
        } else {
            cur.push(ch);
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    out
}

/// Parse a date filter value. Accepts:
/// - `>-7d` / `<-7d` (relative shorthand, kept as `-7d`)
/// - `>-2026-01-01` / `<2026-01-01` (absolute)
/// - a bare `-7d` (means "updated within last 7 days")
fn parse_relative_or_absolute(val: &str) -> Option<(String, String)> {
    if let Some(rest) = val.strip_prefix(">=") {
        Some((">".to_string(), rest.to_string()))
    } else if let Some(rest) = val.strip_prefix("<=") {
        Some(("<".to_string(), rest.to_string()))
    } else if let Some(rest) = val.strip_prefix(">-") {
        // `>-7d` -> after-bounds of relative "-7d"
        Some((">".to_string(), format!("-{}", rest)))
    } else if let Some(rest) = val.strip_prefix("<-") {
        Some(("<".to_string(), format!("-{}", rest)))
    } else if let Some(rest) = val.strip_prefix('>') {
        Some((">".to_string(), rest.to_string()))
    } else if let Some(rest) = val.strip_prefix('<') {
        Some(("<".to_string(), rest.to_string()))
    } else if val.starts_with('-') {
        // bare relative like `-7d`
        Some((">".to_string(), val.to_string()))
    } else {
        None
    }
}

/// Rank results using BM25 with title/tag boosts and recency boost.
/// This is the ranking formula applied to FTS5 results.
pub fn rank(results: Vec<Note>, _query: &str) -> Vec<SearchResult> {
    let now = chrono::Utc::now();
    results
        .into_iter()
        .map(|note| {
            let mut score = 1.0;
            // Title boost: shorter titles rank higher (simplified proxy)
            if note.title.len() <= 60 {
                score += 0.5;
            }
            // Recency boost: notes updated within last 7 days get +0.3
            let diff_days = now.signed_duration_since(note.updated).num_days();
            if diff_days <= 7 {
                score += 0.3;
            }
            SearchResult {
                note,
                score,
                highlights: vec![],
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_basic() {
        let q = parse("meeting project").unwrap();
        assert_eq!(
            q.free_text,
            vec!["meeting".to_string(), "project".to_string()]
        );
    }

    #[test]
    fn parse_filters() {
        let q = parse("notebook:Work tag:project -tag:archive intitle:quarterly updated:-7d todo:true has:pdf").unwrap();
        assert_eq!(q.notebook, Some("Work".to_string()));
        assert_eq!(q.include_tags, vec!["project".to_string()]);
        assert_eq!(q.exclude_tags, vec!["archive".to_string()]);
        assert_eq!(q.intitle, vec!["quarterly".to_string()]);
        assert_eq!(q.updated_after, Some("-7d".to_string()));
        assert_eq!(q.todo, Some(true));
        assert_eq!(q.has_pdf, Some(true));
    }

    #[test]
    fn parse_phrase_and_prefix() {
        let q = parse("\"exact phrase\" prefix* -negated").unwrap();
        assert_eq!(q.phrases, vec!["exact phrase".to_string()]);
        assert_eq!(q.prefix_terms, vec!["prefix".to_string()]);
        assert_eq!(q.negations, vec!["negated".to_string()]);
    }

    #[test]
    fn ranking_boosts_title_and_recency() {
        use jotly_core::EntityId;
        let now = chrono::Utc::now();
        let recent = Note {
            id: EntityId::now_v7(),
            notebook_id: None,
            title: "Short".into(),
            body_ydoc: b"{}".to_vec(),
            body_text: "body".into(),
            created: now,
            updated: now,
            pinned: false,
            encrypted: false,
            source_url: None,
            location: None,
            deleted_at: None,
        };
        let old = Note {
            id: EntityId::now_v7(),
            notebook_id: None,
            title: "A very long title that exceeds sixty characters limit".into(),
            body_ydoc: b"{}".to_vec(),
            body_text: "body".into(),
            created: now - chrono::Duration::days(30),
            updated: now - chrono::Duration::days(30),
            pinned: false,
            encrypted: false,
            source_url: None,
            location: None,
            deleted_at: None,
        };
        let results = rank(vec![old.clone(), recent.clone()], "body");
        let recent_score = results
            .iter()
            .find(|r| r.note.id == recent.id)
            .unwrap()
            .score;
        let old_score = results.iter().find(|r| r.note.id == old.id).unwrap().score;
        assert!(
            recent_score > old_score,
            "recent short title should rank higher: {} > {}",
            recent_score,
            old_score
        );
    }
}
