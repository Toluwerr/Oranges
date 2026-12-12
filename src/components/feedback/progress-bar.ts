import { createElement, registerElementStyle } from "../../core/index.js";
import { defaultTokens } from "../../theme/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";

export type ProgressBarSize = "small" | "medium" | "large";

export interface ProgressBarProps {
  label: string;
  value: number | null;
  max: number;
  size: ProgressBarSize;
}

export type ProgressBarHandle = ComponentHandle<ProgressBarProps, HTMLProgressElement>;

const { color, radius } = defaultTokens;

const progressStyle = `
progress[data-ui-progress] {
  appearance: none;
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  height: 6px;
  padding: 0;
  border: 0;
  border-radius: ${radius.full};
  background: ${color.border};
  overflow: hidden;
  accent-color: ${color.accent};
}
progress[data-ui-progress][data-size="small"] {
  height: 4px;
}
progress[data-ui-progress][data-size="large"] {
  height: 8px;
}
progress[data-ui-progress]::-webkit-progress-inner-element {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  margin: 0;
}
progress[data-ui-progress]::-webkit-progress-bar {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  border-radius: inherit;
}
progress[data-ui-progress]::-webkit-progress-value {
  height: 100%;
  margin: 0;
  border: 0;
  border-radius: inherit;
  background: ${color.accent};
}
progress[data-ui-progress]::-moz-progress-bar {
  margin: 0;
  border: 0;
  border-radius: inherit;
  background: ${color.accent};
}
progress[data-ui-progress]:indeterminate {
  background-image: linear-gradient(${color.accent}, ${color.accent});
  background-repeat: no-repeat;
  background-size: 35% 100%;
  background-position: center;
}
progress[data-ui-progress]:indeterminate::-webkit-progress-value {
  background: transparent;
}
progress[data-ui-progress]:indeterminate::-moz-progress-bar {
  background: transparent;
}
@media (prefers-reduced-motion: no-preference) {
  progress[data-ui-progress]:indeterminate {
    animation: ui-progress-travel 1.4s ease-in-out infinite alternate;
  }
}
@keyframes ui-progress-travel {
  from { background-position: left; }
  to { background-position: right; }
}
@media (forced-colors: active) {
  progress[data-ui-progress] {
    appearance: auto;
    background: none;
    animation: none;
  }
}
`;

export function createProgressBar(
  options: Pick<ProgressBarProps, "label"> & Partial<Omit<ProgressBarProps, "label">>,
  ownerDocument?: Document
): ProgressBarHandle {
  const progress = createElement("progress", {
    attributes: { "data-ui-progress": true }
  }, ownerDocument);

  const component = createComponent<ProgressBarProps, HTMLProgressElement>(progress, {
    label: options.label,
    value: options.value ?? null,
    max: options.max ?? 100,
    size: options.size ?? "medium"
  }, (handle, props) => {
    if (!props.label.trim() || !Number.isFinite(props.max) || props.max <= 0 ||
      (props.value !== null && (!Number.isFinite(props.value) || props.value < 0 || props.value > props.max)) ||
      !["small", "medium", "large"].includes(props.size)) {
      throw new RangeError("Invalid progress bar properties");
    }
    handle.update({ attributes: {
      "aria-label": props.label,
      "data-size": props.size,
      max: props.max,
      value: props.value
    } });
  });

  registerElementStyle(progress, progressStyle);
  return component;
}
