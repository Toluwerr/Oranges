import { createElement, registerElementStyle } from "../../core/index.js";
import { defaultTokens } from "../../theme/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";
import { createIconButton } from "./icon-button.js";
import type { IconName } from "../content/icon.js";
import { createToolbar } from "../structures/toolbar.js";
import { cleanRichText } from "./rich-text-html.js";

export type RichTextCommand = "bold" | "italic" | "underline" | "strikeThrough" | "insertUnorderedList" | "insertOrderedList" | "undo" | "redo";
export interface RichTextEditorProps {
  label: string;
  html: string;
  placeholder: string;
  readOnly: boolean;
  toolbar: boolean;
  onChange: ((html: string) => void) | null;
}
export interface RichTextEditorHandle extends ComponentHandle<RichTextEditorProps, HTMLDivElement> {
  getHTML(): string;
  setHTML(html: string): this;
  focus(): this;
  execute(command: RichTextCommand): boolean;
}

const commands: readonly { command: RichTextCommand; label: string; icon: IconName; toggle?: boolean }[] = [
  { command: "bold", label: "Bold", icon: "bold", toggle: true },
  { command: "italic", label: "Italic", icon: "italic", toggle: true },
  { command: "underline", label: "Underline", icon: "underline", toggle: true },
  { command: "strikeThrough", label: "Strikethrough", icon: "strikethrough", toggle: true },
  { command: "insertUnorderedList", label: "Bulleted list", icon: "list", toggle: true },
  { command: "insertOrderedList", label: "Numbered list", icon: "list-ordered", toggle: true },
  { command: "undo", label: "Undo", icon: "undo-2" },
  { command: "redo", label: "Redo", icon: "redo-2" }
];
const { color, state, space, radius, typography } = defaultTokens;
const style = `
[data-ui-rich-text] { display: flex; flex-direction: column; gap: ${space.sm}; min-width: 0; min-height: 0; }
[data-ui-rich-text] [data-ui-rich-toolbar][hidden] { display: none; }
[data-ui-rich-text] [data-ui-rich-toolbar] button[aria-pressed="true"] { background: ${state.selectedSurface}; color: ${state.selectedText}; }
[data-ui-rich-content] {
  box-sizing: border-box; min-height: 144px; min-width: 0; padding: ${space.md};
  overflow: auto; overflow-wrap: anywhere; white-space: pre-wrap;
  border: 1px solid ${color.border}; border-radius: ${radius.md};
  background: ${color.surface}; color: ${color.text};
  font: ${typography.weightRegular} ${typography.sizeMd}/${typography.lineHeightNormal} ${typography.fontFamily};
}
[data-ui-rich-content]:focus-visible { outline: ${state.focusWidth} solid ${state.focusRing}; outline-offset: -2px; }
[data-ui-rich-content][data-empty]::before { content: attr(data-placeholder); color: ${color.textSecondary}; pointer-events: none; }
[data-ui-rich-content] p, [data-ui-rich-content] div { margin: 0; }
[data-ui-rich-content] ul, [data-ui-rich-content] ol { margin-block: ${space.xs}; padding-inline-start: ${space.xl}; }
`;

export function createRichTextEditor(options: Partial<RichTextEditorProps> = {}, ownerDocument?: Document): RichTextEditorHandle {
  const root = createElement("div", { attributes: { "data-ui-rich-text": true } }, ownerDocument);
  const doc = root.element.ownerDocument;
  const initial: RichTextEditorProps = {
    label: options.label ?? "Rich text editor",
    html: cleanRichText(doc, options.html ?? ""),
    placeholder: options.placeholder ?? "",
    readOnly: options.readOnly ?? false,
    toolbar: options.toolbar ?? true,
    onChange: options.onChange ?? null
  };
  if (!initial.label.trim()) { root.dispose(); throw new TypeError("Rich text requires a label"); }
  const toolbar = createToolbar({ label: "Text formatting" }, doc);
  toolbar.update({ attributes: { "data-ui-rich-toolbar": true } });
  const editor = createElement("div", { attributes: { "data-ui-rich-content": true, role: "textbox", "aria-multiline": "true", tabindex: 0 } }, doc);
  root.append(toolbar).append(editor);
  let saved: Range | null = null;
  let lastHTML = initial.html;
  let composing = false;

  function selection(): Selection | null {
    const scope = editor.element.getRootNode() as Node & { getSelection?: () => Selection | null };
    return scope.getSelection?.() ?? doc.getSelection();
  }
  function owns(range: Range): boolean {
    return editor.element.contains(range.startContainer) && editor.element.contains(range.endContainer);
  }
  function remember(): void {
    const current = selection();
    if (current?.rangeCount) {
      const range = current.getRangeAt(0);
      if (owns(range)) saved = range.cloneRange();
    }
  }
  function restoreSelection(): void {
    const current = selection();
    if (!current) return;
    if (current.rangeCount && owns(current.getRangeAt(0))) return;
    const range = saved && owns(saved) ? saved : doc.createRange();
    if (range !== saved) { range.selectNodeContents(editor.element); range.collapse(false); }
    current.removeAllRanges();
    current.addRange(range);
  }
  const buttons = commands.map(item => {
    const button = createIconButton({ label: item.label, icon: item.icon, size: "small", onClick: () => execute(item.command) }, doc);
    button.update({ attributes: { title: item.label, "aria-pressed": item.toggle ? "false" : null } });
    button.on("mousedown", event => { remember(); event.preventDefault(); });
    toolbar.leading.append(button);
    return { item, button };
  });

  function syncButtons(): void {
    const current = selection();
    const inside = current !== null && current.rangeCount > 0 && owns(current.getRangeAt(0));
    for (const { item, button } of buttons) {
      if (!item.toggle) continue;
      if (inside) {
        let pressed = false;
        try { pressed = doc.queryCommandState(item.command); } catch { pressed = false; }
        button.update({ attributes: { "aria-pressed": String(pressed) } });
      }
    }
  }
  function updateEmpty(): void {
    editor.update({ attributes: { "data-empty": editor.element.textContent === "" && !editor.element.querySelector("ul,ol") } });
  }
  function publish(): void {
    if (root.disposed || composing) return;
    const html = cleanRichText(doc, editor.element.innerHTML);
    const changed = html !== lastHTML;
    lastHTML = html;
    if (component.props.html !== html) component.setProps({ html });
    updateEmpty();
    remember();
    syncButtons();
    if (changed) component.props.onChange?.(html);
  }
  function execute(command: RichTextCommand): boolean {
    if (root.disposed) throw new Error("Rich text editor has been disposed");
    if (!commands.some(item => item.command === command)) throw new TypeError("Unsupported rich text command");
    if (component.props.readOnly || composing || !editor.element.isConnected) return false;
    remember();
    editor.element.focus({ preventScroll: true });
    restoreSelection();
    let result = false;
    try {
      doc.execCommand("styleWithCSS", false, "false");
      result = doc.execCommand(command, false);
    } catch { return false; }
    if (!root.disposed) publish();
    return result;
  }

  const component = createComponent<RichTextEditorProps, HTMLDivElement>(root, initial, (_, props, previous) => {
    if (!props.label.trim()) throw new TypeError("Rich text requires a label");
    const html = cleanRichText(doc, props.html);
    if (!previous || (previous.html !== props.html && cleanRichText(doc, editor.element.innerHTML) !== html)) {
      editor.element.innerHTML = html;
      saved = null;
    }
    lastHTML = html;
    editor.update({ attributes: {
      "aria-label": props.label, "aria-readonly": String(props.readOnly),
      contenteditable: String(!props.readOnly), "data-placeholder": props.placeholder,
      "aria-placeholder": props.placeholder || null
    } });
    toolbar.update({ attributes: { hidden: !props.toolbar } });
    for (const { button } of buttons) button.setProps({ disabled: props.readOnly });
    updateEmpty();
  });
  editor.on("input", publish);
  editor.on("compositionstart", () => { composing = true; });
  editor.on("compositionend", () => { composing = false; publish(); });
  editor.on("keyup", () => { remember(); syncButtons(); });
  editor.on("mouseup", () => { remember(); syncButtons(); });
  editor.on("focusout", remember);
  editor.on("paste", event => {
    event.preventDefault();
    if (component.props.readOnly) return;
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (!text) return;
    try {
      if (doc.execCommand("insertText", false, text)) { if (!root.disposed) publish(); return; }
    } catch {}
    if (root.disposed) return;
    const current = selection();
    if (!current?.rangeCount) return;
    const range = current.getRangeAt(0);
    if (!owns(range)) return;
    range.deleteContents();
    const node = doc.createTextNode(text);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    current.removeAllRanges();
    current.addRange(range);
    publish();
  });
  editor.on("dragover", event => event.preventDefault());
  editor.on("drop", event => event.preventDefault());
  editor.on("keydown", event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    const command = key === "b" ? "bold" : key === "i" ? "italic" : key === "u" ? "underline" : null;
    if (command && !event.shiftKey) { event.preventDefault(); execute(command); }
  });
  function trackSelection(): void {
    if (root.disposed) return;
    remember();
    syncButtons();
  }
  doc.addEventListener("selectionchange", trackSelection);
  root.addCleanup(() => { doc.removeEventListener("selectionchange", trackSelection); saved = null; });
  registerElementStyle(root, style);
  const result = component as RichTextEditorHandle;
  function assertActive(): void { if (root.disposed) throw new Error("Rich text editor has been disposed"); }
  Object.defineProperties(result, {
    getHTML: { value() { assertActive(); return cleanRichText(doc, editor.element.innerHTML); } },
    setHTML: { value(html: string) { assertActive(); component.setProps({ html: cleanRichText(doc, html) }); return result; } },
    focus: { value() { assertActive(); editor.element.focus(); return result; } },
    execute: { value: execute }
  });
  return result;
}
