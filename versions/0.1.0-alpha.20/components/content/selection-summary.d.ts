import type { ComponentHandle } from "../contract.js";
export interface SelectionSummaryProps {
    count: number;
    total: number | null;
    label: string;
    onClear: (() => void) | null;
}
export type SelectionSummaryHandle = ComponentHandle<SelectionSummaryProps, HTMLDivElement>;
export declare function createSelectionSummary(options?: Partial<SelectionSummaryProps>, ownerDocument?: Document): SelectionSummaryHandle;
