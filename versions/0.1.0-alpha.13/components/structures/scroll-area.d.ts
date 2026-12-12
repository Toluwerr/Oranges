import type { ComponentHandle } from "../contract.js";
export interface ScrollState {
    readonly left: number;
    readonly top: number;
    readonly scrollWidth: number;
    readonly scrollHeight: number;
    readonly clientWidth: number;
    readonly clientHeight: number;
}
export interface ScrollAreaProps {
    horizontal: boolean;
    vertical: boolean;
    label: string;
    scrollbar?: "thin" | "auto" | "none";
    gutter?: "auto" | "stable" | "both-edges";
    visibility?: "auto" | "always";
    chain?: "auto" | "contain" | "none";
    inset?: number;
    onScroll?: ((state: ScrollState) => void) | null;
}
export interface ScrollAreaHandle extends ComponentHandle<ScrollAreaProps, HTMLDivElement> {
    getScrollState(): ScrollState;
    scrollTo(options: ScrollToOptions): this;
}
export declare function createScrollArea(options?: Partial<ScrollAreaProps>, ownerDocument?: Document): ScrollAreaHandle;
