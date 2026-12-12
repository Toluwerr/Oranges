import type { TaskControlProps, TaskControlHandle } from "./task-control.js";
export interface AsyncButtonProps extends TaskControlProps {
    action: (signal: AbortSignal) => void | Promise<void>;
}
export type AsyncButtonHandle = TaskControlHandle<AsyncButtonProps>;
export declare function createAsyncButton(options: Pick<AsyncButtonProps, "label" | "action"> & Partial<Omit<AsyncButtonProps, "label" | "action">>, ownerDocument?: Document): AsyncButtonHandle;
