import { createElement, registerElementStyle } from "../../core/index.js";
import type { ElementHandle } from "../../core/index.js";
import { bindPointerDrag } from "../../interaction/index.js";
import { defaultTokens } from "../../theme/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";

export type ResizeAxes = "horizontal" | "vertical" | "both";
export interface ResizeDimensions { readonly width: number; readonly height: number; }
export interface ResizableProps extends ResizeDimensions {
  label: string;
  axes: ResizeAxes;
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  step: number;
  disabled: boolean;
  onChange: ((size: ResizeDimensions) => void) | null;
}
export interface ResizableHandle extends ComponentHandle<ResizableProps, HTMLDivElement> {
  readonly content: ElementHandle<HTMLDivElement>;
  resize(size: Partial<ResizeDimensions>): this;
}
const { color, radius, space, state } = defaultTokens;
const style = `
[data-ui-resizable] { display: grid; box-sizing: border-box; min-width: 0; min-height: 0; }
[data-ui-resize-content] { grid-column: 1; grid-row: 1; min-width: 0; min-height: 0; overflow: auto; }
[data-ui-resize-handle] { display: grid; place-items: center; min-width: 0; min-height: 0; touch-action: none; user-select: none; }
[data-ui-resize-handle][hidden] { display: none; }
[data-ui-resize-handle="width"] { grid-column: 2; grid-row: 1; cursor: col-resize; }
[data-ui-resize-handle="height"] { grid-column: 1; grid-row: 2; cursor: row-resize; }
[data-ui-resize-handle][aria-disabled="true"] { cursor: default; }
[data-ui-resize-handle]:focus-visible { outline: ${state.focusWidth} solid ${state.focusRing}; outline-offset: -2px; }
[data-ui-resize-grip] { background: ${color.borderStrong}; border-radius: ${radius.full}; pointer-events: none; max-width: 100%; max-height: 100%; }
[data-ui-resize-handle="width"] > span { width: 2px; height: 24px; }
[data-ui-resize-handle="height"] > span { width: 24px; height: 2px; }
`;

function validate(props: Readonly<ResizableProps>): void {
  if (!props.label.trim() || !["horizontal", "vertical", "both"].includes(props.axes) ||
    ![props.width, props.height, props.minWidth, props.maxWidth, props.minHeight, props.maxHeight, props.step].every(Number.isFinite) ||
    props.minWidth < 0 || props.minHeight < 0 || props.maxWidth < props.minWidth || props.maxHeight < props.minHeight ||
    props.width < props.minWidth || props.width > props.maxWidth || props.height < props.minHeight || props.height > props.maxHeight || props.step <= 0) {
    throw new RangeError("Invalid resizable dimensions or options");
  }
}

export function createResizable(options: Partial<ResizableProps> = {}, ownerDocument?: Document): ResizableHandle {
  const initial: ResizableProps = {
    label: options.label ?? "Resizable content", axes: options.axes ?? "both",
    width: options.width ?? 320, height: options.height ?? 240,
    minWidth: options.minWidth ?? 80, maxWidth: options.maxWidth ?? 4096,
    minHeight: options.minHeight ?? 60, maxHeight: options.maxHeight ?? 4096,
    step: options.step ?? 10, disabled: options.disabled ?? false, onChange: options.onChange ?? null
  };
  validate(initial);
  const root = createElement("div", { attributes: { "data-ui-resizable": true } }, ownerDocument);
  const document = root.element.ownerDocument;
  const content = createElement("div", { attributes: { "data-ui-resize-content": true } }, document);
  root.append(content);
  const handles = (["width", "height"] as const).map(axis => {
    const handle = createElement("div", { attributes: { role: "separator", "data-ui-resize-handle": axis } }, document);
    handle.append(createElement("span", { attributes: { "data-ui-resize-grip": true, "aria-hidden": "true" } }, document));
    root.append(handle);
    return { axis, handle };
  });
  function enabled(axis: "width" | "height", props: Readonly<ResizableProps>): boolean {
    return props.axes === "both" || props.axes === (axis === "width" ? "horizontal" : "vertical");
  }
  const component = createComponent<ResizableProps, HTMLDivElement>(root, initial, (element, props) => {
    validate(props);
    element.update({ styles: {
      width: props.width + "px", height: props.height + "px",
      "grid-template-columns": "minmax(0, 1fr) " + (enabled("width", props) ? "min(" + space.md + ", 100%)" : "0px"),
      "grid-template-rows": "minmax(0, 1fr) " + (enabled("height", props) ? "min(" + space.md + ", 100%)" : "0px")
    } });
    for (const { axis, handle } of handles) {
      const horizontal = axis === "width";
      const visible = enabled(axis, props);
      handle.update({ attributes: {
        hidden: !visible, tabindex: visible && !props.disabled ? 0 : -1,
        "aria-label": props.label + ": resize " + axis,
        "aria-orientation": horizontal ? "vertical" : "horizontal",
        "aria-valuemin": horizontal ? props.minWidth : props.minHeight,
        "aria-valuemax": horizontal ? props.maxWidth : props.maxHeight,
        "aria-valuenow": props[axis], "aria-valuetext": props[axis] + " pixels",
        "aria-disabled": props.disabled ? "true" : null
      } });
    }
  });
  function bound(axis: "width" | "height", value: number): number {
    const p = component.props;
    if (!Number.isFinite(value)) throw new RangeError("Resize values must be finite");
    return Math.max(axis === "width" ? p.minWidth : p.minHeight, Math.min(axis === "width" ? p.maxWidth : p.maxHeight, value));
  }
  function change(axis: "width" | "height", value: number): void {
    if (component.props.disabled || !enabled(axis, component.props)) return;
    const next = bound(axis, value);
    if (next === component.props[axis]) return;
    component.setProps({ [axis]: next });
    component.props.onChange?.({ width: component.props.width, height: component.props.height });
  }
  function rtl(): boolean { return document.defaultView?.getComputedStyle(root.element).direction === "rtl"; }
  for (const { axis, handle } of handles) {
    let start = 0, coordinate = 0, direction = 1;
    const horizontal = axis === "width";
    bindPointerDrag(handle, {
      start(event) {
        if (component.props.disabled || !enabled(axis, component.props)) return false;
        start = component.props[axis];
        coordinate = horizontal ? event.clientX : event.clientY;
        direction = horizontal && rtl() ? -1 : 1;
        handle.element.focus({ preventScroll: true });
        event.preventDefault();
      },
      move(event) {
        change(axis, Math.round(start + direction * ((horizontal ? event.clientX : event.clientY) - coordinate)));
      }
    });
    handle.on("keydown", event => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || component.props.disabled || !enabled(axis, component.props)) return;
      const p = component.props;
      const increase = horizontal ? rtl() ? "ArrowLeft" : "ArrowRight" : "ArrowDown";
      const decrease = horizontal ? rtl() ? "ArrowRight" : "ArrowLeft" : "ArrowUp";
      let next: number;
      if (event.key === increase) next = p[axis] + p.step;
      else if (event.key === decrease) next = p[axis] - p.step;
      else if (event.key === "Home") next = horizontal ? p.minWidth : p.minHeight;
      else if (event.key === "End") next = horizontal ? p.maxWidth : p.maxHeight;
      else return;
      event.preventDefault();
      change(axis, next);
    });
  }
  registerElementStyle(root, style);
  Object.defineProperties(component, {
    content: { value: content },
    resize: { value(size: Partial<ResizeDimensions>) {
      if (root.disposed) throw new Error("Resizable has been disposed");
      component.setProps({
        width: size.width === undefined ? component.props.width : bound("width", size.width),
        height: size.height === undefined ? component.props.height : bound("height", size.height)
      });
      return component;
    } }
  });
  return component as ResizableHandle;
}
