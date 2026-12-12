import type { ButtonProps } from "../controls/button.js";
import type { ComponentHandle } from "../contract.js";
export interface ScrollToControlProps extends Omit<ButtonProps, "type" | "onClick"> {
    target: Element;
    block: ScrollLogicalPosition;
    inline: ScrollLogicalPosition;
    behavior: "auto" | "smooth";
}
export type ScrollToControlHandle = ComponentHandle<ScrollToControlProps, HTMLDivElement>;
export declare function createScrollToControl(options: Pick<ScrollToControlProps, "target" | "label"> & Partial<ScrollToControlProps>, ownerDocument?: Document): ScrollToControlHandle;
