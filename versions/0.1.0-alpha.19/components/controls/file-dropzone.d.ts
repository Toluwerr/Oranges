import type { ComponentHandle } from "../contract.js";
export interface FileDropzoneProps {
    label: string;
    description: string;
    accept: string;
    multiple: boolean;
    disabled: boolean;
    onFiles: ((files: readonly File[]) => void) | null;
    onReject: ((files: readonly File[]) => void) | null;
}
export type FileDropzoneHandle = ComponentHandle<FileDropzoneProps, HTMLDivElement>;
export declare function createFileDropzone(options: Pick<FileDropzoneProps, "label"> & Partial<FileDropzoneProps>, ownerDocument?: Document): FileDropzoneHandle;
