import type { ComponentHandle } from "../contract.js";
import type { IconName } from "../content/icon.js";
export interface EmptyStateProps {
    title: string;
    description: string;
    icon: IconName | null;
    tone: "neutral" | "error";
    actionLabel: string | null;
    onAction: (() => void) | null;
}
export type EmptyStateHandle = ComponentHandle<EmptyStateProps, HTMLDivElement>;
export declare function createEmptyState(options: Pick<EmptyStateProps, "title"> & Partial<EmptyStateProps>, ownerDocument?: Document): EmptyStateHandle;
