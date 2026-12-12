import type { ComponentHandle } from "../contract.js";
export interface TimelineItem {
    readonly id: string;
    readonly title: string;
    readonly time?: string;
    readonly description?: string;
}
export interface TimelineProps {
    label: string;
    items: readonly TimelineItem[];
    emptyText: string;
}
export type TimelineHandle = ComponentHandle<TimelineProps, HTMLDivElement>;
export declare function createTimeline(options: Pick<TimelineProps, "items"> & Partial<TimelineProps>, ownerDocument?: Document): TimelineHandle;
