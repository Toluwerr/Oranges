import type { ComponentHandle } from "../contract.js";
import type { IconName } from "../content/icon.js";
export type NavigationMode = "bar" | "vertical" | "rail" | "bottom";
export interface NavigationItem {
    readonly id: string;
    readonly label: string;
    readonly icon?: IconName;
    readonly href?: string;
    readonly disabled?: boolean;
}
export interface NavigationGroup {
    readonly id: string;
    readonly label?: string;
    readonly items: readonly NavigationItem[];
}
export interface NavigationBarProps {
    label: string;
    groups: readonly NavigationGroup[];
    selected: string | null;
    mode: NavigationMode;
    onChange: ((id: string) => void) | null;
}
export type NavigationBarHandle = ComponentHandle<NavigationBarProps, HTMLElement>;
export declare function createNavigationBar(groups: readonly NavigationGroup[], options?: Partial<Omit<NavigationBarProps, "groups">>, ownerDocument?: Document): NavigationBarHandle;
