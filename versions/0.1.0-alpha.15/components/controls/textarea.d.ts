import type { ComponentHandle } from "../contract.js";
import type { FieldProps } from "./field.js";
export type TextareaResize = "none" | "vertical" | "horizontal" | "both";
export interface TextareaProps extends FieldProps {
    rows: number;
    resize: TextareaResize;
}
export type TextareaOptions = Pick<TextareaProps, "label"> & Partial<Omit<TextareaProps, "label">>;
export type TextareaHandle = ComponentHandle<TextareaProps, HTMLTextAreaElement>;
export declare function createTextarea(options: TextareaOptions, ownerDocument?: Document): TextareaHandle;
