import type { ElementHandle, RootHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export type DialogDismissReason = "escape" | "outside" | "button";
export interface DialogProps {
    title: string;
    description: string;
    dismissOnOutside: boolean;
    onClose: ((reason: DialogDismissReason) => void) | null;
}
export interface DialogHandle extends ComponentHandle<DialogProps, HTMLDialogElement> {
    readonly content: ElementHandle<HTMLDivElement>;
    readonly actions: ElementHandle<HTMLDivElement>;
    readonly isOpen: boolean;
    open(): void;
    close(): void;
}
export declare function createDialog(root: RootHandle, options: Pick<DialogProps, "title"> & Partial<Omit<DialogProps, "title">>): DialogHandle;
export declare function createModalSurface(root: RootHandle, options: Pick<DialogProps, "title"> & Partial<Omit<DialogProps, "title">>, edge?: "left" | "right" | "top" | "bottom"): DialogHandle;
