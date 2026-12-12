import { createElement, registerElementStyle } from "../../core/index.js";
import type { ElementHandle } from "../../core/index.js";
import { getFocusedElement } from "../../interaction/index.js";
import { defaultTokens } from "../../theme/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";
import { createIconButton } from "../controls/icon-button.js";
import { createButton } from "../controls/button.js";
import { createScrollArea } from "../structures/scroll-area.js";
import { createImage } from "./image.js";
import { createText } from "./text.js";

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

const { color, radius, space, state } = defaultTokens;
const style = `
[data-ui-image-viewer] { display: flex; flex-direction: column; gap: ${space.sm}; min-width: 0; }
[data-ui-image-stage] { background: ${color.surfaceInset}; border-radius: ${radius.md}; }
[data-ui-image-actions] { display: flex; flex-wrap: wrap; align-items: center; gap: ${space.xs}; }
[data-ui-image-gallery] { display: grid; gap: ${space.sm}; min-width: 0; }
[data-ui-gallery-tile] {
  appearance: none; display: flex; flex-direction: column; gap: ${space.xs};
  box-sizing: border-box; min-width: 0; padding: ${space.xs}; border: 1px solid transparent;
  border-radius: ${radius.md}; background: transparent; color: ${color.text}; text-align: start;
  font: inherit; cursor: pointer;
}
[data-ui-gallery-tile][aria-pressed="true"] { background: ${state.selectedSurface}; border-color: ${color.accent}; }
@media (hover: hover) { [data-ui-gallery-tile][aria-pressed="false"]:hover { background: ${state.hoverSurface}; } }
[data-ui-gallery-tile]:focus-visible { outline: ${state.focusWidth} solid ${state.focusRing}; outline-offset: ${state.focusOffset}; }
[data-ui-gallery-tile] img { width: 100%; min-width: 0; }
`;

function validateItems(items: readonly GalleryImage[]): void {
  const ids = new Set<string>();
  for (const item of items) {
    if (!item.id.trim() || ids.has(item.id) || !item.src.trim() || typeof item.alt !== "string" ||
      (item.thumbnail !== undefined && !item.thumbnail.trim()) ||
      (item.caption !== undefined && typeof item.caption !== "string")) throw new TypeError("Invalid image collection item");
    ids.add(item.id);
  }
}
function validate(props: Readonly<ImageCollectionProps>): void {
  validateItems(props.items);
  if (!props.label.trim() || (props.selected !== null && !props.items.some(item => item.id === props.selected))) {
    throw new RangeError("Invalid image collection selection or label");
  }
}
function nextSelection(items: readonly GalleryImage[], selected: string | null): string | null {
  return items.some(item => item.id === selected) ? selected : items[0]?.id ?? null;
}
function finiteSize(value: number): boolean { return Number.isFinite(value) && value > 0 && value <= 4096; }

export function createImageViewer(
  options: Pick<ImageViewerProps, "items"> & Partial<ImageViewerProps>,
  ownerDocument?: Document
): ImageViewerHandle {
  const initial: ImageViewerProps = {
    label: options.label ?? "Image viewer", items: options.items,
    selected: options.selected === undefined ? options.items[0]?.id ?? null : options.selected,
    height: options.height ?? 240, zoom: options.zoom ?? 1,
    onSelect: options.onSelect ?? null, onZoomChange: options.onZoomChange ?? null
  };
  function check(props: Readonly<ImageViewerProps>): void {
    validate(props);
    if (!finiteSize(props.height) || !Number.isFinite(props.zoom) || props.zoom < 1 || props.zoom > 4) throw new RangeError("Invalid image viewer dimensions");
  }
  check(initial);
  const root = createElement("div", { attributes: { role: "group", "data-ui-image-viewer": true } }, ownerDocument);
  const doc = root.element.ownerDocument;
  const stage = createScrollArea({ label: initial.label + " image", horizontal: true, vertical: true }, doc);
  stage.update({ attributes: { "data-ui-image-stage": true } });
  const picture = createImage({ src: "", alt: "", fit: "contain", loading: "eager" }, doc);
  picture.update({ styles: { "max-width": "none", "border-radius": "0" } });
  const status = createText({ text: "", tone: "secondary" }, doc);
  status.update({ attributes: { role: "status" }, styles: { padding: space.md } });
  stage.append(picture).append(status);
  const caption = createText({ text: "", variant: "caption", tone: "secondary" }, doc);
  const position = createText({ text: "", variant: "caption" }, doc);
  position.update({ attributes: { "aria-live": "polite" } });
  const row = createElement("div", { attributes: { "data-ui-image-actions": true } }, doc);
  const previous = createIconButton({ label: "Previous image", icon: "chevron-left", onClick: () => move(-1, true) }, doc);
  const next = createIconButton({ label: "Next image", icon: "chevron-right", onClick: () => move(1, true) }, doc);
  const zoomOut = createIconButton({ label: "Zoom out", icon: "zoom-out", onClick: () => changeZoom(component.props.zoom - 0.5) }, doc);
  const reset = createButton({ label: "100%", variant: "ghost", size: "small", onClick: () => changeZoom(1) }, doc);
  const zoomIn = createIconButton({ label: "Zoom in", icon: "zoom-in", onClick: () => changeZoom(component.props.zoom + 0.5) }, doc);
  row.append(previous).append(position).append(next).append(zoomOut).append(reset).append(zoomIn);
  root.append(stage).append(caption).append(row);

  function showStatus(message: string): void {
    status.setProps({ text: message });
    status.setLayout({ display: message ? null : "none" });
  }
  picture.setProps({
    onLoad: () => { if (!root.disposed && component.props.selected !== null) showStatus(""); },
    onError: () => { if (!root.disposed && component.props.selected !== null) showStatus("Unable to load image"); }
  });

  const component = createComponent<ImageViewerProps, HTMLDivElement>(root, initial, (_, props, before) => {
    check(props);
    const item = props.items.find(entry => entry.id === props.selected);
    const index = item ? props.items.indexOf(item) : -1;
    root.update({ attributes: { "aria-label": props.label } });
    stage.setProps({ label: props.label + " image" });
    stage.setLayout({ height: props.height, width: "100%" });
    picture.setLayout({ width: props.zoom * 100 + "%", height: props.height * props.zoom, display: item ? null : "none" });
    const sourceChanged = picture.props.src !== (item?.src ?? "");
    picture.setProps({ src: item?.src ?? "", alt: item?.alt ?? "" });
    if (!before || sourceChanged || before.selected !== props.selected) {
      showStatus(item ? "" : "No image selected");
      stage.scrollTo({ top: 0, left: 0 });
    } else if (props.zoom === 1 && before.zoom !== 1) {
      stage.scrollTo({ top: 0, left: 0 });
    }
    caption.setProps({ text: item?.caption ?? "" });
    caption.setLayout({ display: item?.caption ? null : "none" });
    position.setProps({ text: (index + 1) + " / " + props.items.length });
    previous.setProps({ disabled: index <= 0 });
    next.setProps({ disabled: props.items.length === 0 || index >= props.items.length - 1 });
    zoomOut.setProps({ disabled: !item || props.zoom <= 1 });
    zoomIn.setProps({ disabled: !item || props.zoom >= 4 });
    reset.setProps({ label: Math.round(props.zoom * 100) + "%", disabled: !item || props.zoom === 1 });
    reset.update({ attributes: { "aria-label": "Reset zoom, " + Math.round(props.zoom * 100) + " percent" } });
  });

  function select(id: string, user: boolean): void {
    if (!component.props.items.some(item => item.id === id)) throw new RangeError("Unknown image");
    if (component.props.selected === id) return;
    component.setProps({ selected: id, zoom: 1 });
    if (user) component.props.onSelect?.(id);
  }
  function move(delta: number, user: boolean): void {
    const index = component.props.items.findIndex(item => item.id === component.props.selected);
    const item = component.props.items[index + delta];
    if (item) select(item.id, user);
  }
  function changeZoom(value: number): void {
    if (component.props.selected === null) return;
    const zoom = Math.max(1, Math.min(4, value));
    if (zoom === component.props.zoom) return;
    component.setProps({ zoom });
    component.props.onZoomChange?.(zoom);
  }
  row.on("keydown", event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
    const rtl = doc.defaultView?.getComputedStyle(root.element).direction === "rtl";
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move((event.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1), true);
    }
  });
  registerElementStyle(root, style);
  const result = component as ImageViewerHandle;
  function active(): void { if (root.disposed) throw new Error("Image viewer disposed"); }
  Object.defineProperties(result, {
    select: { value(id: string) { active(); select(id, false); return result; } },
    setItems: { value(items: readonly GalleryImage[]) {
      active();
      const selected = nextSelection(items, component.props.selected);
      component.setProps({ items, selected, zoom: selected === component.props.selected ? component.props.zoom : 1 });
      return result;
    } },
    next: { value() { active(); move(1, false); return result; } },
    previous: { value() { active(); move(-1, false); return result; } },
    resetZoom: { value() { active(); component.setProps({ zoom: 1 }); return result; } }
  });
  return result;
}

interface Tile {
  readonly button: ElementHandle<HTMLButtonElement>;
  readonly image: ReturnType<typeof createImage>;
  readonly caption: ReturnType<typeof createText>;
}

export function createGallery(
  options: Pick<GalleryProps, "items"> & Partial<GalleryProps>,
  ownerDocument?: Document
): GalleryHandle {
  const initial: GalleryProps = {
    label: options.label ?? "Gallery", items: options.items, selected: options.selected ?? null,
    minColumnWidth: options.minColumnWidth ?? 120, thumbnailHeight: options.thumbnailHeight ?? 100,
    showCaptions: options.showCaptions ?? true, onSelect: options.onSelect ?? null
  };
  function check(props: Readonly<GalleryProps>): void {
    validate(props);
    if (!finiteSize(props.minColumnWidth) || !finiteSize(props.thumbnailHeight)) throw new RangeError("Invalid gallery dimensions");
  }
  check(initial);
  const root = createElement("div", { attributes: { role: "group", "data-ui-image-gallery": true } }, ownerDocument);
  const doc = root.element.ownerDocument;
  const tiles = new Map<string, Tile>();
  const empty = createText({ text: "No images", tone: "secondary", variant: "caption" }, doc);
  empty.setLayout({ gridColumn: "1 / -1" });
  root.append(empty);
  const component = createComponent<GalleryProps, HTMLDivElement>(root, initial, (_, props) => {
    check(props);
    root.update({ attributes: { "aria-label": props.label }, styles: {
      "grid-template-columns": "repeat(auto-fit, minmax(min(100%, " + props.minColumnWidth + "px), 1fr))"
    } });
    empty.setLayout({ display: props.items.length ? "none" : null });
    const ids = new Set(props.items.map(item => item.id));
    const focused = getFocusedElement(doc);
    const focusedId = [...tiles].find(([, tile]) => tile.button.element === focused)?.[0];
    for (const [id, tile] of tiles) if (!ids.has(id)) { tile.button.dispose(); tiles.delete(id); }
    for (const [index, item] of props.items.entries()) {
      let tile = tiles.get(item.id);
      if (!tile) {
        const button = createElement("button", { attributes: { type: "button", "data-ui-gallery-tile": true } }, doc);
        const image = createImage({ src: item.thumbnail ?? item.src, alt: "", fit: "cover" }, doc);
        const caption = createText({ variant: "caption" }, doc);
        button.append(image).append(caption);
        button.on("click", () => {
          if (component.props.selected !== item.id) component.setProps({ selected: item.id });
          component.props.onSelect?.(item.id);
        });
        root.append(button);
        tile = { button, image, caption };
        tiles.set(item.id, tile);
      }
      tile.button.update({ attributes: { "aria-label": item.alt || item.caption || "Image " + (index + 1), "aria-pressed": String(item.id === props.selected) } });
      tile.image.setProps({ src: item.thumbnail ?? item.src });
      tile.image.setLayout({ height: props.thumbnailHeight, width: "100%" });
      tile.caption.setProps({ text: item.caption ?? "" });
      tile.caption.setLayout({ display: props.showCaptions && item.caption ? null : "none" });
      const current = root.element.children[index + 1];
      if (current !== tile.button.element) root.element.insertBefore(tile.button.element, current ?? null);
    }
    if (focusedId && getFocusedElement(doc) !== tiles.get(focusedId)?.button.element) {
      (tiles.get(focusedId) ?? tiles.get(props.items[0]?.id ?? ""))?.button.element.focus({ preventScroll: true });
    }
  });
  registerElementStyle(root, style);
  root.addCleanup(() => tiles.clear());
  const result = component as GalleryHandle;
  Object.defineProperty(result, "setItems", { value(items: readonly GalleryImage[]) {
    if (root.disposed) throw new Error("Gallery disposed");
    component.setProps({ items, selected: items.some(item => item.id === component.props.selected) ? component.props.selected : null });
    return result;
  } });
  return result;
}
