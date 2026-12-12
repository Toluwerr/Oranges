import type { RootHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
import type { FieldSize } from "./field.js";
import type { SelectOption } from "./select.js";
export interface ComboboxProps {
    label: string;
    value: string | null;
    placeholder: string;
    size: FieldSize;
    disabled: boolean;
    invalid: boolean;
    onChange: ((value: string | null, event: Event) => void) | null;
}
export type ComboboxHandle = ComponentHandle<ComboboxProps, HTMLInputElement>;
export declare function createCombobox(root: RootHandle, items: readonly SelectOption[], options: Pick<ComboboxProps, "label"> & Partial<Omit<ComboboxProps, "label">>): ComboboxHandle;
