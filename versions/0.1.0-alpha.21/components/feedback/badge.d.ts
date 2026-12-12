import type { ComponentHandle } from "../contract.js";
export type BadgeTone = "neutral" | "accent" | "danger";
export interface BadgeProps {
    text: string;
    tone: BadgeTone;
}
export type BadgeHandle = ComponentHandle<BadgeProps, HTMLSpanElement>;
export declare function createBadge(options: Pick<BadgeProps, "text"> & Partial<Omit<BadgeProps, "text">>, ownerDocument?: Document): BadgeHandle;
