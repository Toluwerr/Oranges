import type { ComponentHandle } from "../contract.js";
export interface FileListItem {
    id: string;
    name: string;
    size: number;
}
export interface FileListProps {
    label: string;
    files: readonly FileListItem[];
    disabled: boolean;
    onRemove: ((id: string) => void) | null;
}
export type FileListHandle = ComponentHandle<FileListProps, HTMLUListElement>;
export declare function createFileList(options: Pick<FileListProps, "label"> & Partial<FileListProps>, ownerDocument?: Document): FileListHandle;
