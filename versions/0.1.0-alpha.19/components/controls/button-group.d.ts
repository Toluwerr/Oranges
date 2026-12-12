import type { ComponentHandle } from "../contract.js";
export interface ButtonGroupProps {
    label: string;
    orientation: "horizontal" | "vertical";
    connected: boolean;
}
export type ButtonGroupHandle = ComponentHandle<ButtonGroupProps, HTMLDivElement>;
export declare function createButtonGroup(options: Pick<ButtonGroupProps, "label"> & Partial<Omit<ButtonGroupProps, "label">>, ownerDocument?: Document): ButtonGroupHandle;
