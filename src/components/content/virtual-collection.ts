import { createElement } from "../../core/index.js";
import type { ElementHandle } from "../../core/index.js";
import { getFocusedElement } from "../../interaction/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";
import { createScrollArea } from "../structures/scroll-area.js";
import { createVariableRows, visibleRows } from "./virtual-range.js";
import type { VariableRows, VirtualRange } from "./virtual-range.js";

export interface VirtualListProps<T> {
  label: string;
  items: readonly T[];
  itemHeight: number;
  getItemHeight?: ((item: T, index: number) => number) | null;
  gap: number;
  overscan: number;
  renderItem: (item: T, index: number, document: Document) => ElementHandle;
}
export interface VirtualGridProps<T> extends VirtualListProps<T> {
  columns: number;
}
export interface VirtualCollectionHandle<T, P extends VirtualListProps<T>> extends ComponentHandle<P, HTMLDivElement> {
  getVisibleRange(): VirtualRange;
  scrollToIndex(index: number): this;
  refresh(): this;
}
export type VirtualListHandle<T> = VirtualCollectionHandle<T, VirtualListProps<T>>;
export type VirtualGridHandle<T> = VirtualCollectionHandle<T, VirtualGridProps<T>>;
export type VirtualListOptions<T> = Pick<VirtualListProps<T>, "items" | "itemHeight" | "renderItem"> & Partial<VirtualListProps<T>>;
export type VirtualGridOptions<T> = VirtualListOptions<T> & Pick<VirtualGridProps<T>, "columns">;

function createVirtualCollection<T, P extends VirtualListProps<T>>(
  initial: P,
  getColumns: (props: Readonly<P>) => number,
  ownerDocument?: Document
): VirtualCollectionHandle<T, P> {
  function validate(props: Readonly<P>): void {
    const columns = getColumns(props);
    if (!props.label.trim() || typeof props.renderItem !== "function" ||
      !Number.isFinite(props.itemHeight) || props.itemHeight <= 0 ||
      (props.getItemHeight != null && typeof props.getItemHeight !== "function") ||
      !Number.isFinite(props.gap) || props.gap < 0 ||
      !Number.isSafeInteger(props.overscan) || props.overscan < 0 || props.overscan > 100 ||
      !Number.isSafeInteger(columns) || columns < 1 || columns > 100 ||
      (!props.getItemHeight && Math.max(0, Math.ceil(props.items.length / columns) * (props.itemHeight + props.gap) - props.gap) > 16000000)) {
      throw new RangeError("Invalid virtual collection dimensions");
    }
  }
  function buildGeometry(props: Readonly<P>): VariableRows | null {
    return props.getItemHeight ? createVariableRows(props.items, getColumns(props), props.gap, props.getItemHeight) : null;
  }

  validate(initial);
  let geometry = buildGeometry(initial);
  const root = createElement("div", { styles: { height: "320px", "min-height": "0", "min-width": "0", "box-sizing": "border-box" } }, ownerDocument);
  const doc = root.element.ownerDocument;
  const view = doc.defaultView;
  if (!view || typeof view.ResizeObserver !== "function") throw new Error("Virtual collections require ResizeObserver");
  const viewport = createScrollArea({ label: initial.label, gutter: "stable" }, doc).setLayout({ height: "100%", width: "100%" });
  const canvas = createElement("div", { attributes: { role: "list", "aria-label": initial.label }, styles: { position: "relative", "min-width": "0", "box-sizing": "border-box" } }, doc);
  viewport.append(canvas);
  root.append(viewport);

  const rows = new Map<number, ElementHandle<HTMLDivElement>>();
  let range: VirtualRange = { start: 0, end: 0 };
  let frame = 0;
  function removeRow(index: number): void {
    const row = rows.get(index);
    if (!row) return;
    const focus = getFocusedElement(doc);
    if (focus && row.element.contains(focus)) viewport.element.focus({ preventScroll: true });
    row.dispose();
    rows.delete(index);
  }

  function render(props: Readonly<P>, rebuild = false): void {
    const columns = getColumns(props);
    const stride = props.itemHeight + props.gap;
    const count = Math.ceil(props.items.length / columns);
    const total = geometry?.total ?? Math.max(0, count * stride - props.gap);
    canvas.update({ attributes: { "aria-label": props.label }, styles: { height: total + "px" } });
    const viewportHeight = viewport.element.clientHeight || 320;
    const visible = geometry
      ? geometry.visible(viewportHeight, viewport.element.scrollTop, props.overscan)
      : visibleRows(count, props.itemHeight, props.gap, viewportHeight, viewport.element.scrollTop, props.overscan);
    if (rebuild) for (const index of [...rows.keys()]) removeRow(index);
    for (const index of [...rows.keys()]) if (index < visible.start || index >= visible.end) removeRow(index);
    for (let index = visible.start; index < visible.end; index++) {
      if (rows.has(index)) continue;
      const row = createElement("div", {
        attributes: { role: "presentation" },
        styles: { display: "grid", position: "absolute", top: (geometry?.top(index) ?? index * stride) + "px", left: "0", right: "0",
          height: (geometry?.height(index) ?? props.itemHeight) + "px", "grid-template-columns": "repeat(" + columns + ", minmax(0, 1fr))",
          gap: props.gap + "px", "box-sizing": "border-box" }
      }, doc);
      try {
        for (let column = 0; column < columns; column++) {
          const itemIndex = index * columns + column;
          if (itemIndex >= props.items.length) break;
          const cell = createElement("div", {
            attributes: { role: "listitem", "aria-posinset": itemIndex + 1, "aria-setsize": props.items.length, "data-virtual-index": itemIndex },
            styles: { "min-width": "0", "min-height": "0", overflow: "hidden", "box-sizing": "border-box",
              height: geometry ? geometry.itemHeight(itemIndex) + "px" : null }
          }, doc);
          row.append(cell);
          cell.append(props.renderItem(props.items[itemIndex]!, itemIndex, doc));
        }
        canvas.append(row);
        const later = [...rows].filter(([key]) => key > index).sort((a,b) => a[0]-b[0])[0]?.[1];
        if (later) canvas.element.insertBefore(row.element, later.element);
        rows.set(index, row);
      } catch (error) {
        row.dispose();
        throw error;
      }
    }
    range = { start: visible.start * columns, end: Math.min(props.items.length, visible.end * columns) };
  }

  const component = createComponent<P, HTMLDivElement>(root, initial, (_, props, previous) => {
    validate(props);
    const geometryChanged = previous !== undefined && (props.items !== previous.items ||
      props.getItemHeight !== previous.getItemHeight || props.itemHeight !== previous.itemHeight ||
      props.gap !== previous.gap || getColumns(props) !== getColumns(previous));
    const nextGeometry = geometryChanged ? buildGeometry(props) : geometry;
    viewport.setProps({ label: props.label });
    geometry = nextGeometry;
    render(props, !previous || geometryChanged || props.renderItem !== previous.renderItem);
  });
  function schedule(): void {
    if (root.disposed || frame) return;
    frame = view!.requestAnimationFrame(() => {
      frame = 0;
      if (!root.disposed) render(component.props);
    });
  }
  viewport.on("scroll", schedule);
  const observer = new view.ResizeObserver(schedule);
  observer.observe(viewport.element);
  root.addCleanup(() => { observer.disconnect(); if (frame) view.cancelAnimationFrame(frame); rows.clear(); geometry = null; });
  const result = component as VirtualCollectionHandle<T, P>;
  Object.defineProperties(result, {
    getVisibleRange: { value() { if (root.disposed) throw new Error("Collection disposed"); return { ...range }; } },
    refresh: { value() {
      if (root.disposed) throw new Error("Collection disposed");
      geometry = buildGeometry(component.props);
      render(component.props, true);
      return result;
    } },
    scrollToIndex: { value(index: number) {
      if (root.disposed) throw new Error("Collection disposed");
      const props = component.props;
      if (!Number.isSafeInteger(index) || index < 0 || index >= props.items.length) throw new RangeError("Invalid item index");
      const row = Math.floor(index / getColumns(props));
      viewport.scrollTo({ top: geometry?.top(row) ?? row * (props.itemHeight + props.gap) });
      render(props);
      return result;
    } }
  });
  return result;
}

function defaults<T>(options: VirtualListOptions<T>): VirtualListProps<T> {
  return { label: options.label ?? "Items", items: options.items, itemHeight: options.itemHeight,
    gap: options.gap ?? 0, overscan: options.overscan ?? 3, renderItem: options.renderItem,
    getItemHeight: options.getItemHeight ?? null };
}

export function createVirtualList<T>(options: VirtualListOptions<T>, ownerDocument?: Document): VirtualListHandle<T> {
  return createVirtualCollection<T, VirtualListProps<T>>(defaults(options), () => 1, ownerDocument);
}
export function createVirtualGrid<T>(options: VirtualGridOptions<T>, ownerDocument?: Document): VirtualGridHandle<T> {
  return createVirtualCollection<T, VirtualGridProps<T>>({ ...defaults(options), columns: options.columns }, props => props.columns, ownerDocument);
}
