import type { ComponentHandle } from "../contract.js";
import type { ButtonVariant, ButtonSize } from "./button.js";
import type { IconName } from "../content/icon.js";
export interface TaskControlProps {
    label: string;
    pendingLabel: string;
    successMessage: string;
    errorMessage: string;
    disabled: boolean;
    variant: ButtonVariant;
    size: ButtonSize;
    icon: IconName | null;
}
export type TaskState = "idle" | "pending" | "success" | "error";
export type TaskControlHandle<P extends TaskControlProps> = ComponentHandle<P, HTMLDivElement> & {
    readonly state: TaskState;
};
export declare function createTaskControl<P extends TaskControlProps>(initial: P, execute: (props: Readonly<P>, signal: AbortSignal, document: Document) => void | Promise<void>, ownerDocument?: Document): TaskControlHandle<P>;
