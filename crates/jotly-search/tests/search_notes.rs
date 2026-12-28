//! Runs queries against a real library file.

use chrono::{Duration, Utc};
use jotly_core::{EntityId, Note, Notebook, Tag};
use jotly_search::{parse, search, Scope};
use jotly_store::{NoteRepo, NoteTagRepo, NotebookRepo, TagRepo};
use rusqlite::Connection;

struct Library {
    conn: Connection,
    _file: tempfile::NamedTempFile,
    work: EntityId,
}

impl Library {
    /// Titles found, sorted.
    fn find_in(&self, query: &str, scope: &Scope) -> Vec<String> {
        let mut titles: Vec<String> = search(&self.conn, &parse(query).unwrap(), scope, 50)
            .unwrap_or_else(|e| panic!("{query}: {e}"))
            .into_iter()
            .map(|h| h.title)
            .collect();
        titles.sort();
        titles
    }
    fn find(&self, query: &str) -> Vec<String> {
        self.find_in(query, &Scope::default())
    }
    fn note(&self, title: &str, body: &str, tags: &[&Tag], work: bool, days_old: i64) -> EntityId {
        let when = Utc::now() - Duration::days(days_old);
        let note = Note {
            id: EntityId::now_v7(),
            notebook_id: work.then_some(self.work),
            title: title.into(),
            body_ydoc: Vec::new(),
            body_text: body.into(),
            created: when,
            updated: when,
            pinned: false,
            encrypted: false,
            source_url: None,
            location: None,
            deleted_at: None,
        };
        NoteRepo::new(&self.conn).insert(&note).unwrap();
        let ids: Vec<EntityId> = tags.iter().map(|t| t.id).collect();
        NoteTagRepo::new(&self.conn)
            .set_for_note(note.id, &ids)
            .unwrap();
        note.id
    }
    fn tag(&self, name: &str) -> Tag {
        let tag = Tag {
            id: EntityId::now_v7(),
            name: name.into(),
            parent_id: None,
            color: None,
            created: Utc::now(),
            updated: Utc::now(),
            deleted_at: None,
        };
        TagRepo::new(&self.conn).insert(&tag).unwrap();
        tag
    }
}

fn library() -> Library {
    let file = tempfile::NamedTempFile::new().unwrap();
    let conn = jotly_store::open(file.path()).unwrap();
    let work = EntityId::now_v7();
    NotebookRepo::new(&conn)
        .insert(&Notebook {
            id: work,
            name: "Work stuff".into(),
            stack: None,
            color: None,
            parent_id: None,
            created: Utc::now(),
            updated: Utc::now(),
            deleted_at: None,
        })
        .unwrap();
    let lib = Library {
        conn,
        _file: file,
        work,
    };
    let deepseek = lib.tag("DeepSeek");
    let nested = lib.tag("ai/deepseek-r1");
    let todo = lib.tag("todo");
    lib.note("Models", "pricing table", &[&deepseek], true, 0);
    lib.note(
        "Reasoning",
        "chain of thought",
        &[&nested, &todo],
        false,
        20,
    );
    lib.note(
        "Inline",
        "first line\n#deepseek at the start",
        &[],
        false,
        0,
    );
    lib.note(
        "Plain",
        "deepseek without a hash, page#deepseek",
        &[],
        false,
        0,
    );
    lib.note("Groceries", "milk, pricing", &[&todo], false, 0);
    let gone = lib.note("Trashed", "#deepseek", &[&deepseek], false, 0);
    NoteRepo::new(&lib.conn).soft_delete(gone).unwrap();
    lib
}

#[test]
fn hashtag_finds_tagged_notes_even_half_typed() {
    let lib = library();
    let all = ["Inline", "Models", "Reasoning"];
    for query in ["#deepseek", "#deepse", "#d", "#DEEPSE", "#deepse*"] {
        assert_eq!(lib.find(query), all, "{query}");
    }
    assert_eq!(lib.find("#deepseek-r"), ["Reasoning"]);
    assert_eq!(lib.find("#ai/deep"), ["Reasoning"]);
    assert!(lib.find("#seek").is_empty());
    // Still typing, or LIKE wildcards: not "everything".
    for query in ["#", "tag:", "", "#%", "#_"] {
        assert!(lib.find(query).is_empty(), "{query}");
    }
}

#[test]
fn tag_key_finds_only_real_tags() {
    let lib = library();
    assert_eq!(lib.find("tag:deepse"), ["Models", "Reasoning"]);
    assert_eq!(lib.find("tag:#deepseek"), ["Models", "Reasoning"]);
}

#[test]
fn tags_combine_with_the_rest_of_the_query() {
    let lib = library();
    assert_eq!(lib.find("#deepse pricing"), ["Models"]);
    assert_eq!(lib.find("#deepse #todo"), ["Reasoning"]);
    assert_eq!(lib.find("#deepse -tag:todo"), ["Inline", "Models"]);
    assert_eq!(lib.find("#deepse -#todo"), ["Inline", "Models"]);
    // Leaving out a tag needs its full name.
    assert_eq!(lib.find("#todo -tag:deep"), ["Groceries", "Reasoning"]);
    assert_eq!(lib.find("#deepse updated:-7d"), ["Inline", "Models"]);
    assert_eq!(lib.find("#deepse intitle:models"), ["Models"]);
}

#[test]
fn notebook_limits_results() {
    let lib = library();
    let scope = Scope {
        notebook_id: Some(lib.work),
        ..Default::default()
    };
    assert_eq!(lib.find_in("#deepse", &scope), ["Models"]);
    assert_eq!(lib.find_in("pricing", &scope), ["Models"]);
    assert_eq!(lib.find("pricing notebook:\"work stuff\""), ["Models"]);
}

#[test]
fn text_queries_do_not_break_on_punctuation() {
    let lib = library();
    assert_eq!(lib.find("pricing"), ["Groceries", "Models"]);
    assert_eq!(lib.find("pricing -milk"), ["Models"]);
    assert_eq!(lib.find("pric*"), ["Groceries", "Models"]);
    assert_eq!(lib.find("milk thought"), ["Groceries", "Reasoning"]);
    for query in [
        "what's",
        "a.b(c)",
        "AND",
        "\"",
        "- *",
        "has:pdf",
        "has:task",
        "source:web",
    ] {
        lib.find(query);
    }
}
