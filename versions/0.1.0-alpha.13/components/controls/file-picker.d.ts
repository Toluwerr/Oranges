import type { ComponentHandle } from "../contract.js";
export interface FilePickerProps {
    label: string;
    accept: string;
    multiple: boolean;
    disabled: boolean;
    required: boolean;
    name: string;
    onChange: ((files: readonly File[]) => void) | null;
}
export type FilePickerHandle = ComponentHandle<FilePickerProps, HTMLInputElement> & {
    readonly files: readonly File[];
    clear(): void;
};
export declare function createFilePicker(options: Pick<FilePickerProps, "label"> & Partial<FilePickerProps>, ownerDocument?: Document): FilePickerHandle;
