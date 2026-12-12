import type { ComponentHandle } from "../contract.js";
export type AvatarSize = "small" | "medium" | "large";
export interface AvatarProps {
    name: string;
    src: string | null;
    initials: string | null;
    size: AvatarSize;
}
export type AvatarHandle = ComponentHandle<AvatarProps, HTMLSpanElement>;
export declare function createAvatar(options: Pick<AvatarProps, "name"> & Partial<AvatarProps>, ownerDocument?: Document): AvatarHandle;
