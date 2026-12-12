import type { ComponentHandle } from "../contract.js";
export interface CountdownProps {
    label: string;
    duration: number;
    disabled: boolean;
    onFinish: (() => void) | null;
}
export type CountdownHandle = ComponentHandle<CountdownProps, HTMLDivElement> & {
    readonly running: boolean;
    readonly remaining: number;
    start(): void;
    pause(): void;
    reset(): void;
};
export declare function createCountdown(options?: Partial<CountdownProps>, ownerDocument?: Document): CountdownHandle;
