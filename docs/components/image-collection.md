# Image Viewer and Gallery

Both accept immutable items with a unique id, src and alt. Optional thumbnail and caption fields provide a separate preview source and visible description. Image loading uses the existing Image component.

```js
const items = [
  { id: "a", src: "photo-a.jpg", alt: "Orchard", caption: "Orchard" },
  { id: "b", src: "photo-b.jpg", alt: "Garden", caption: "Garden" }
];
const viewer = UI.createImageViewer({ items });
const gallery = UI.createGallery({ items, onSelect: id => viewer.select(id) });
root.append(gallery).append(viewer);
```

Image Viewer displays one image in a scrollable, fixed-height viewport (240 CSS pixels by default). Use previous and next controls, or the arrow keys while focusing the control row. Navigation stops at either end and resets zoom. Zoom ranges from 1 to 4; controls change it in half-size increments. Larger images can be panned using native scrolling. The viewer is inline and can be placed in an existing Dialog. It has no separate fullscreen or modal implementation.

Gallery displays selectable thumbnail buttons in a responsive grid. minColumnWidth and thumbnailHeight control geometry in pixels; showCaptions toggles descriptions. A user click selects and invokes onSelect, including when the current tile is clicked again. This permits opening a viewer on repeated activation. The viewer onSelect callback instead reports changed selection. Programmatic updates do not emit callbacks.

Both support setItems and setProps. Viewer selects the first remaining item if its selected item disappears; Gallery clears selection. Direct setProps requires a valid selected ID or null. Gallery retains tile elements by ID. All images and controls are disposed with their parent. The caller manages external file URLs. Browser decoding is used; no image processing, remote fetching service, gesture-based pinch zoom or editing is provided.
