import type { ComponentHandle } from "../contract.js";
export interface BreadcrumbItem {
    readonly label: string;
    readonly href?: string;
}
export interface BreadcrumbProps {
    label: string;
    items: readonly BreadcrumbItem[];
}
export type BreadcrumbHandle = ComponentHandle<BreadcrumbProps, HTMLElement>;
export declare function createBreadcrumb(items: readonly BreadcrumbItem[], options?: Partial<Omit<BreadcrumbProps, "items">>, ownerDocument?: Document): BreadcrumbHandle;
