import type { RootHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
import type { IconName } from "../content/icon.js";
export interface CommandItem {
    id: string;
    label: string;
    keywords?: readonly string[];
    icon?: IconName;
    disabled?: boolean;
}
export interface CommandPaletteProps {
    title: string;
    placeholder: string;
    items: readonly CommandItem[];
    query: string;
    onSelect: ((id: string) => void) | null;
}
export interface CommandPaletteHandle extends ComponentHandle<CommandPaletteProps, HTMLDivElement> {
    readonly isOpen: boolean;
    open(): void;
    close(): void;
}
export declare function createCommandPalette(root: RootHandle, items: readonly CommandItem[], options?: Partial<Omit<CommandPaletteProps, "items">>): CommandPaletteHandle;
