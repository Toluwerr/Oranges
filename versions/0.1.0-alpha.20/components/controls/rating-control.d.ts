import type { ComponentHandle } from "../contract.js";
export interface RatingControlProps {
    label: string;
    value: number;
    max: number;
    step: 0.5 | 1;
    disabled: boolean;
    onChange: ((value: number) => void) | null;
}
export type RatingControlHandle = ComponentHandle<RatingControlProps, HTMLDivElement>;
export declare function createRatingControl(options: Pick<RatingControlProps, "label"> & Partial<RatingControlProps>, ownerDocument?: Document): RatingControlHandle;
