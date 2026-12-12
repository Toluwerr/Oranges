import type { ComponentHandle } from "../contract.js";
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
export declare function createRichTextEditor(options?: Partial<RichTextEditorProps>, ownerDocument?: Document): RichTextEditorHandle;
