import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export interface FieldsetProps {
    label: string;
    disabled: boolean;
}
export type FieldsetHandle = ComponentHandle<FieldsetProps, HTMLFieldSetElement> & {
    readonly content: ElementHandle<HTMLDivElement>;
};
export declare function createFieldset(options: Pick<FieldsetProps, "label"> & Partial<FieldsetProps>, ownerDocument?: Document): FieldsetHandle;
