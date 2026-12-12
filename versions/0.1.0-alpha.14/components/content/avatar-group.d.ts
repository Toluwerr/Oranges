import type { ComponentHandle } from "../contract.js";
import type { AvatarProps, AvatarSize } from "./avatar.js";
export interface AvatarGroupProps {
    label: string;
    items: readonly (Pick<AvatarProps, "name"> & Partial<Omit<AvatarProps, "name" | "size">>)[];
    maxVisible: number;
    size: AvatarSize;
}
export type AvatarGroupHandle = ComponentHandle<AvatarGroupProps, HTMLDivElement>;
export declare function createAvatarGroup(options: Pick<AvatarGroupProps, "items"> & Partial<AvatarGroupProps>, ownerDocument?: Document): AvatarGroupHandle;
