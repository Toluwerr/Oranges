import type { ComponentHandle } from "../contract.js";
export interface TagInputProps {
    label: string;
    tags: readonly string[];
    placeholder: string;
    maxTags: number | null;
    disabled: boolean;
    onChange: ((tags: readonly string[]) => void) | null;
}
export type TagInputHandle = ComponentHandle<TagInputProps, HTMLDivElement>;
export declare function createTagInput(options: Pick<TagInputProps, "label"> & Partial<TagInputProps>, ownerDocument?: Document): TagInputHandle;
