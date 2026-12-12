# Rich Text Editor

A lightweight contenteditable field with the existing Toolbar and icon buttons.

```js
const editor = UI.createRichTextEditor({
  label: "Notes",
  html: "<p>Start writing</p>",
  placeholder: "Write something",
  onChange: html => saveNotes(html)
});
root.append(editor);
editor.setHTML("<p><strong>Updated</strong> notes</p>");
```

Formatting commands include bold, italic, underline, strikethrough, ordered and unordered lists, undo and redo. Ctrl or Command+B/I/U toggle formatting. Toolbar buttons retain the editor selection where supported. Use execute(command) to request a formatting operation; it returns the browser's success result. The editor uses the browser's legacy execCommand editing API to retain native undo and caret behavior. Command availability, markup, and undo behavior vary by browser, particularly with shadow-root selections. This is not a full structured document editor.

Use getHTML for sanitized output, setHTML for sanitized programmatic replacement, and onChange for sanitized user updates. The html input prop is sanitized before mounting; direct setProps may retain the original input string in props, so use getHTML for export. The allowlist preserves paragraphs, divs, line breaks, basic text formatting, lists, blockquotes, and headings 1 through 3. All attributes are stripped, unknown HTML wrappers are unwrapped, and active or foreign content is discarded. Paste inserts plain text; dropping content is disabled. Native editing DOM is not a general-purpose safe HTML rendering surface; export through getHTML or onChange and validate again at external trust boundaries.

Set toolbar false to hide formatting controls, or readOnly true to disable editing and formatting. Programmatic replacement does not invoke onChange. External replacement may clear native undo history. Custom links, embedded media, tables, document collaboration and code editing are not included.

For reliable native editing across browser engines, mount the editor in a non-isolated root (`isolate: false`). WebKit shadow-root editing is not fully verified. Sanitized import and export remain available in either root mode.
