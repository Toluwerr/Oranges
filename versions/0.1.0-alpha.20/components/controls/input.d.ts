import type { ComponentHandle } from "../contract.js";
import type { FieldProps } from "./field.js";
export type { FieldSize } from "./field.js";
export type InputType = "text" | "search" | "email" | "password" | "tel" | "url" | "number";
export type InputProps = FieldProps;
export interface InputOptions extends Partial<Omit<InputProps, "label">> {
    label: string;
    type?: InputType;
}
export type InputHandle = ComponentHandle<InputProps, HTMLInputElement>;
export declare function createInput(options: InputOptions, ownerDocument?: Document): InputHandle;
