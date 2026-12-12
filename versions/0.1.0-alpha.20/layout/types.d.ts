import type { LayoutProperties, ResponsiveLayout } from "../core/index.js";
export type LayoutLength = number | string;
export type LayoutAlignment = "start" | "center" | "end" | "stretch";
export type LayoutDistribution = "start" | "center" | "end" | "space-between" | "space-around" | "space-evenly";
export interface LayoutSize {
    width?: LayoutLength | null;
    height?: LayoutLength | null;
    minWidth?: LayoutLength | null;
    minHeight?: LayoutLength | null;
    maxWidth?: LayoutLength | null;
    maxHeight?: LayoutLength | null;
    grow?: number | null;
    shrink?: number | null;
    basis?: LayoutLength | null;
}
export interface ContainerOptions extends LayoutSize {
    layout?: LayoutProperties;
    responsive?: ResponsiveLayout;
    gap?: LayoutLength;
    padding?: LayoutLength;
    align?: LayoutAlignment;
}
export interface StackOptions extends ContainerOptions {
    direction?: "horizontal" | "vertical";
    justify?: LayoutDistribution;
    wrap?: boolean;
}
export type GridOptions = ContainerOptions & {
    justify?: LayoutAlignment;
} & ({
    columns?: number;
    minColumnWidth?: never;
} | {
    columns?: never;
    minColumnWidth: LayoutLength;
});
