import type { ComponentHandle } from "../contract.js";
export interface AgendaItem {
    readonly id: string;
    readonly date: string;
    readonly title: string;
    readonly time?: string;
    readonly description?: string;
    readonly disabled?: boolean;
}
export interface AgendaProps {
    label: string;
    items: readonly AgendaItem[];
    from: string | null;
    to: string | null;
    locale: string | undefined;
    emptyText: string;
    onSelect: ((id: string) => void) | null;
}
export type AgendaHandle = ComponentHandle<AgendaProps, HTMLDivElement>;
export declare function createAgenda(options: Pick<AgendaProps, "items"> & Partial<AgendaProps>, ownerDocument?: Document): AgendaHandle;
