import type { ComponentHandle } from "../contract.js";
export interface KeyboardShortcutProps {
    keys: readonly string[];
    label: string | null;
}
export type KeyboardShortcutHandle = ComponentHandle<KeyboardShortcutProps, HTMLSpanElement>;
export declare function createKeyboardShortcut(options: Pick<KeyboardShortcutProps, "keys"> & Partial<KeyboardShortcutProps>, ownerDocument?: Document): KeyboardShortcutHandle;
