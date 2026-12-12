import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
import type { SurfaceVariant } from "./surface.js";
export interface PanelProps {
    title: string;
    variant: SurfaceVariant;
}
export interface PanelHandle extends ComponentHandle<PanelProps, HTMLElement> {
    readonly content: ElementHandle<HTMLDivElement>;
    readonly actions: ElementHandle<HTMLDivElement>;
}
export declare function createPanel(options?: Partial<PanelProps>, ownerDocument?: Document): PanelHandle;
