import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export interface FormFieldProps {
    label: string;
    description: string;
    error: string;
    required: boolean;
}
export type FormFieldHandle = ComponentHandle<FormFieldProps, HTMLDivElement> & {
    readonly control: ElementHandle<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;
};
export declare function createFormField(control: ElementHandle<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>, options: Pick<FormFieldProps, "label"> & Partial<FormFieldProps>): FormFieldHandle;
