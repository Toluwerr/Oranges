import type { ElementHandle, RootHandle } from "../core/index.js";
export type OverlayPlacement = "bottom" | "top" | "left" | "right";
export type OverlayDismissReason = "outside" | "escape";
export interface OverlayOptions {
    placement?: OverlayPlacement;
    getAnchorRect?: () => DOMRectReadOnly;
    onDismiss?: (reason: OverlayDismissReason) => void;
}
export interface OverlayHandle {
    readonly content: ElementHandle<HTMLDivElement>;
    readonly isOpen: boolean;
    readonly disposed: boolean;
    open(): void;
    close(): void;
    reposition(): void;
    dispose(): void;
}
export declare function dismissModalOverlays(modal: HTMLDialogElement): void;
export declare function createOverlay(root: RootHandle, anchor: HTMLElement, options?: OverlayOptions): OverlayHandle;
