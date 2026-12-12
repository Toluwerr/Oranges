import type { ComponentHandle } from "../contract.js";
import type { FieldSize } from "./field.js";
export interface SelectOption {
    value: string;
    label: string;
    disabled?: boolean;
}
export interface SelectProps {
    label: string;
    value: string | null;
    placeholder: string;
    size: FieldSize;
    name: string;
    disabled: boolean;
    required: boolean;
    invalid: boolean;
    onChange: ((value: string | null, event: Event) => void) | null;
}
export type SelectHandle = ComponentHandle<SelectProps, HTMLSelectElement>;
export declare function createSelect(items: readonly SelectOption[], options: Pick<SelectProps, "label"> & Partial<Omit<SelectProps, "label">>, ownerDocument?: Document): SelectHandle;
