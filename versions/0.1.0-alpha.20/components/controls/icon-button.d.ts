import type { ButtonProps } from "./button.js";
import type { IconName } from "../content/icon.js";
import type { ComponentHandle } from "../contract.js";
export interface IconButtonProps extends Omit<ButtonProps, "icon"> {
    icon: IconName;
}
export type IconButtonHandle = ComponentHandle<IconButtonProps, HTMLButtonElement>;
export declare function createIconButton(options: Pick<IconButtonProps, "label" | "icon"> & Partial<Omit<IconButtonProps, "label" | "icon">>, ownerDocument?: Document): IconButtonHandle;
