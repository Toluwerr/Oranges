import type { TaskControlProps, TaskControlHandle } from "./task-control.js";
export interface CopyButtonProps extends TaskControlProps {
    text: string;
    writeText: ((text: string, signal: AbortSignal) => void | Promise<void>) | null;
}
export type CopyButtonHandle = TaskControlHandle<CopyButtonProps>;
export declare function createCopyButton(options: Pick<CopyButtonProps, "text"> & Partial<Omit<CopyButtonProps, "text">>, ownerDocument?: Document): CopyButtonHandle;
