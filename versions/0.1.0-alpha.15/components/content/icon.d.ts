import type { ComponentHandle } from "../contract.js";
import type { IconName } from "./generated-icons.js";
export { iconNames } from "./generated-icons.js";
export type { IconName } from "./generated-icons.js";
export type IconSize = "small" | "medium" | "large";
export type IconTone = "default" | "secondary" | "accent" | "danger" | "inherit";
export interface IconProps {
    name: IconName;
    size: IconSize;
    tone: IconTone;
    label: string;
}
export declare function createIcon(options: Pick<IconProps, "name"> & Partial<Omit<IconProps, "name">>, ownerDocument?: Document): ComponentHandle<IconProps, HTMLSpanElement>;
