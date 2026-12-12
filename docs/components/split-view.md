# Split View

`createSplitView(options?, ownerDocument?)` creates two independent managed regions separated by a draggable divider. It has no background or required parent structure.

```ts
const split = createSplitView({ position: 30 });
split.first.append(sidebar);
split.second.append(workspace);
setLayoutSize(split, { width: "100%", height: 480 });
root.append(split);
```

Orientation is horizontal (side by side) by default; vertical arranges the panes above and below one another. Position represents the first pane's percentage of the space remaining after the divider. Its default is 50, with default minimum and maximum of 10 and 90. Supply consistent bounds and position when changing them together. The container needs a constrained size along the split axis for predictable sizing. Both panes can scroll independently.

The divider uses pointer capture for mouse, touch and pen. The focused separator supports arrow keys in its resizing direction, in increments of step percentage points (default 5), and Home and End for the bounds. Horizontal movement respects right-to-left text direction. The separator exposes its orientation, name, value and limits to assistive technology. Label defaults to Resize panes.

The optional onChange callback receives the new percentage for user resizing. Programmatic setProps updates do not call it. Resizing preserves the pane elements and their contents. The managed lifecycle releases pointer and keyboard bindings and disposes both regions.

There is no persistence, automatic collapse, custom divider styling or application-specific layout behavior.

Set disabled to lock user resizing without removing the divider. Programmatic updates remain available. Nested Split Views can be placed in either pane; constrain the nested split along its own axis.
