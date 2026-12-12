import type { ComponentHandle } from "../contract.js";
import type { FieldProps } from "./field.js";
export interface SearchFieldProps extends FieldProps {
    onSearch: ((value: string) => void) | null;
}
export type SearchFieldHandle = ComponentHandle<SearchFieldProps, HTMLDivElement>;
export declare function createSearchField(options: Pick<SearchFieldProps, "label"> & Partial<SearchFieldProps>, ownerDocument?: Document): SearchFieldHandle;
