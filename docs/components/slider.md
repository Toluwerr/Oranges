# Slider

`createSlider(options, ownerDocument?)` creates a native horizontal range input.

```ts
const slider = createSlider({
  label: "Volume",
  min: 0,
  max: 100,
  value: 60,
  step: 5,
  onInput: value => updateVolume(value)
});

root.append(slider);
slider.setProps({ value: 75 });
```

A nonempty label supplies the accessible name. Min, max and step default to 0, 100 and 1. Value defaults to min. Bounds and values must be finite, min must be less than max, step must be positive, and value must be within bounds and representable by the native step. Change the range and value together when necessary. Invalid property updates are rejected.

The fixed design uses a 6-pixel track and a 10 by 20 pixel rounded rectangular thumb, with no shadow or circular knob. The native input has a 36-pixel interaction height. The filled track follows the current value and supports right-to-left direction. Hover and pressed styling change the thumb color without moving it. Keyboard focus has a visible outline. Width follows the parent layout and can be constrained with layout sizing.

Native dragging, track clicks, arrow keys and Home and End are retained. onInput fires during editing, and onChange follows native commit behavior. Both synchronize the numeric snapshot before their callback. Programmatic updates do not emit either event. Disabled suppresses interaction. Name optionally provides a native form field name. Native form reset and direct DOM value edits require application-side synchronization, as for Input.

There is no automatic value label, tooltip, dual-thumb range or arbitrary thumb styling. Compose labels separately. Disposal releases the listeners and scoped stylesheet reference.
