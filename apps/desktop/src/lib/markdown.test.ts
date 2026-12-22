import { describe, expect, it } from 'vitest';
import { isMarkdownFile, markdownToHtml } from './markdown';

describe('markdownToHtml checklists', () => {
  it('nests indented checklist items as subtasks', () => {
    const html = markdownToHtml('- [ ] Parent\n  - [ ] Sub one\n  - [x] Sub two\n- [ ] Next');
    expect(html).toBe(
      '<ul data-type="taskList">' +
        '<li data-type="taskItem" data-checked="false"><p>Parent</p>' +
        '<ul data-type="taskList">' +
        '<li data-type="taskItem" data-checked="false"><p>Sub one</p></li>' +
        '<li data-type="taskItem" data-checked="true"><p>Sub two</p></li>' +
        '</ul></li>' +
        '<li data-type="taskItem" data-checked="false"><p>Next</p></li>' +
        '</ul>',
    );
  });

  it('closes a nested checklist at the end of the list', () => {
    const html = markdownToHtml('- [ ] A\n  - [ ] a1\n\nText');
    expect(html).toBe(
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>A</p>' +
        '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>a1</p></li></ul></li></ul>' +
        '<p>Text</p>',
    );
  });

  it('keeps flat checklists unchanged', () => {
    expect(markdownToHtml('- [ ] a\n- [x] b')).toBe(
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>a</p></li>' +
        '<li data-type="taskItem" data-checked="true"><p>b</p></li></ul>',
    );
  });
});

describe('isMarkdownFile', () => {
  it('goes by the extension, in any case', () => {
    expect(['a.md', 'B.MD', 'c.markdown', 'd.mdown', 'e.txt'].every(isMarkdownFile)).toBe(true);
    expect(['a.pdf', 'md', 'notes', 'a.md.zip'].some(isMarkdownFile)).toBe(false);
  });
});
