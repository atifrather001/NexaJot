import{i as e,n as t,r as n,t as r}from"./index-DppU1Su9.js";var i=6e5,a=e=>crypto.getRandomValues(new Uint8Array(e));async function o(e,t,n=i){let r=await crypto.subtle.importKey(`raw`,new TextEncoder().encode(e),`PBKDF2`,!1,[`deriveKey`]);return crypto.subtle.deriveKey({name:`PBKDF2`,hash:`SHA-256`,salt:t,iterations:n},r,{name:`AES-GCM`,length:256},!1,[`encrypt`,`decrypt`])}async function s(e,t){let n=a(12);return{alg:`AES-256-GCM`,iv:n,data:new Uint8Array(await crypto.subtle.encrypt({name:`AES-GCM`,iv:n},e,new TextEncoder().encode(t)))}}async function c(e,t){try{return new TextDecoder().decode(await crypto.subtle.decrypt({name:`AES-GCM`,iv:t.iv},e,t.data))}catch{return null}}function l(e){let t=``;for(let n=0;n<e.length;n+=32768)t+=String.fromCharCode(...e.subarray(n,n+32768));return btoa(t)}function u(e){return Uint8Array.from(atob(e.replace(/\s+/g,``)),e=>e.charCodeAt(0))}var d=new Set(`p br strong b em i u s strike del mark code pre blockquote hr a ul ol li table thead tbody tr th td h1 h2 h3 h4 h5 h6 img span div sub sup colgroup col`.split(` `)),f=new Set(`href src alt title class colspan rowspan data-task data-type data-checked data-color colwidth width height target rel start`.split(` `)),ee=new Set(`script style template iframe object embed noscript svg math title head`.split(` `));function p(e){let t=new DOMParser().parseFromString(e,`text/html`);for(let e of[...t.body.querySelectorAll(`*`)]){let t=e.localName;if(ee.has(t))e.remove();else if(!d.has(t))e.replaceWith(...e.childNodes);else for(let t of[...e.attributes]){let n=t.name===`style`&&/(?:^|;)\s*text-align:\s*(left|right|center|justify)\b/i.exec(t.value);if(n)e.setAttribute(`style`,`text-align: ${n[1]}`);else if(!f.has(t.name))e.removeAttribute(t.name);else if(t.name===`href`||t.name===`src`){let n=/^([a-z][a-z0-9+.-]*):/i.exec(t.value.replace(/[\u0000-\u0020]/g,``))?.[1].toLowerCase();!n||[`http`,`https`,`mailto`,`tel`].includes(n)||t.name===`src`&&/^data:image\//i.test(t.value)||e.removeAttribute(t.name)}}}return t.body.innerHTML}var m=e=>new DOMParser().parseFromString(e,`text/html`).body;function h(e){let t=e=>[...e.childNodes].map(r).join(``),n=(e,n)=>{let r=t(e),i=/^(\s*)([\s\S]*?)(\s*)$/.exec(r);return i[2]?`${i[1]}${n}${i[2]}${n}${i[3]}`:r};function r(e){if(e.nodeType===Node.TEXT_NODE)return(e.textContent??``).replace(/\s*\n\s*/g,` `).replace(/\u00a0/g,` `);if(!(e instanceof Element))return``;switch(e.localName){case`strong`:case`b`:return n(e,`**`);case`em`:case`i`:return n(e,`*`);case`s`:case`del`:case`strike`:return n(e,`~~`);case`mark`:return n(e,`==`);case`code`:return`\`${e.textContent}\``;case`br`:return`
`;case`a`:return`[${t(e)}](${e.getAttribute(`href`)??``})`;case`img`:return`![${e.getAttribute(`alt`)??``}](${e.getAttribute(`src`)??``})`;default:return t(e)}}let i=e=>(e.children.length?[...e.childNodes].map(e=>r(e)).filter(e=>e.trim()).join(`<br>`):t(e)).replace(/\n/g,`<br>`).replace(/\|/g,`\\|`).trim(),a=(e,t)=>e.replace(/\n(?=[^\n])/g,`\n${t}`),o=e=>e instanceof Element&&/^(p|div|h[1-6]|ul|ol|pre|blockquote|hr|table)$/.test(e.localName);function s(e){let n=/^h([1-6])$/.exec(e.localName);if(n)return`${`#`.repeat(Math.min(Number(n[1]),4))} ${t(e).trim()}`;switch(e.localName){case`ul`:case`ol`:{let t=Number(e.getAttribute(`start`))||1;return[...e.children].map(n=>{let r=n.getAttribute(`data-checked`);return(r===null?e.localName===`ol`?`${t++}. `:`- `:`- [${r===`true`?`x`:` `}] `)+a(c(n,`
`),`  `)}).join(`
`)}case`pre`:return`\`\`\`${/language-([\w+-]+)/.exec(e.querySelector(`code`)?.className??``)?.[1]??``}\n${(e.textContent??``).replace(/\n$/,``)}\n\`\`\``;case`blockquote`:return c(e,`

`).split(`
`).map(e=>`> ${e}`.trimEnd()).join(`
`);case`hr`:return`---`;case`table`:{let t=[...e.querySelectorAll(`tr`)].map(e=>`| ${[...e.children].map(i).join(` | `)} |`),n=e.querySelector(`tr`)?.children.length??0;return t.length&&t.splice(1,0,`|${` --- |`.repeat(n)}`),t.join(`
`)}default:return c(e,`

`)}}function c(e,t){let n=[],i=``,a=()=>{i.trim()&&n.push(i.trim()),i=``};for(let t of e.childNodes)o(t)?(a(),n.push(s(t))):i+=r(t);return a(),n.filter(Boolean).join(t)}return c(m(e),`

`)}var te=e=>`# ${e.title}\n\n${h(e.html)}\n`,ne=e=>`${e.title}\n\n${n(e.html)}\n`;function g(e){let n=e=>t(new Date(e).toLocaleString());return`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${t(e.title)}</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.6;padding:24px;color:#121721;background:#fff}
h1{font-size:30px;margin-bottom:8px}h2{font-size:24px}h3{font-size:20px}
.meta{color:#626d84;font-size:13px;margin-bottom:16px}img{max-width:100%}
ul[data-type=taskList]{list-style:none;padding-left:4px}ul[data-type=taskList] p{display:inline}
li[data-checked]::before{content:"☐ "}li[data-checked=true]::before{content:"☑ "}
table{border-collapse:collapse}td,th{border:1px solid #dadee7;padding:4px 8px}pre{background:#f3f4f7;padding:8px;border-radius:6px;white-space:pre-wrap}
blockquote{border-left:3px solid #6e8137;margin-left:0;padding-left:12px;color:#444}mark{background:#e9f0c8}
</style>
</head>
<body>
<h1>${t(e.title)}</h1>
<div class="meta">Created: ${n(e.created)} | Updated: ${n(e.updated)}</div>
${p(e.html)}
</body>
</html>`}var _=e=>t(e.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,``));function v(e){let t=e=>new XMLSerializer().serializeToString(m(p(e))).replace(/^<body[^>]*?(\/>|>)/,``).replace(/<\/body>$/,``).replace(/\]\]>/g,`]]&gt;`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,``);return`<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE en-export SYSTEM "http://xml.evernote.com/pub/enml2.dtd">\n<en-export>\n${e.map(e=>`<note>
<title>${_(e.title)}</title>
<content><![CDATA[<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE en-note SYSTEM "http://xml.evernote.com/pub/enml2.dtd">
<en-note>${t(e.html)}</en-note>]]></content>
<created>${e.created}</created>
<updated>${e.updated}</updated>
${e.tags.map(e=>`<tag>${_(e)}</tag>\n`).join(``)}${e.files.map(e=>`<resource><data encoding="base64">${l(e.data)}</data><mime>${_(e.mime)}</mime><resource-attributes><file-name>${_(e.filename)}</file-name></resource-attributes></resource>\n`).join(``)}</note>
`).join(``)}</en-export>\n`}function re(e){let t=m(e.replace(/<\?xml[^>]*\?>/g,``).replace(/<!DOCTYPE[^>]*>/gi,``).replace(/<(en-todo|en-media|en-note|div|p|span|a|td|th)\b([^>]*?)\/>/gi,`<$1$2></$1>`));for(let e of t.querySelectorAll(`en-media`)){let t=document.createElement(`p`),n=t.appendChild(document.createElement(`em`));n.textContent=`[Attachment: ${e.getAttribute(`type`)??`file`}]`,e.replaceWith(t,...e.childNodes)}for(let e of t.querySelectorAll(`en-todo`)){let n=e.getAttribute(`checked`)===`true`,r=e.parentElement?.closest(`div, p`);if(e.replaceWith(...e.childNodes),!r||r.querySelector(`div, p, ul, ol, table, en-todo`)){(r??t).prepend(n?`☑ `:`☐ `);continue}let i=r.previousElementSibling,a=i?.matches(`ul[data-type=taskList]`)?i:document.createElement(`ul`);a.setAttribute(`data-type`,`taskList`);let o=a.appendChild(document.createElement(`li`));o.setAttribute(`data-type`,`taskItem`),o.setAttribute(`data-checked`,String(n)),o.appendChild(document.createElement(`p`)).append(...r.childNodes),a===i?r.remove():r.replaceWith(a)}return p(t.innerHTML).trim()}function y(e){let t=/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z?$/.exec(e?.trim()??``),n=new Date(t?`${t[1]}-${t[2]}-${t[3]}T${t[4]}:${t[5]}:${t[6]}Z`:e?.trim()??``);return isNaN(n.getTime())?null:n.toISOString()}function ie(e){let t=new DOMParser().parseFromString(e.replace(/^\uFEFF/,``).replace(/<!DOCTYPE\s+en-export[^>[]*(\[[^\]]*\])?[^>]*>/i,``),`text/xml`);if(t.querySelector(`parsererror`))throw Error(`This is not a valid .enex file`);let n=[],r=[...t.getElementsByTagName(`note`)].map(e=>{let t=(t,n=e)=>[...n.children].find(e=>e.localName===t)?.textContent,r=y(t(`created`))??new Date().toISOString(),i=[];for(let r of[...e.children].filter(e=>e.localName===`resource`)){let e=r.getElementsByTagName(`file-name`)[0]?.textContent||`attachment`,a=new Uint8Array;try{a=u(t(`data`,r)??``)}catch{}a.length?i.push({filename:e,mime:t(`mime`,r)?.trim()||`application/octet-stream`,data:a}):n.push(`attachment '${e}' had no data and was skipped`)}return{title:t(`title`)?.trim()||`Untitled`,html:re(t(`content`)??``),created:r,updated:y(t(`updated`))??r,tags:[...e.children].filter(e=>e.localName===`tag`).map(e=>e.textContent?.trim()??``).filter(Boolean),files:i}});if(!r.length)throw Error(`No notes found in this .enex file`);return{notes:r,warnings:n}}var b=e=>e.replace(/[^\p{L}\p{N} _-]/gu,`_`).trim().slice(0,120)||`Untitled`,x={notebooks:`id`,tags:`id`,notes:`id`,bodies:`id`,noteTags:`note_id`,saved:`id`,tasks:`id`,versions:`id`,comments:`id`,attachments:`id`,blobs:`id`,templates:`id`,meta:`key`},S=Object.keys(x),C=null;function ae(){return C??=new Promise((e,t)=>{let n=indexedDB.open(`nexajot`,1);n.onupgradeneeded=()=>{for(let e of S){let t=n.result.createObjectStore(e,{keyPath:x[e]});(e===`versions`||e===`comments`||e===`attachments`)&&t.createIndex(`note`,`note_id`)}},n.onsuccess=()=>{let t=n.result;t.onversionchange=()=>{t.close(),C=null},t.onclose=()=>{C=null},e(t)},n.onerror=()=>t(n.error)}).catch(e=>{throw C=null,Error(`This browser does not let NexaJot store notes (${e?.message??e}). A private window can cause this.`)}),C}var w=e=>new Promise((t,n)=>{e.onsuccess=()=>t(e.result),e.onerror=()=>n(e.error)});async function oe(e,t){let n=(await ae()).transaction(S,e),r=new Promise((e,t)=>{n.oncomplete=()=>e(),n.onabort=()=>t(n.error??Error(`Saving was interrupted`))});r.catch(()=>{});try{let e=await t({get:(e,t)=>w(n.objectStore(e).get(t)),all:e=>w(n.objectStore(e).getAll()),ofNote:(e,t)=>w(n.objectStore(e).index(`note`).getAll(t)),put:(e,t)=>void n.objectStore(e).put(t),del:(e,t)=>void n.objectStore(e).delete(t),clear:e=>void n.objectStore(e).clear()});return await r,e}catch(e){try{n.abort()}catch{}throw(n.error??e)?.name===`QuotaExceededError`?Error(`This browser has no room left for NexaJot. Nothing was saved. Free up disk space or delete large attachments.`):e}}var se=/^(notebook|-?tag|intitle|created|updated|todo|has|source):(.*)$/s,ce={attachment:``,image:`image/`,pdf:`application/pdf`,audio:`audio/`};function T(e){let t=e.normalize(`NFD`).replace(/\p{M}/gu,``).toLowerCase().match(/[\p{L}\p{N}]+/gu);return t?` ${t.join(` `)} `:` `}function le(e){let t=/^(>=?|<=?)?(.+)$/.exec(e);if(!t||!t[1]&&!t[2].startsWith(`-`))return null;let n=!t[1]?.startsWith(`<`),r=/^-(\d{1,6})([dwmy])$/.exec(t[2]);if(!r)return t[2].startsWith(`-`)?null:{after:n,at:t[2]};let i=Number(r[1])*{d:1,w:7,m:30,y:365}[r[2]],a=new Date(Date.now()-i*864e5);return isNaN(a.getTime())?null:{after:n,at:a.toISOString()}}function ue(e,t={}){let n=[],i=[],a=(e,t=!1)=>{let r=T(e).trim();r&&n.push((e,n)=>n.includes(t?` ${r}`:` ${r} `))},o=(e,t)=>e.tags.some(e=>r(e.name,t)),s=e.match(/(?:"[^"]*"?|[^\s"])+/g)??[];for(let e=0;e<s.length;e++){let t=s[e],n=se.exec(t);if(n){let t=n[1],r=(n[2]||s[++e]||``).replace(/^"+|"+$/g,``);if(!r)continue;let c=r.replace(/^#+/,``);if(t===`notebook`)i.push(e=>e.notebook.toLowerCase()===r.toLowerCase());else if(t===`tag`)i.push(e=>o(e,c));else if(t===`-tag`)i.push(e=>!e.tags.some(e=>e.name.toLowerCase()===c.toLowerCase()));else if(t===`intitle`)i.push(e=>T(e.title).includes(` ${T(r).trim()} `));else if(t===`created`||t===`updated`){let e=le(r);e?i.push(n=>e.after?n[t]>e.at:n[t]<e.at):a(r)}else t===`has`&&r===`task`?i.push(e=>e.hasTask):t===`has`&&r in ce?i.push(e=>e.mimes.some(e=>e.startsWith(ce[r]))):t===`source`&&r===`web`&&i.push(()=>!1)}else if(t.startsWith(`#`)){let e=t.slice(1).replace(/\*+$/,``);e&&i.push(t=>o(t,e)||` ${t.title} ${t.text}`.replace(/\n/g,` `).toLowerCase().includes(` #${e.toLowerCase()}`))}else if(t.startsWith(`-#`)){let e=t.slice(2).toLowerCase();e&&i.push(t=>!t.tags.some(t=>t.name.toLowerCase()===e))}else if(t.startsWith(`-`)&&t.length>1){let e=T(t.slice(1)).trim();e&&i.push((t,n)=>!n.includes(` ${e} `))}else t!==`OR`&&a(t,t.length>1&&t.endsWith(`*`))}return!n.length&&!i.length&&!t.notebookId&&!t.tagIds?.length?null:e=>{if(t.notebookId&&e.notebookId!==t.notebookId||t.tagIds?.some(t=>!e.tags.some(e=>e.id===t)))return!1;let r=`${T(e.title)}|${T(e.text)}`;return i.every(t=>t(e,r))&&(!n.length||n.some(t=>t(e,r)))}}var de=[...`//! Note templates and variable substitution.
//!
//! Templates support \`{{date}}\`, \`{{time}}\`, \`{{title}}\`, \`{{cursor}}\` and are
//! authored in NexaJot's own style. The built-in set contains 24 templates.

use chrono::{DateTime, Local, Utc};

#[derive(Debug, Clone)]
pub struct BuiltinTemplate {
    pub name: &'static str,
    pub body: &'static str,
}

/// Substitute template variables. \`{{cursor}}\` is preserved as a marker so the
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
            body: "# {{title}}\\n\\n**Date:** {{date}} {{time}}\\n**Attendees:** \\n\\n## Agenda\\n- \\n\\n## Notes\\n{{cursor}}\\n\\n## Action items\\n- [ ] \\n",
        },
        BuiltinTemplate {
            name: "Project plan",
            body: "# {{title}}\\n\\n## Goal\\n\\n## Scope\\n\\n## Milestones\\n- [ ] \\n\\n## Risks\\n",
        },
        BuiltinTemplate {
            name: "Daily journal",
            body: "# {{date}}\\n\\n## Highlights\\n\\n## Gratitude\\n\\n## Notes\\n{{cursor}}\\n",
        },
        BuiltinTemplate {
            name: "Weekly review",
            body: "# Weekly review — {{date}}\\n\\n## Wins\\n\\n## Lessons\\n\\n## Next week\\n- [ ] \\n",
        },
        BuiltinTemplate {
            name: "To-do list",
            body: "# To-do — {{date}}\\n\\n**Project:**  · **Labels:** @work @home\\n\\n## 📥 Inbox\\n- [ ] {{cursor}}Quick capture…\\n\\n## ⭐ Today\\n- [ ] 🔴 **P1** Task name · 📅 today 2:00 PM · @work\\n  - [ ] Subtask\\n  - [ ] Subtask\\n- [ ] 🟠 **P2** Task · 📅 today\\n- [ ] 🔵 **P3** Task\\n\\n## 📅 Upcoming\\n- [ ] Task · 📅 Mon 15 Dec · ⏰ deadline Fri 19 Dec\\n- [ ] Task · 🔁 every Monday 9 AM\\n\\n## 🗂 Someday / Later\\n- [ ] \\n\\n## 💬 Notes\\n\\n## ✅ Completed\\n- [x] Example finished task\\n\\n**Legend:** 🔴 P1 urgent · 🟠 P2 high · 🔵 P3 medium · ⚪ P4 low · 📅 due · ⏰ deadline · 🔁 repeats · @label\\n",
        },
        BuiltinTemplate {
            name: "Reading notes",
            body: "# {{title}}\\n\\n**Author:** \\n**Finished:** {{date}}\\n\\n## Summary\\n\\n## Key ideas\\n\\n## Quotes\\n> \\n",
        },
        BuiltinTemplate {
            name: "1:1",
            body: "# 1:1 — {{date}}\\n\\n## Wins since last time\\n\\n## Blockers\\n\\n## Feedback\\n\\n## Next steps\\n- [ ] \\n",
        },
        BuiltinTemplate {
            name: "Bug report",
            body: "# {{title}}\\n\\n**Severity:** \\n**Component:** \\n\\n## Steps to reproduce\\n1. \\n\\n## Expected\\n\\n## Actual\\n\\n## Logs\\n\`\`\`\\n\`\`\`\\n",
        },
        BuiltinTemplate {
            name: "Recipe",
            body: "# {{title}}\\n\\n**Serves:** \\n**Time:** \\n\\n## Ingredients\\n- \\n\\n## Method\\n1. \\n",
        },
        BuiltinTemplate {
            name: "Travel plan",
            body: "# {{title}}\\n\\n**Dates:** {{date}}\\n\\n## Itinerary\\n\\n## Packing\\n- [ ] \\n",
        },
        BuiltinTemplate {
            name: "Interview notes",
            body: "# Interview — {{title}} ({{date}})\\n\\n## Candidate\\n\\n## Questions\\n\\n## Signals\\n\\n## Decision\\n",
        },
        BuiltinTemplate {
            name: "Decision log",
            body: "# Decision: {{title}}\\n\\n**Date:** {{date}}\\n\\n## Context\\n\\n## Options\\n\\n## Decision\\n\\n## Consequences\\n",
        },
        BuiltinTemplate {
            name: "Retrospective",
            body: "# Retro — {{date}}\\n\\n## What went well\\n\\n## What didn't\\n\\n## Actions\\n- [ ] \\n",
        },
        BuiltinTemplate {
            name: "Product spec",
            body: "# {{title}}\\n\\n## Problem\\n\\n## Proposal\\n\\n## Non-goals\\n\\n## Success metrics\\n",
        },
        BuiltinTemplate {
            name: "Expense log",
            body: "# {{title}} — {{date}}\\n\\n| Date | Item | Amount |\\n| --- | --- | --- |\\n|  |  |  |\\n\\n**Total:** \\n",
        },
        BuiltinTemplate {
            name: "Workout log",
            body: "# {{title}} — {{date}}\\n\\n## Warm-up\\n\\n## Main\\n| Exercise | Sets | Reps | Weight |\\n| --- | --- | --- | --- |\\n|  |  |  |  |\\n\\n## Notes\\n",
        },
        BuiltinTemplate {
            name: "Grocery list",
            body: "# Groceries\\n\\n- [ ] \\n- [ ] \\n- [ ] \\n",
        },
        BuiltinTemplate {
            name: "Bookmark",
            body: "# {{title}}\\n\\n**URL:** \\n**Saved:** {{date}}\\n\\n## Why I saved it\\n",
        },
        BuiltinTemplate {
            name: "Weekly plan",
            body: "# Week of {{date}}\\n\\n## Top priorities\\n- [ ] \\n\\n## Meetings\\n\\n## Notes\\n",
        },
        BuiltinTemplate {
            name: "API key",
            body: "# 🔑 API key — Service name\\n\\n> 🔒 This note holds a secret. Fill it in, then encrypt it (NexaJot shows an Encrypt now button). Never paste keys into unencrypted notes.\\n\\n| Field | Value |\\n| --- | --- |\\n| Service / provider | {{cursor}} |\\n| Key name / label |  |\\n| Environment | Production / Staging / Dev |\\n| Secret key |  |\\n| Key ID / last 4 | sk-…a1b2 |\\n| Stored in vault | e.g. 1Password item, if kept there too |\\n| Account / project |  |\\n| Owner |  |\\n| Scopes / permissions |  |\\n| Used by | apps, servers, env var name |\\n| Created | {{date}} |\\n| Expires / rotate by |  |\\n| Dashboard URL |  |\\n| Limits / billing |  |\\n\\n## Rotation log\\n| Date | Action (created / rotated / revoked) | By | Notes |\\n| --- | --- | --- | --- |\\n| {{date}} | Created |  |  |\\n\\n## How to revoke in an emergency\\n1. \\n\\n## Notes\\n",
        },
        BuiltinTemplate {
            name: "Process",
            body: "# Process — Process name\\n\\n**Owner:**  · **Version:** 1.0 · **Status:** Draft / Active / Retired · **Last reviewed:** {{date}}\\n\\n## Purpose\\n{{cursor}}\\n\\n## Scope\\n**In scope:** \\n**Out of scope:** \\n\\n## Trigger\\nWhen this process starts: \\n\\n## Roles\\n| Role | Who | Responsibility |\\n| --- | --- | --- |\\n|  |  |  |\\n\\n## Before you start\\n- [ ] Prerequisite / input\\n\\n## Steps\\n1. Step · who · tool · expected result\\n2. \\n\\n## Decisions & exceptions\\n- If … then …\\n\\n## Done when\\n- [ ] Output / sign-off\\n\\n## Tools & links\\n- \\n\\n## Metrics\\nTime taken, SLA, error rate: \\n\\n## Risks & controls\\n| Risk | Control |\\n| --- | --- |\\n|  |  |\\n\\n## Change history\\n| Date | Version | Change | By |\\n| --- | --- | --- | --- |\\n| {{date}} | 1.0 | Created |  |\\n",
        },
        BuiltinTemplate {
            name: "Idea",
            body: "# 💡 Idea name\\n\\n#idea · **Status:** 🌱 Raw / 🔍 Exploring / 🧪 Testing / 🚀 Building / 🗄 Parked · **Captured:** {{date}}\\n\\n> **In one sentence:** {{cursor}}For [who], [idea] that [solves what], unlike [today's way].\\n\\n## 🎯 Problem\\nWho has this pain, how often, and how do they deal with it today?\\n\\n## 👥 Who it's for\\n**Primary user:**  · **Buyer (if different):**  · **Early adopters:** \\n\\n## 💡 Solution\\nWhat it does, in three bullets:\\n- \\n- \\n- \\n\\n## ⏱ Why now, why me\\n\\n## 🧩 Lean canvas\\n| Block | Notes |\\n| --- | --- |\\n| Unique value proposition |  |\\n| Existing alternatives |  |\\n| Key metrics |  |\\n| Channels (how users find it) |  |\\n| Revenue streams |  |\\n| Cost structure |  |\\n| Unfair advantage |  |\\n\\n## 📊 ICE score\\n| Impact (1-10) | Confidence (1-10) | Ease (1-10) | Score (average) |\\n| --- | --- | --- | --- |\\n|  |  |  |  |\\n\\n## ⚠️ Riskiest assumptions\\n- [ ] People really have this problem\\n- [ ] They would pay / switch for it\\n- [ ] We can build it with what we have\\n\\n## 🧪 Next experiments\\n- [ ] Talk to 5 people who have the problem\\n- [ ] Sketch or mock up the first version\\n- [ ] Define what result would make this a go\\n\\n## 🔗 Inspiration & links\\n- \\n\\n## 🗒 Notes & related ideas\\n",
        },
        BuiltinTemplate {
            name: "Business card",
            body: "# 📇 Full name\\n\\n#contact #business-card\\n\\n## 📇 Contact details\\n| Field | Value |\\n| --- | --- |\\n| Name | {{cursor}} |\\n| Job title |  |\\n| Company |  |\\n| Department |  |\\n| 📱 Mobile |  |\\n| ☎️ Phone |  |\\n| 📠 Fax |  |\\n| ✉️ Email |  |\\n| 🌐 Website |  |\\n| 💼 LinkedIn |  |\\n| 🏢 Address |  |\\n\\n## 🤝 Where we met\\n**Date:** {{date}} · **Event / place:**  · **Introduced by:** \\n\\n## 📝 Notes\\n\\n## ✅ Follow-up\\n- [ ] Send a nice-to-meet-you email\\n- [ ] Connect on LinkedIn\\n- [ ] Add to phone contacts / CRM\\n",
        },
        BuiltinTemplate {
            name: "Blank note",
            body: "# {{title}}\\n\\n{{cursor}}\\n",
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
            "# {{title}}\\n\\nDate: {{date}} {{time}}\\n{{cursor}}",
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
`.matchAll(/BuiltinTemplate \{\s*name: ("(?:[^"\\]|\\.)*"),\s*body: ("(?:[^"\\]|\\.)*"),\s*\}/g)].map(e=>({name:JSON.parse(e[1]),body:JSON.parse(e[2])})),E=e=>[`date`,`time`,`title`,`cursor`].filter(t=>e.includes(`{{${t}}}`));function D(e,t,n=new Date){let r=e=>String(e).padStart(2,`0`),i={date:`${n.getFullYear()}-${r(n.getMonth()+1)}-${r(n.getDate())}`,time:`${r(n.getHours())}:${r(n.getMinutes())}`,title:t,cursor:``};return e.replace(/\{\{(date|time|title|cursor)\}\}/g,(e,t)=>i[t])}var O=`nexajot-library`,fe=50,k=()=>new Date().toISOString(),A=()=>crypto.randomUUID(),j=e=>oe(`readonly`,e),M=e=>oe(`readwrite`,e),N=typeof BroadcastChannel>`u`?null:new BroadcastChannel(`nexajot`),P=(...e)=>N?.postMessage(e);function pe(e){N?.addEventListener(`message`,t=>e(t.data))}var F=null,I=Date.now(),me={key:`prefs`,app_lock:!1,auto_lock_secs:0},L=async e=>await e.get(`meta`,`prefs`)??me,R=()=>j(async e=>{let[t,n]=[await e.get(`meta`,`lock`),await L(e)],r=!!t&&n.app_lock;return{locked:r&&!F,auto_lock_secs:n.auto_lock_secs,has_passphrase:!!t,unlocked:!!F,app_lock:r}});async function z(e,t){let n=await o(e,t.salt);if(await c(n,t.verify)!==O)throw Error(`Wrong passphrase`);return n}var B=async(e,t)=>{let n=await e.get(`notes`,t);if(!n)throw Error(`note not found`);return n},V=async(e,t)=>(await e.get(`bodies`,t.id))?.html??``,H=(e,t)=>M(async n=>{let r={...await B(n,e),...t};return n.put(`notes`,r),r}).then(t=>(P(e),t));async function U(e,t){for(let n of[`versions`,`comments`,`attachments`])for(let r of await e.ofNote(n,t))e.del(n,r.id),n===`attachments`&&e.del(`blobs`,r.id);for(let n of[`notes`,`bodies`,`noteTags`])e.del(n,t)}function W(e,t,n){let r=k(),i={id:A(),notebook_id:null,body_text:``,created:r,updated:r,pinned:!1,encrypted:!1,deleted_at:null,...t};return e.put(`notes`,i),e.put(`bodies`,{id:i.id,html:n}),i}function G(e,t,n,r,i,a){let o={id:A(),note_id:t,hash:a,mime:r,size:i.length,filename:n,ocr_status:`skipped`,created:k()};return e.put(`attachments`,o),e.put(`blobs`,{id:o.id,data:i}),o}async function K(e){return[...new Uint8Array(await crypto.subtle.digest(`SHA-256`,e))].map(e=>e.toString(16).padStart(2,`0`)).join(``)}async function q(e,t={}){let n=ue(e,t);return n?j(async e=>{let[t,r,i,a,o,s]=[await e.all(`notes`),await e.all(`notebooks`),await e.all(`tags`),await e.all(`noteTags`),await e.all(`attachments`),await e.all(`tasks`)],c=new Map(r.map(e=>[e.id,e.name])),l=new Map(i.filter(e=>!e.deleted_at).map(e=>[e.id,e])),u=new Map(a.map(e=>[e.note_id,e.tag_ids.flatMap(e=>l.get(e)??[])])),d=new Map;for(let e of o)d.set(e.note_id,[...d.get(e.note_id)??[],e.mime]);let f=new Set(s.filter(e=>!e.deleted_at).map(e=>e.note_id));return t.filter(e=>!e.deleted_at&&n({id:e.id,title:e.title,text:e.body_text,notebookId:e.notebook_id,notebook:c.get(e.notebook_id??``)??``,tags:u.get(e.id)??[],created:e.created,updated:e.updated,mimes:d.get(e.id)??[],hasTask:f.has(e.id)})).sort((e,t)=>t.updated.localeCompare(e.updated)).map(e=>({id:e.id,title:e.title,score:1}))}):[]}function J(e,t,n){let r=URL.createObjectURL(new Blob([n],{type:t})),i=document.createElement(`a`);return i.href=r,i.download=e,i.click(),setTimeout(()=>URL.revokeObjectURL(r),6e4),`your downloads as ${e}`}function he(e){let t=document.createElement(`iframe`);return t.style.cssText=`position:fixed;width:0;height:0;border:0;visibility:hidden`,t.srcdoc=e,t.onload=()=>{let e=t.contentWindow;e&&(e.onafterprint=()=>t.remove(),e.focus(),e.print())},document.body.append(t),`the print window. Choose "Save as PDF" there.`}async function Y(e,t,n){let r=(await e.get(`noteTags`,t.id))?.tag_ids??[],i=[];for(let t of r){let n=await e.get(`tags`,t);n&&!n.deleted_at&&i.push(n.name)}let a=[];if(n)for(let n of await e.ofNote(`attachments`,t.id))a.push({filename:n.filename,mime:n.mime,data:(await e.get(`blobs`,n.id)).data});return{title:t.title||`Untitled`,html:await V(e,t),created:t.created,updated:t.updated,tags:i,files:a}}var X=()=>D(`{{date}}`,``),Z=`nexajot-web-backup`,ge=(e,t)=>t instanceof Uint8Array?{$b64:l(t)}:t,_e=(e,t)=>t&&typeof t==`object`&&typeof t.$b64==`string`?u(t.$b64):t;async function ve(){let e=await j(async e=>{let t={};for(let n of Object.keys(x))t[n]=await e.all(n);return t});return J(`NexaJot backup ${X()}.json`,`application/json`,JSON.stringify({format:Z,version:1,saved:k(),stores:e},ge))}async function ye(e){let t;try{t=JSON.parse(e,_e)}catch{}if(t?.format!==Z||t.version!==1||!Array.isArray(t.stores?.notes))throw Error(`This is not a backup file from the NexaJot web version`);for(let e of Object.keys(x))if((t.stores[e]??[]).some(t=>typeof t?.[x[e]]!=`string`))throw Error(`This backup file is damaged`);for(let e of t.stores.bodies??[])e.html!==void 0&&(e.html=p(String(e.html)));for(let e of t.stores.versions??[])e.html=p(String(e.html));return await M(async e=>{for(let n of Object.keys(x)){e.clear(n);for(let r of t.stores[n]??[])e.put(n,r)}}),F=null,P(),t.stores.notes.length}var Q=e=>e.filter(e=>!e.deleted_at),be=(e,t)=>M(async n=>{let r=await n.get(e,t.id);if(!r)throw Error(`not found`);let i={...r,name:t.name,updated:k()};return n.put(e,i),i}).then(e=>(P(),e)),$=(e,t)=>{let n={id:A(),updated:k(),deleted_at:null,...t};return M(async t=>(t.put(e,n),n)).then(e=>(P(),e))},xe={list_notebooks:async()=>Q(await j(e=>e.all(`notebooks`))),create_notebook:e=>$(`notebooks`,{name:e.name,stack:e.stack??null,color:e.color??null}),update_notebook:e=>be(`notebooks`,e),delete_notebook:async e=>{await M(async t=>t.del(`notebooks`,e.id)),P()},list_tags:async()=>Q(await j(e=>e.all(`tags`))),create_tag:e=>$(`tags`,{name:e.name,parent_id:e.parentId??null,color:e.color??null}),update_tag:e=>be(`tags`,e),delete_tag:async e=>{await M(async t=>t.del(`tags`,e.id)),P()},list_note_tag_pairs:async()=>(await j(e=>e.all(`noteTags`))).flatMap(e=>e.tag_ids.map(t=>({note_id:e.note_id,tag_id:t}))),set_note_tags:async e=>{await M(async t=>{await B(t,e.noteId),t.put(`noteTags`,{note_id:e.noteId,tag_ids:[...new Set(e.tagIds)]})}),P(e.noteId)},list_notes:async()=>Q(await j(e=>e.all(`notes`))).sort((e,t)=>t.updated.localeCompare(e.updated)),list_trashed_notes:async()=>(await j(e=>e.all(`notes`))).filter(e=>e.deleted_at),get_note_content:e=>j(async t=>{let n=await B(t,e.id);return{id:n.id,html:n.encrypted?``:await V(t,n),encrypted:n.encrypted}}),create_note:async t=>{let r=p(t.bodyHtml||e(t.body??``)),i=await M(async e=>W(e,{title:t.title,notebook_id:t.notebookId??null,body_text:t.body||n(r)},r));return navigator.storage?.persist?.().catch(()=>{}),P(i.id),i},update_note:async e=>{let t=e.bodyHtml==null?null:p(e.bodyHtml),n=await M(async n=>{let r=await B(n,e.id);if(r.encrypted&&t!==null)throw Error(`note is encrypted; decrypt it before editing`);let i={...r,title:e.title,notebook_id:e.notebookId??null,pinned:e.pinned??r.pinned,updated:k()};return r.encrypted||(i.body_text=e.body),n.put(`notes`,i),t!==null&&n.put(`bodies`,{id:r.id,html:t}),i});return P(n.id),n},move_note:e=>H(e.id,{notebook_id:e.notebookId??null,updated:k()}),soft_delete_note:async e=>{await H(e.id,{deleted_at:k()})},restore_note:e=>M(async t=>{let n=await B(t,e.id),r=n.notebook_id&&await t.get(`notebooks`,n.notebook_id);t.put(`notes`,{...n,notebook_id:r?n.notebook_id:null,deleted_at:null})}).then(()=>P(e.id)),purge_note:async e=>{await M(t=>U(t,e.id)),P(e.id)},empty_trash:async()=>{let e=await M(async e=>{let t=(await e.all(`notes`)).filter(e=>e.deleted_at).map(e=>e.id);for(let n of t)await U(e,n);return t});return P(...e),e.length},search_notes:e=>q(e.query),search_with_filters:async e=>{let t=e.filters??{},n=await q(t.text??``,{notebookId:t.notebook_id,tagIds:t.tag_ids});return{hits:n,query:t.text??``,total:n.length}},list_saved_searches:()=>j(e=>e.all(`saved`)),create_saved_search:e=>M(async t=>{let n={id:A(),name:e.name,query:e.query,updated:k()};return t.put(`saved`,n),n}),delete_saved_search:e=>M(async t=>t.del(`saved`,e.id)),list_tasks:async()=>Q(await j(e=>e.all(`tasks`))),create_task:e=>M(async t=>{let n={id:A(),note_id:e.noteId??null,title:e.title,done:!1,due_at:e.dueAt??null,remind_at:null,repeat_rule:e.repeatRule??null,priority:e.priority??`normal`,assignee:null,created:k(),updated:k()};return t.put(`tasks`,n),n}),toggle_task:e=>M(async t=>{let n=await t.get(`tasks`,e.id);n&&t.put(`tasks`,{...n,done:e.done,updated:k()})}),delete_task:e=>M(async t=>t.del(`tasks`,e.id)),list_templates:async()=>{let e=await j(e=>e.all(`templates`)),t=de.map(e=>({id:`builtin:${e.name}`,...e,variables:E(e.body),builtin:!0,updated:``})),n=(e,t)=>e.name.localeCompare(t.name);return[...t.sort(n),...e.sort(n)]},render_template:async e=>D(e.body??``,e.title??``),save_note_as_template:async e=>{let t=`# {{title}}\n\n${h(await j(async t=>{let n=await B(t,e.noteId);if(n.encrypted)throw Error(`Decrypt the note before saving it as a template`);return V(t,n)}))}`,n={id:A(),name:e.name,body:t,variables:E(t),builtin:!1,updated:k()};return await M(async e=>e.put(`templates`,n)),n},delete_template:e=>M(async t=>t.del(`templates`,e.id)),snapshot_note:e=>M(async t=>{let n=await B(t,e.noteId);if(n.encrypted)throw Error(`Encrypted notes do not keep version history`);let r={id:A(),note_id:n.id,html:await V(t,n),created:k(),author:e.author??null};t.put(`versions`,r);let i=(await t.ofNote(`versions`,n.id)).sort((e,t)=>t.created.localeCompare(e.created)).slice(fe);for(let e of i)t.del(`versions`,e.id)}),list_note_versions:async e=>(await j(t=>t.ofNote(`versions`,e.noteId))).sort((e,t)=>t.created.localeCompare(e.created)).map(({html:e,...t})=>({...t,snapshot_len:e.length})),restore_note_version:async e=>{P(await M(async t=>{let r=await t.get(`versions`,e.versionId);if(!r)throw Error(`version not found`);let i=await B(t,r.note_id);return t.put(`versions`,{id:A(),note_id:i.id,html:await V(t,i),created:k(),author:`pre-restore`}),t.put(`notes`,{...i,body_text:n(r.html),updated:k()}),t.put(`bodies`,{id:i.id,html:r.html}),i.id}))},import_enex_cmd:async e=>{let{notes:t,warnings:r}=ie(e.xml),i=new Map;for(let e of t.flatMap(e=>e.files))i.set(e.data,await K(e.data));let a=String(e.notebookName??``).trim(),o=await M(async e=>{let r;a&&(r=Q(await e.all(`notebooks`)).find(e=>e.name.toLowerCase()===a.toLowerCase()),r||(r={id:A(),name:a,updated:k(),deleted_at:null},e.put(`notebooks`,r)));let o=new Map(Q(await e.all(`tags`)).map(e=>[e.name.toLowerCase(),e.id])),s=0;for(let a of t){let t=W(e,{title:a.title,notebook_id:r?.id??null,body_text:n(a.html),created:a.created,updated:a.updated},a.html),c=a.tags.map(t=>{let n=o.get(t.toLowerCase());return n||(n=A(),o.set(t.toLowerCase(),n),e.put(`tags`,{id:n,name:t,parent_id:null,color:null,updated:k(),deleted_at:null}),s++),n});c.length&&e.put(`noteTags`,{note_id:t.id,tag_ids:[...new Set(c)]});for(let n of a.files)G(e,t.id,n.filename,n.mime,n.data,i.get(n.data))}return{notes:t.length,tags:s,attachments:i.size}});return P(),{...o,warnings:r}},export_note_cmd:async e=>{let t=await j(async t=>{let n=await B(t,e.noteId);if(n.encrypted)throw Error(`Decrypt the note before exporting it`);return Y(t,n,e.format===`enex`)}),n=b(t.title);switch(e.format){case`md`:return J(`${n}.md`,`text/markdown`,te(t));case`html`:return J(`${n}.html`,`text/html`,g(t));case`txt`:return J(`${n}.txt`,`text/plain`,ne(t));case`enex`:return J(`${n}.enex`,`application/xml`,v([t]));case`pdf`:return he(g(t));default:throw Error(`Unknown format ${e.format}`)}},export_library_cmd:async e=>{if(e.format===`json`)return ve();let{notes:t,locked:n}=await j(async e=>{let t=Q(await e.all(`notes`)),n=[];for(let r of t)r.encrypted||n.push(await Y(e,r,!0));return{notes:n,locked:t.length-n.length}}),r=J(`NexaJot notes ${X()}.enex`,`application/xml`,v(t));return n?`${r}. ${n} encrypted note${n===1?` was`:`s were`} left out: decrypt first to include ${n===1?`it`:`them`}.`:r},restore_web_backup:e=>ye(e.text),save_contact_vcard:async e=>J(`${b(e.name||`Contact`)}.vcf`,`text/vcard`,e.vcard),is_locked:R,touch_activity:async()=>{I=Date.now()},check_auto_lock:async()=>{let{auto_lock_secs:e}=await j(L);return F&&e>0&&Date.now()-I>e*1e3&&(F=null),R()},lock_library:()=>(F=null,R()),unlock_library:async e=>{let t=String(e.passphrase),n=await j(e=>e.get(`meta`,`lock`));if(n)F=await z(t,n);else{if([...t].length<6)throw Error(`Choose a passphrase of at least 6 characters`);let e=a(16),n=await o(t,e),r={key:`lock`,salt:e,verify:await s(n,O)};await M(async e=>{if(await e.get(`meta`,`lock`))throw Error(`A passphrase was just set in another tab. Enter that one.`);e.put(`meta`,r)}),F=n}return I=Date.now(),R()},set_app_lock:async e=>(await M(async t=>{if(e.enabled&&!await t.get(`meta`,`lock`))throw Error(`Set a library passphrase first`);t.put(`meta`,{...await L(t),app_lock:!!e.enabled})}),R()),set_auto_lock:e=>M(async t=>t.put(`meta`,{...await L(t),auto_lock_secs:e.secs})),encrypt_note_cmd:async e=>{let t=F;if(!t)throw Error(`library locked`);let n=await j(async t=>{let n=await B(t,e.noteId);return n.encrypted?null:{html:await V(t,n)}});if(!n)return;let r=await s(t,n.html);await M(async t=>{let i=await B(t,e.noteId);if(i.encrypted||await V(t,i)!==n.html)throw Error(`The note just changed in another tab. Try again.`);t.put(`notes`,{...i,encrypted:!0,body_text:``,updated:k()}),t.put(`bodies`,{id:i.id,sealed:r});for(let e of await t.ofNote(`versions`,i.id))t.del(`versions`,e.id)}),P(e.noteId)},decrypt_note_cmd:async e=>{let{lock:t,sealed:r}=await j(async t=>({lock:await t.get(`meta`,`lock`),sealed:(await t.get(`bodies`,e.noteId))?.sealed}));if(!t||!r)throw Error(`This note is not encrypted`);let i=await z(String(e.passphrase),t),a=await c(i,r);if(a===null)throw Error(`This note was encrypted with a different passphrase`);await M(async t=>{t.put(`notes`,{...await B(t,e.noteId),encrypted:!1,body_text:n(a),updated:k()}),t.put(`bodies`,{id:e.noteId,html:a})}),F=i,I=Date.now(),P(e.noteId)},list_attachments:e=>j(t=>t.ofNote(`attachments`,e.noteId)),add_attachment:async e=>{let t=new Uint8Array(e.bytes),n=await K(t),r=await M(async r=>(await B(r,e.noteId),G(r,e.noteId,e.filename,e.mime,t,n)));return P(e.noteId),r},save_attachment:async e=>{let t=await j(async t=>({row:await t.get(`attachments`,e.id),data:(await t.get(`blobs`,e.id))?.data}));if(!t.row||!t.data)throw Error(`attachment not found`);return J(t.row.filename,`application/octet-stream`,t.data)},list_comments_cmd:async e=>(await j(t=>t.ofNote(`comments`,e.noteId))).sort((e,t)=>e.created.localeCompare(t.created)),add_comment_cmd:e=>M(async t=>{let n={id:A(),note_id:e.noteId,parent_id:null,author:e.author,body:e.body,resolved:!1,created:k()};return t.put(`comments`,n),n}),resolve_comment_cmd:e=>M(async t=>{let n=await t.get(`comments`,e.commentId);n&&t.put(`comments`,{...n,resolved:e.resolved})}),shared_with_me_cmd:async()=>[],get_presence_cmd:async()=>[],set_presence_cmd:async()=>null,cloud_backup_status:async()=>({newer_from:null,this_device:`Browser`})};async function Se(e,t){let n=xe[e];if(!n)throw Error(`This needs the NexaJot app for Mac or Windows`);return n(t)}export{pe as onOtherTab,Se as webInvoke};