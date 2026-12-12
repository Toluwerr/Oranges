import { createElement, registerElementStyle } from "../../core/index.js";
import { defaultTokens } from "../../theme/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";

export interface MeterProps {
  label: string;
  value: number;
  min: number;
  max: number;
  low: number | null;
  high: number | null;
  optimum: number | null;
}
export type MeterHandle = ComponentHandle<MeterProps, HTMLMeterElement>;
const { color, radius } = defaultTokens;
const style = `
meter[data-ui-meter] {
  appearance: none;
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  height: 10px;
  padding: 2px;
  border: 0;
  border-radius: ${radius.full};
  background: ${color.surfaceInset};
  overflow: hidden;
}
meter[data-ui-meter]::-webkit-meter-inner-element {
  appearance: none;
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
}
meter[data-ui-meter]::-webkit-meter-bar {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: ${radius.full};
  overflow: hidden;
}
meter[data-ui-meter]::-webkit-meter-optimum-value {
  height: 100%; margin: 0; border: 0;
  background: ${color.accent}; border-radius: ${radius.full};
}
meter[data-ui-meter]::-webkit-meter-suboptimum-value {
  height: 100%; margin: 0; border: 0;
  background: ${color.textSecondary}; border-radius: ${radius.full};
}
meter[data-ui-meter]::-webkit-meter-even-less-good-value {
  height: 100%; margin: 0; border: 0;
  background: ${color.danger}; border-radius: ${radius.full};
}
meter[data-ui-meter]::-moz-meter-bar {
  margin: 0; border: 0; border-radius: ${radius.full};
}
meter[data-ui-meter]:-moz-meter-optimum::-moz-meter-bar { background: ${color.accent}; }
meter[data-ui-meter]:-moz-meter-sub-optimum::-moz-meter-bar { background: ${color.textSecondary}; }
meter[data-ui-meter]:-moz-meter-sub-sub-optimum::-moz-meter-bar { background: ${color.danger}; }
@media (forced-colors: active) {
  meter[data-ui-meter] {
    appearance: auto; padding: 0; background: none; border-radius: 0; overflow: visible;
  }
}
`;
export function createMeter(options: Pick<MeterProps, "label"> & Partial<MeterProps>, ownerDocument?: Document): MeterHandle {
  const meter = createElement("meter", { attributes: { "data-ui-meter": true } }, ownerDocument);
  const component = createComponent<MeterProps, HTMLMeterElement>(meter, {
    label: options.label, value: options.value ?? options.min ?? 0, min: options.min ?? 0, max: options.max ?? 100,
    low: options.low ?? null, high: options.high ?? null, optimum: options.optimum ?? null
  }, (handle, props) => {
    const { label, min, max, value, low, high, optimum } = props;
    if (!label.trim() || !Number.isFinite(min) || !Number.isFinite(max) || max <= min ||
      [value, low, high, optimum].some(n => n !== null && (!Number.isFinite(n) || n < min || n > max)) ||
      (low !== null && high !== null && low > high)) throw new RangeError("Invalid meter range");
    handle.update({ attributes: { "aria-label": label, min, max, value, low, high, optimum } });
  });
  registerElementStyle(meter, style);
  return component;
}
