import type { ComponentHandle } from "../contract.js";
import type { FieldProps } from "./field.js";
export interface PasswordFieldProps extends FieldProps {
    revealed: boolean;
    autocomplete: "current-password" | "new-password" | "off";
    onRevealChange: ((revealed: boolean) => void) | null;
}
export type PasswordFieldHandle = ComponentHandle<PasswordFieldProps, HTMLDivElement>;
export declare function createPasswordField(options: Pick<PasswordFieldProps, "label"> & Partial<PasswordFieldProps>, ownerDocument?: Document): PasswordFieldHandle;
