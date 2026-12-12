import type { ComponentHandle } from "../contract.js";
export interface MeterProps {
    label: string;
    value: number;
    min: number;
    max: number;
    low: number | null;
    high: number | null;
    optimum: number | null;
}
export type MeterHandle = ComponentHandle<MeterProps, HTMLMeterElement>;
export declare function createMeter(options: Pick<MeterProps, "label"> & Partial<MeterProps>, ownerDocument?: Document): MeterHandle;
