import type { ComponentHandle } from "../contract.js";
export interface DescriptionEntry {
    term: string;
    description: string;
}
export interface DescriptionListProps {
    entries: readonly DescriptionEntry[];
    orientation: "horizontal" | "vertical";
}
export type DescriptionListHandle = ComponentHandle<DescriptionListProps, HTMLDListElement>;
export declare function createDescriptionList(options: Pick<DescriptionListProps, "entries"> & Partial<Omit<DescriptionListProps, "entries">>, ownerDocument?: Document): DescriptionListHandle;
