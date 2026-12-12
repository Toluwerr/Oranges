import type { ComponentHandle } from "../contract.js";
export interface ExpandControlProps {
    expanded: boolean;
    expandLabel: string;
    collapseLabel: string;
    controls: string | null;
    disabled: boolean;
    onChange: ((expanded: boolean) => void) | null;
}
export type ExpandControlHandle = ComponentHandle<ExpandControlProps, HTMLDivElement>;
export declare function createExpandControl(options?: Partial<ExpandControlProps>, ownerDocument?: Document): ExpandControlHandle;
