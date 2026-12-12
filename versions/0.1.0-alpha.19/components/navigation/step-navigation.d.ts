import type { ComponentHandle } from "../contract.js";
export interface NavigationStep {
    id: string;
    label: string;
    disabled?: boolean;
}
export interface StepNavigationProps {
    label: string;
    current: string;
    completed: readonly string[];
    disabled: boolean;
    onChange: ((id: string) => void) | null;
}
export type StepNavigationHandle = ComponentHandle<StepNavigationProps, HTMLElement>;
export declare function createStepNavigation(steps: readonly NavigationStep[], options: Pick<StepNavigationProps, "label" | "current"> & Partial<StepNavigationProps>, ownerDocument?: Document): StepNavigationHandle;
