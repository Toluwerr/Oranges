import type { ComponentHandle } from "../contract.js";
import type { FieldProps } from "./field.js";
export type DateTimeKind = "date" | "time" | "datetime-local" | "month" | "week";
export interface DateTimeFieldProps extends FieldProps {
    min: string;
    max: string;
    step: number | "any" | null;
}
export interface DateTimeFieldOptions extends Partial<DateTimeFieldProps> {
    label: string;
    kind?: DateTimeKind;
}
export type DateTimeFieldHandle = ComponentHandle<DateTimeFieldProps, HTMLInputElement>;
export declare function createDateTimeField(options: DateTimeFieldOptions, ownerDocument?: Document): DateTimeFieldHandle;
