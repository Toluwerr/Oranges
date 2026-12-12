import type { ComponentHandle } from "../contract.js";
export interface StopwatchProps {
    label: string;
    disabled: boolean;
    onRunningChange: ((running: boolean) => void) | null;
}
export type StopwatchHandle = ComponentHandle<StopwatchProps, HTMLDivElement> & {
    readonly running: boolean;
    readonly elapsed: number;
    start(): void;
    pause(): void;
    reset(): void;
};
export declare function createStopwatch(options?: Partial<StopwatchProps>, ownerDocument?: Document): StopwatchHandle;
