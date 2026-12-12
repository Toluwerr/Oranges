import type { TaskControlProps, TaskControlHandle } from "./task-control.js";
export interface DownloadButtonProps extends TaskControlProps {
    filename: string;
    data: Blob | (() => Blob | Promise<Blob>);
}
export type DownloadButtonHandle = TaskControlHandle<DownloadButtonProps>;
export declare function createDownloadButton(options: Pick<DownloadButtonProps, "filename" | "data"> & Partial<DownloadButtonProps>, ownerDocument?: Document): DownloadButtonHandle;
