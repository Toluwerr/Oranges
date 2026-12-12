import type { RootHandle } from "../../core/index.js";
import type { ToolbarHandle } from "../structures/toolbar.js";
import type { DropdownMenuHandle, DropdownMenuItem } from "../overlays/dropdown-menu.js";
export interface MenuBarGroup {
    id: string;
    label: string;
    items: readonly DropdownMenuItem[];
    disabled?: boolean;
}
export interface MenuBarOptions {
    label?: string;
    onSelect?: (groupId: string, itemId: string, event: Event) => void;
}
export interface MenuBarHandle extends ToolbarHandle {
    getMenu(id: string): DropdownMenuHandle;
    closeMenus(): void;
}
export declare function createMenuBar(root: RootHandle, groups: readonly MenuBarGroup[], options?: MenuBarOptions): MenuBarHandle;
