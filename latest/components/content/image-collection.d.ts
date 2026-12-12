import type { ComponentHandle } from "../contract.js";
export interface GalleryImage {
    readonly id: string;
    readonly src: string;
    readonly alt: string;
    readonly thumbnail?: string;
    readonly caption?: string;
}
interface ImageCollectionProps {
    label: string;
    items: readonly GalleryImage[];
    selected: string | null;
    onSelect: ((id: string) => void) | null;
}
export interface ImageViewerProps extends ImageCollectionProps {
    height: number;
    zoom: number;
    onZoomChange: ((zoom: number) => void) | null;
}
export interface ImageViewerHandle extends ComponentHandle<ImageViewerProps, HTMLDivElement> {
    select(id: string): this;
    setItems(items: readonly GalleryImage[]): this;
    next(): this;
    previous(): this;
    resetZoom(): this;
}
export interface GalleryProps extends ImageCollectionProps {
    minColumnWidth: number;
    thumbnailHeight: number;
    showCaptions: boolean;
}
export interface GalleryHandle extends ComponentHandle<GalleryProps, HTMLDivElement> {
    setItems(items: readonly GalleryImage[]): this;
}
export declare function createImageViewer(options: Pick<ImageViewerProps, "items"> & Partial<ImageViewerProps>, ownerDocument?: Document): ImageViewerHandle;
export declare function createGallery(options: Pick<GalleryProps, "items"> & Partial<GalleryProps>, ownerDocument?: Document): GalleryHandle;
export {};
