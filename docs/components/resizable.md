# Resizable

A managed container with independent width and height resize handles. It uses the same fixed divider geometry and interaction tokens as Split View.

```js
const panel = UI.createResizable({
  width: 400, height: 280,
  minWidth: 200, maxWidth: 800,
  minHeight: 120, maxHeight: 600,
  axes: "both",
  onChange: size => console.log(size)
});
panel.content.append(UI.createText({ text: "Resizable panel" }));
root.append(panel);
panel.resize({ width: 500 });
```

Dimensions are in CSS pixels and include the resize tracks. Use axes horizontal, vertical or both; handles occupy the logical inline-end and bottom edges. Content is independently scrollable. Width and height are managed by the component; do not override those properties through setLayout or a flex/grid parent that forces different sizes. The component does not move its origin, enforce parent-relative limits or persist sizes. Use Split View when two adjacent regions must share available space.

Pointer dragging uses capture for mouse, pen and touch. Keyboard arrow keys change dimensions by step pixels (default 10); Home and End set the bounds. Horizontal resizing respects RTL. Set disabled to lock user resizing. Programmatic resize clamps to current bounds, while setProps validates the complete requested dimensions. Neither emits user callbacks. Compose nested resizable containers or Split Views inside content and choose appropriate dimensions for the available space. Disposal releases the handles, bindings and owned content.
