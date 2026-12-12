import type { ComponentHandle } from "../contract.js";
export interface NumberStepperProps {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    disabled: boolean;
    name: string;
    onChange: ((value: number) => void) | null;
}
export type NumberStepperHandle = ComponentHandle<NumberStepperProps, HTMLDivElement>;
export declare function createNumberStepper(options: Pick<NumberStepperProps, "label"> & Partial<Omit<NumberStepperProps, "label">>, ownerDocument?: Document): NumberStepperHandle;
