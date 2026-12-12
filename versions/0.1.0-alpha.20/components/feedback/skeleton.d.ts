import type { ComponentHandle } from "../contract.js";
export type SkeletonShape = "text" | "rectangle" | "circle";
export interface SkeletonProps {
    shape: SkeletonShape;
    animated: boolean;
}
export type SkeletonHandle = ComponentHandle<SkeletonProps, HTMLDivElement>;
export declare function createSkeleton(options?: Partial<SkeletonProps>, ownerDocument?: Document): SkeletonHandle;
