import type { ComponentHandle } from "../contract.js";
import type { IconName } from "../content/icon.js";
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "small" | "medium" | "large";
export type ButtonType = "button" | "submit" | "reset";
export interface ButtonProps {
    label: string;
    variant: ButtonVariant;
    size: ButtonSize;
    icon: IconName | null;
    disabled: boolean;
    type: ButtonType;
    onClick: ((event: MouseEvent) => void) | null;
}
export type ButtonHandle = ComponentHandle<ButtonProps, HTMLButtonElement>;
export declare function createButton(options: Pick<ButtonProps, "label"> & Partial<Omit<ButtonProps, "label">>, ownerDocument?: Document): ButtonHandle;
export declare function createButtonControl<P extends ButtonProps>(initial: P, iconOnly: boolean, ownerDocument?: Document): ComponentHandle<P, HTMLButtonElement>;
