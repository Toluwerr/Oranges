import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
import type { SurfaceVariant } from "../surfaces/surface.js";
export interface SidebarProps {
    label: string;
    variant: SurfaceVariant;
}
export interface SidebarHandle extends ComponentHandle<SidebarProps, HTMLDivElement> {
    readonly header: ElementHandle<HTMLDivElement>;
    readonly navigation: ElementHandle<HTMLElement>;
    readonly footer: ElementHandle<HTMLDivElement>;
}
export declare function createSidebar(options?: Partial<SidebarProps>, ownerDocument?: Document): SidebarHandle;
