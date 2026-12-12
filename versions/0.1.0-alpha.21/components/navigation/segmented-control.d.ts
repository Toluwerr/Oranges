import type { RadioOption, RadioGroupOptions, RadioGroupProps, RadioGroupHandle } from "../controls/radio-group.js";
export type SegmentOption = RadioOption;
export type SegmentedControlProps = RadioGroupProps;
export type SegmentedControlOptions = RadioGroupOptions;
export type SegmentedControlHandle = RadioGroupHandle;
export declare function createSegmentedControl(items: readonly SegmentOption[], options: SegmentedControlOptions, ownerDocument?: Document): SegmentedControlHandle;
