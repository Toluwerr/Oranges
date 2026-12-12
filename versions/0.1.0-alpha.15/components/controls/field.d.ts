import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export type FieldSize = "small" | "medium" | "large";
export interface FieldProps {
    label: string;
    value: string;
    placeholder: string;
    size: FieldSize;
    name: string;
    disabled: boolean;
    readOnly: boolean;
    required: boolean;
    invalid: boolean;
    onInput: ((value: string, event: Event) => void) | null;
    onChange: ((value: string, event: Event) => void) | null;
}
export declare function fieldDefaults(options: Pick<FieldProps, "label"> & Partial<FieldProps>): FieldProps;
export declare function createField<P extends FieldProps, E extends HTMLInputElement | HTMLTextAreaElement>(field: ElementHandle<E>, initial: P, validateValue: (value: string) => void, renderExtra?: (handle: ElementHandle<E>, props: Readonly<P>) => void): ComponentHandle<P, E>;
