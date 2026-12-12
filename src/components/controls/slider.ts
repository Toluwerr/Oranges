import { createElement, registerElementStyle } from "../../core/index.js";
import { defaultTokens } from "../../theme/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  name: string;
  disabled: boolean;
  onInput: ((value: number, event: Event) => void) | null;
  onChange: ((value: number, event: Event) => void) | null;
}

export type SliderHandle = ComponentHandle<SliderProps, HTMLInputElement>;

const { color, state, size, radius } = defaultTokens;

const trackHeight = 6;
const thumbHeight = 20;
const track = `
  height: ${trackHeight}px;
  border-radius: ${radius.full};
  background: linear-gradient(var(--ui-slider-direction), var(--ui-slider-accent) var(--ui-slider-position), var(--ui-slider-track) var(--ui-slider-position));
`;

const thumb = `
  box-sizing: border-box;
  width: 10px;
  height: ${thumbHeight}px;
  border: 0;
  border-radius: 3px;
  background: var(--ui-slider-thumb);
  box-shadow: none;
`;

const sliderStyle = `
input[data-ui-slider] {
  --ui-slider-direction: to right;
  --ui-slider-accent: ${color.accent};
  --ui-slider-track: ${color.border};
  --ui-slider-thumb: ${color.accent};
  appearance: none;
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-width: 32px;
  height: ${size.controlMd};
  background: transparent;
  margin: 0;
  padding: 0;
  border: 0;
  cursor: pointer;
}
input[data-ui-slider]:dir(rtl) {
  --ui-slider-direction: to left;
}
input[data-ui-slider]::-webkit-slider-runnable-track {
  ${track}
}
input[data-ui-slider]::-moz-range-track {
  ${track}
}
input[data-ui-slider]::-webkit-slider-thumb {
  appearance: none;
  margin-top: ${(trackHeight - thumbHeight) / 2}px;
  ${thumb}
}
input[data-ui-slider]::-moz-range-thumb {
  ${thumb}
}
@media (hover: hover) {
  input[data-ui-slider]:not(:disabled):hover {
    --ui-slider-thumb: ${state.hoverAccent};
  }
}
input[data-ui-slider]:not(:disabled):active {
  --ui-slider-thumb: ${state.pressedAccent};
}
input[data-ui-slider]:focus-visible {
  outline: ${state.focusWidth} solid ${state.focusRing};
  outline-offset: ${state.focusOffset};
  border-radius: ${radius.sm};
}
input[data-ui-slider]:disabled {
  --ui-slider-accent: ${state.disabledText};
  --ui-slider-thumb: ${state.disabledText};
  --ui-slider-track: ${state.disabledSurface};
  cursor: default;
}
@media (forced-colors: active) {
  input[data-ui-slider] {
    forced-color-adjust: none;
    --ui-slider-accent: Highlight;
    --ui-slider-thumb: ButtonText;
    --ui-slider-track: GrayText;
  }
  input[data-ui-slider]:focus-visible {
    outline-color: Highlight;
  }
  input[data-ui-slider]:disabled {
    --ui-slider-accent: GrayText;
    --ui-slider-thumb: GrayText;
    --ui-slider-track: Canvas;
  }
}
`;

function validateRange(props: Readonly<SliderProps>, document: Document): void {
  if (!props.label.trim() ||
    ![props.min, props.max, props.step, props.value].every(Number.isFinite) ||
    props.min >= props.max || !Number.isFinite(props.max - props.min) || props.step <= 0 ||
    props.value < props.min || props.value > props.max ||
    typeof props.disabled !== "boolean") {
    throw new RangeError("Invalid slider properties");
  }

  const probe = document.createElement("input");
  probe.type = "range";
  probe.min = String(props.min);
  probe.max = String(props.max);
  probe.step = String(props.step);
  probe.value = String(props.value);
  if (probe.valueAsNumber !== props.value || probe.validity.stepMismatch) {
    throw new RangeError("Slider value must align with its step");
  }
}

export function createSlider(
  options: Pick<SliderProps, "label"> & Partial<Omit<SliderProps, "label">>,
  ownerDocument?: Document
): SliderHandle {
  const slider = createElement("input", {
    attributes: { type: "range", "data-ui-slider": true }
  }, ownerDocument);
  const min = options.min ?? 0;

  const component = createComponent<SliderProps, HTMLInputElement>(
    slider,
    {
      label: options.label,
      value: options.value ?? min,
      min,
      max: options.max ?? 100,
      step: options.step ?? 1,
      name: options.name ?? "",
      disabled: options.disabled ?? false,
      onInput: options.onInput ?? null,
      onChange: options.onChange ?? null
    },
    (handle, props, previous) => {
      const element = handle.element;
      validateRange(props, element.ownerDocument);
      handle.update({ attributes: {
        "aria-label": props.label,
        name: props.name || null,
        disabled: props.disabled
      } });

      if (previous?.min !== props.min) element.min = String(props.min);
      if (previous?.max !== props.max) element.max = String(props.max);
      if (previous?.step !== props.step) element.step = String(props.step);
      if (!previous) element.defaultValue = String(props.value);
      if (element.valueAsNumber !== props.value) element.valueAsNumber = props.value;

      const ratio = (props.value - props.min) / (props.max - props.min);
      handle.update({ styles: {
        "--ui-slider-position": `calc(${ratio * 100}% + ${5 - ratio * 10}px)`
      } });
    }
  );

  registerElementStyle(slider, sliderStyle);

  function syncValue(): number {
    const value = slider.element.valueAsNumber;
    if (component.props.value !== value) component.setProps({ value });
    return value;
  }

  slider.on("input", event => {
    if (slider.element.matches(":disabled")) return;
    const value = syncValue();
    component.props.onInput?.(value, event);
  });

  slider.on("change", event => {
    if (slider.element.matches(":disabled")) return;
    const value = syncValue();
    component.props.onChange?.(value, event);
  });

  return component;
}
