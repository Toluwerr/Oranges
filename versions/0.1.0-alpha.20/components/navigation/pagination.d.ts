import type { ComponentHandle } from "../contract.js";
export interface PaginationProps {
    label: string;
    page: number;
    pageCount: number;
    disabled: boolean;
    onChange: ((page: number) => void) | null;
}
export type PaginationHandle = ComponentHandle<PaginationProps, HTMLElement>;
export declare function createPagination(options: Pick<PaginationProps, "pageCount"> & Partial<Omit<PaginationProps, "pageCount">>, ownerDocument?: Document): PaginationHandle;
