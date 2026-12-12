import type { ComponentHandle } from "../contract.js";
export interface AlertProps {
    title: string;
    description: string;
    tone: "info" | "error";
    dismissible: boolean;
    onDismiss: (() => void) | null;
}
export type AlertHandle = ComponentHandle<AlertProps, HTMLDivElement>;
export declare function createAlert(options: Pick<AlertProps, "title"> & Partial<Omit<AlertProps, "title">>, ownerDocument?: Document): AlertHandle;
