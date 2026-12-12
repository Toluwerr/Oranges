import type { ElementHandle, RootHandle } from "../../core/index.js";
import type { OverlayPlacement } from "../../interaction/index.js";
import type { ComponentHandle } from "../contract.js";
export interface PopoverProps {
    label: string;
    onOpenChange: ((open: boolean) => void) | null;
}
export interface PopoverOptions extends Partial<Omit<PopoverProps, "label">> {
    label: string;
    placement?: OverlayPlacement;
}
export interface PopoverHandle extends ComponentHandle<PopoverProps, HTMLDivElement> {
    readonly isOpen: boolean;
    open(): void;
    close(): void;
    toggle(): void;
    reposition(): void;
}
export declare function createPopover(root: RootHandle, trigger: ElementHandle<HTMLButtonElement>, options: PopoverOptions): PopoverHandle;
