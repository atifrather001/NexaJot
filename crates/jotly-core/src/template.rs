//! Note templates and variable substitution.
//!
//! Templates support `{{date}}`, `{{time}}`, `{{title}}`, `{{cursor}}` and are
//! authored in NexaJot's own style. The built-in set contains 24 templates.

use chrono::{DateTime, Local, Utc};

#[derive(Debug, Clone)]
pub struct BuiltinTemplate {
    pub name: &'static str,
    pub body: &'static str,
}

/// Substitute template variables. `{{cursor}}` is preserved as a marker so the
/// editor can place the caret there (callers strip it after positioning).
pub fn render(template: &str, title: &str, now: DateTime<Local>) -> String {
    template
        .replace("{{date}}", &now.format("%Y-%m-%d").to_string())
        .replace("{{time}}", &now.format("%H:%M").to_string())
        .replace("{{title}}", title)
        .replace("{{cursor}}", "")
}

/// Substitute using UTC now (for tests / deterministic callers).
pub fn render_utc(template: &str, title: &str, now: DateTime<Utc>) -> String {
    template
        .replace("{{date}}", &now.format("%Y-%m-%d").to_string())
        .replace("{{time}}", &now.format("%H:%M").to_string())
        .replace("{{title}}", title)
        .replace("{{cursor}}", "")
}

/// The 24 built-in templates.
pub fn builtin_templates() -> Vec<BuiltinTemplate> {
    vec![
        BuiltinTemplate {
            name: "Meeting notes",
            body: "# {{title}}\n\n**Date:** {{date}} {{time}}\n**Attendees:** \n\n## Agenda\n- \n\n## Notes\n{{cursor}}\n\n## Action items\n- [ ] \n",
        },
        BuiltinTemplate {
            name: "Project plan",
            body: "# {{title}}\n\n## Goal\n\n## Scope\n\n## Milestones\n- [ ] \n\n## Risks\n",
        },
        BuiltinTemplate {
            name: "Daily journal",
            body: "# {{date}}\n\n## Highlights\n\n## Gratitude\n\n## Notes\n{{cursor}}\n",
        },
        BuiltinTemplate {
            name: "Weekly review",
            body: "# Weekly review — {{date}}\n\n## Wins\n\n## Lessons\n\n## Next week\n- [ ] \n",
        },
        BuiltinTemplate {
            name: "To-do list",
            body: "# To-do — {{date}}\n\n**Project:**  · **Labels:** @work @home\n\n## 📥 Inbox\n- [ ] {{cursor}}Quick capture…\n\n## ⭐ Today\n- [ ] 🔴 **P1** Task name · 📅 today 2:00 PM · @work\n  - [ ] Subtask\n  - [ ] Subtask\n- [ ] 🟠 **P2** Task · 📅 today\n- [ ] 🔵 **P3** Task\n\n## 📅 Upcoming\n- [ ] Task · 📅 Mon 15 Dec · ⏰ deadline Fri 19 Dec\n- [ ] Task · 🔁 every Monday 9 AM\n\n## 🗂 Someday / Later\n- [ ] \n\n## 💬 Notes\n\n## ✅ Completed\n- [x] Example finished task\n\n**Legend:** 🔴 P1 urgent · 🟠 P2 high · 🔵 P3 medium · ⚪ P4 low · 📅 due · ⏰ deadline · 🔁 repeats · @label\n",
        },
        BuiltinTemplate {
            name: "Reading notes",
            body: "# {{title}}\n\n**Author:** \n**Finished:** {{date}}\n\n## Summary\n\n## Key ideas\n\n## Quotes\n> \n",
        },
        BuiltinTemplate {
            name: "1:1",
            body: "# 1:1 — {{date}}\n\n## Wins since last time\n\n## Blockers\n\n## Feedback\n\n## Next steps\n- [ ] \n",
        },
        BuiltinTemplate {
            name: "Bug report",
            body: "# {{title}}\n\n**Severity:** \n**Component:** \n\n## Steps to reproduce\n1. \n\n## Expected\n\n## Actual\n\n## Logs\n```\n```\n",
        },
        BuiltinTemplate {
            name: "Recipe",
            body: "# {{title}}\n\n**Serves:** \n**Time:** \n\n## Ingredients\n- \n\n## Method\n1. \n",
        },
        BuiltinTemplate {
            name: "Travel plan",
            body: "# {{title}}\n\n**Dates:** {{date}}\n\n## Itinerary\n\n## Packing\n- [ ] \n",
        },
        BuiltinTemplate {
            name: "Interview notes",
            body: "# Interview — {{title}} ({{date}})\n\n## Candidate\n\n## Questions\n\n## Signals\n\n## Decision\n",
        },
        BuiltinTemplate {
            name: "Decision log",
            body: "# Decision: {{title}}\n\n**Date:** {{date}}\n\n## Context\n\n## Options\n\n## Decision\n\n## Consequences\n",
        },
        BuiltinTemplate {
            name: "Retrospective",
            body: "# Retro — {{date}}\n\n## What went well\n\n## What didn't\n\n## Actions\n- [ ] \n",
        },
        BuiltinTemplate {
            name: "Product spec",
            body: "# {{title}}\n\n## Problem\n\n## Proposal\n\n## Non-goals\n\n## Success metrics\n",
        },
        BuiltinTemplate {
            name: "Expense log",
            body: "# {{title}} — {{date}}\n\n| Date | Item | Amount |\n| --- | --- | --- |\n|  |  |  |\n\n**Total:** \n",
        },
        BuiltinTemplate {
            name: "Workout log",
            body: "# {{title}} — {{date}}\n\n## Warm-up\n\n## Main\n| Exercise | Sets | Reps | Weight |\n| --- | --- | --- | --- |\n|  |  |  |  |\n\n## Notes\n",
        },
        BuiltinTemplate {
            name: "Grocery list",
            body: "# Groceries\n\n- [ ] \n- [ ] \n- [ ] \n",
        },
        BuiltinTemplate {
            name: "Bookmark",
            body: "# {{title}}\n\n**URL:** \n**Saved:** {{date}}\n\n## Why I saved it\n",
        },
        BuiltinTemplate {
            name: "Weekly plan",
            body: "# Week of {{date}}\n\n## Top priorities\n- [ ] \n\n## Meetings\n\n## Notes\n",
        },
        BuiltinTemplate {
            name: "API key",
            body: "# 🔑 API key — Service name\n\n> 🔒 This note holds a secret. Fill it in, then encrypt it (NexaJot shows an Encrypt now button). Never paste keys into unencrypted notes.\n\n| Field | Value |\n| --- | --- |\n| Service / provider | {{cursor}} |\n| Key name / label |  |\n| Environment | Production / Staging / Dev |\n| Secret key |  |\n| Key ID / last 4 | sk-…a1b2 |\n| Stored in vault | e.g. 1Password item, if kept there too |\n| Account / project |  |\n| Owner |  |\n| Scopes / permissions |  |\n| Used by | apps, servers, env var name |\n| Created | {{date}} |\n| Expires / rotate by |  |\n| Dashboard URL |  |\n| Limits / billing |  |\n\n## Rotation log\n| Date | Action (created / rotated / revoked) | By | Notes |\n| --- | --- | --- | --- |\n| {{date}} | Created |  |  |\n\n## How to revoke in an emergency\n1. \n\n## Notes\n",
        },
        BuiltinTemplate {
            name: "Process",
            body: "# Process — Process name\n\n**Owner:**  · **Version:** 1.0 · **Status:** Draft / Active / Retired · **Last reviewed:** {{date}}\n\n## Purpose\n{{cursor}}\n\n## Scope\n**In scope:** \n**Out of scope:** \n\n## Trigger\nWhen this process starts: \n\n## Roles\n| Role | Who | Responsibility |\n| --- | --- | --- |\n|  |  |  |\n\n## Before you start\n- [ ] Prerequisite / input\n\n## Steps\n1. Step · who · tool · expected result\n2. \n\n## Decisions & exceptions\n- If … then …\n\n## Done when\n- [ ] Output / sign-off\n\n## Tools & links\n- \n\n## Metrics\nTime taken, SLA, error rate: \n\n## Risks & controls\n| Risk | Control |\n| --- | --- |\n|  |  |\n\n## Change history\n| Date | Version | Change | By |\n| --- | --- | --- | --- |\n| {{date}} | 1.0 | Created |  |\n",
        },
        BuiltinTemplate {
            name: "Idea",
            body: "# 💡 Idea name\n\n#idea · **Status:** 🌱 Raw / 🔍 Exploring / 🧪 Testing / 🚀 Building / 🗄 Parked · **Captured:** {{date}}\n\n> **In one sentence:** {{cursor}}For [who], [idea] that [solves what], unlike [today's way].\n\n## 🎯 Problem\nWho has this pain, how often, and how do they deal with it today?\n\n## 👥 Who it's for\n**Primary user:**  · **Buyer (if different):**  · **Early adopters:** \n\n## 💡 Solution\nWhat it does, in three bullets:\n- \n- \n- \n\n## ⏱ Why now, why me\n\n## 🧩 Lean canvas\n| Block | Notes |\n| --- | --- |\n| Unique value proposition |  |\n| Existing alternatives |  |\n| Key metrics |  |\n| Channels (how users find it) |  |\n| Revenue streams |  |\n| Cost structure |  |\n| Unfair advantage |  |\n\n## 📊 ICE score\n| Impact (1-10) | Confidence (1-10) | Ease (1-10) | Score (average) |\n| --- | --- | --- | --- |\n|  |  |  |  |\n\n## ⚠️ Riskiest assumptions\n- [ ] People really have this problem\n- [ ] They would pay / switch for it\n- [ ] We can build it with what we have\n\n## 🧪 Next experiments\n- [ ] Talk to 5 people who have the problem\n- [ ] Sketch or mock up the first version\n- [ ] Define what result would make this a go\n\n## 🔗 Inspiration & links\n- \n\n## 🗒 Notes & related ideas\n",
        },
        BuiltinTemplate {
            name: "Business card",
            body: "# 📇 Full name\n\n#contact #business-card\n\n## 📇 Contact details\n| Field | Value |\n| --- | --- |\n| Name | {{cursor}} |\n| Job title |  |\n| Company |  |\n| Department |  |\n| 📱 Mobile |  |\n| ☎️ Phone |  |\n| 📠 Fax |  |\n| ✉️ Email |  |\n| 🌐 Website |  |\n| 💼 LinkedIn |  |\n| 🏢 Address |  |\n\n## 🤝 Where we met\n**Date:** {{date}} · **Event / place:**  · **Introduced by:** \n\n## 📝 Notes\n\n## ✅ Follow-up\n- [ ] Send a nice-to-meet-you email\n- [ ] Connect on LinkedIn\n- [ ] Add to phone contacts / CRM\n",
        },
        BuiltinTemplate {
            name: "Blank note",
            body: "# {{title}}\n\n{{cursor}}\n",
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builtin_count() {
        assert_eq!(builtin_templates().len(), 24);
    }

    #[test]
    fn todo_template_has_sections_and_checkboxes() {
        let t = builtin_templates()
            .into_iter()
            .find(|t| t.name == "To-do list")
            .unwrap();
        for part in [
            "## 📥 Inbox",
            "## ⭐ Today",
            "## 📅 Upcoming",
            "## ✅ Completed",
            "  - [ ] Subtask",
            "P1",
            "🔁",
            "@work",
        ] {
            assert!(t.body.contains(part), "missing {part}");
        }
    }

    #[test]
    fn api_key_and_process_templates() {
        let all = builtin_templates();
        let key = all.iter().find(|t| t.name == "API key").unwrap();
        assert!(key.body.starts_with("# 🔑 API key"));
        assert!(key.body.contains("| Secret key |"));
        assert!(key.body.contains("## Rotation log"));
        let p = all.iter().find(|t| t.name == "Process").unwrap();
        for part in ["## Purpose", "## Roles", "## Steps", "## Change history"] {
            assert!(p.body.contains(part), "missing {part}");
        }
    }

    #[test]
    fn idea_and_business_card_templates() {
        let all = builtin_templates();
        let idea = all.iter().find(|t| t.name == "Idea").unwrap();
        assert!(idea.body.starts_with("# 💡 "));
        for part in [
            "#idea",
            "## 🎯 Problem",
            "## 🧩 Lean canvas",
            "## 📊 ICE score",
            "## 🧪 Next experiments",
        ] {
            assert!(idea.body.contains(part), "missing {part}");
        }
        let card = all.iter().find(|t| t.name == "Business card").unwrap();
        assert!(card.body.starts_with("# 📇 "));
        for part in [
            "#contact #business-card",
            "| ✉️ Email |",
            "| 📱 Mobile |",
            "## ✅ Follow-up",
        ] {
            assert!(card.body.contains(part), "missing {part}");
        }
    }

    #[test]
    fn renders_variables() {
        let now = DateTime::parse_from_rfc3339("2026-12-03T09:30:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let out = render_utc(
            "# {{title}}\n\nDate: {{date}} {{time}}\n{{cursor}}",
            "My note",
            now,
        );
        assert!(out.contains("# My note"));
        assert!(out.contains("Date: 2026-12-03 09:30"));
        assert!(!out.contains("{{cursor}}"));
    }

    #[test]
    fn all_templates_render() {
        let now = DateTime::parse_from_rfc3339("2026-12-03T09:30:00Z")
            .unwrap()
            .with_timezone(&Utc);
        for t in builtin_templates() {
            let out = render_utc(t.body, "X", now);
            assert!(!out.contains("{{"), "unrendered variable in {}", t.name);
        }
    }
}
