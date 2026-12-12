import type { ElementHandle, RootHandle } from "../../core/index.js";
import type { OverlayPlacement } from "../../interaction/index.js";
import type { ComponentHandle } from "../contract.js";
export interface TooltipProps {
    text: string;
    delay: number;
}
export interface TooltipOptions extends Partial<Omit<TooltipProps, "text">> {
    text: string;
    placement?: OverlayPlacement;
}
export interface TooltipHandle extends ComponentHandle<TooltipProps, HTMLDivElement> {
    readonly isOpen: boolean;
}
export declare function createTooltip(root: RootHandle, target: ElementHandle, options: TooltipOptions): TooltipHandle;
