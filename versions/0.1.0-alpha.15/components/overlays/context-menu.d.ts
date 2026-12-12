import type { ElementHandle, RootHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
import type { IconName } from "../content/icon.js";
export interface ContextMenuItem {
    id: string;
    label: string;
    icon?: IconName;
    disabled?: boolean;
}
export interface ContextMenuProps {
    label: string;
    onSelect: ((id: string, event: Event) => void) | null;
}
export interface ContextMenuHandle extends ComponentHandle<ContextMenuProps, HTMLDivElement> {
    readonly isOpen: boolean;
    open(point?: {
        x: number;
        y: number;
    }): void;
    close(): void;
}
export declare function createActionMenu(root: RootHandle, target: ElementHandle, items: readonly ContextMenuItem[], options: Pick<ContextMenuProps, "label"> & Partial<Omit<ContextMenuProps, "label">>, activation: "context" | "button"): ContextMenuHandle;
export declare function createContextMenu(root: RootHandle, target: ElementHandle, items: readonly ContextMenuItem[], options: Pick<ContextMenuProps, "label"> & Partial<Omit<ContextMenuProps, "label">>): ContextMenuHandle;
