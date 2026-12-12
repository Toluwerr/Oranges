import type { ElementHandle, RootHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export type NotificationTone = "info" | "success" | "error";
export type NotificationDismissReason = "button" | "timeout";
export interface NotificationProps {
    title: string;
    description: string;
    tone: NotificationTone;
    duration: number | null;
    onDismiss: ((reason: NotificationDismissReason) => void) | null;
}
export interface NotificationHandle extends ComponentHandle<NotificationProps, HTMLDivElement> {
    dismiss(): void;
}
export declare function createNotification(parent: RootHandle | ElementHandle, options: Pick<NotificationProps, "title"> & Partial<Omit<NotificationProps, "title">>): NotificationHandle;
