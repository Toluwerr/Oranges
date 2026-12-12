# Component system

Components are managed DOM elements with a typed property contract. They do not require an application, window, or particular parent component. Most components can be appended to an existing root, layout container or another managed element, subject to native HTML nesting rules. Anchored overlays require their root and target; Dialog, Drawer and Notification mount through their factory. Use the documented content regions when a component exposes them.

## Contract

- Factories use create followed by the component name.
- Component-specific properties are exposed through props and updated through setProps.
- Initial properties receive component defaults. Updates are partial and preserve omitted properties.
- Property snapshots are shallowly immutable. Treat nested values as immutable and replace them rather than mutating them.
- Render updates modify existing DOM nodes where possible, preserving focus and child ownership.
- User input invokes documented callbacks. Programmatic property updates do not simulate user input or emit change callbacks.
- Event bindings, transitions and other owned resources are released through the existing managed lifecycle.
- Native semantics and keyboard behavior are preferred. Components document their accessible names, states and keyboard interactions.
- Fixed tokens determine appearance. Component properties describe supported semantic variants, content, layout and behavior, not arbitrary theme overrides.

## Shared implementation

`createComponent(handle, initial, render)` attaches a property contract to an existing managed element and returns the same handle. The renderer receives the next snapshot and the previous snapshot, which is undefined on initialization. It should update existing DOM and not register new listeners on every render.

```ts
const title = createComponent(
  createElement("h2"),
  { text: "Untitled" },
  (handle, props) => handle.update({ text: props.text })
);

root.append(title);
title.setProps({ text: "Settings" });
```

The component retains append, detach, on, addCleanup and dispose from the core. No wrapper element or separate ownership tree is created. Layout and interaction utilities accept the same handle. The low-level update method remains available for managed DOM operations; built-in component consumers should use the documented property contract.

A renderer is synchronous. If it throws, the previous property snapshot is retained, but DOM writes are not transactional. The caller owns recovery after a failed render. Reentrant property updates are rejected. Component properties are not a general reactive state or virtual DOM system.

## Composition

See [Composition and integration boundaries](composition.md) for shared ownership, layout, state, keyboard and overlay rules.

## Implemented components

- [Surface](components/surface.md)
- [Card](components/card.md)
- [Section](components/section.md)
- [Panel](components/panel.md)
- [Toolbar](components/toolbar.md)
- [Sidebar](components/sidebar.md)
- [Split View](components/split-view.md)
- [Accordion](components/accordion.md)
- [Scroll Area](components/scroll-area.md)
- [Text](components/text.md)
- [Icon](components/icon.md)
- [Image](components/image.md)
- [List](components/list.md)
- [Table](components/table.md)
- [Tree View](components/tree-view.md)
- [Divider](components/divider.md)
- [Button](components/button.md)
- [Icon Button](components/icon-button.md)
- [Input](components/input.md)
- [Textarea](components/textarea.md)
- [Toggle](components/toggle.md)
- [Checkbox](components/checkbox.md)
- [Radio Group](components/radio-group.md)
- [Slider](components/slider.md)
- [Select](components/select.md)
- [Combobox](components/combobox.md)
- [Tabs](components/tabs.md)
- [Segmented Control](components/segmented-control.md)
- [Breadcrumb](components/breadcrumb.md)
- [Pagination](components/pagination.md)
- [Popover](components/popover.md)
- [Context Menu](components/context-menu.md)
- [Dialog](components/dialog.md)
- [Tooltip](components/tooltip.md)
- [Drawer](components/drawer.md)
- [Progress Bar](components/progress-bar.md)
- [Spinner](components/spinner.md)
- [Notification](components/notification.md)
- [Skeleton](components/skeleton.md)

## Initial inventory

| Group | Components |
| --- | --- |
| Surfaces | Surface, Card, Section, Panel |
| Structure | Toolbar, Sidebar, Split View, Accordion, Scroll Area |
| Content | Text, Icon, Image, List, Table, Tree View, Divider |
| Controls | Button, Icon Button, Input, Textarea, Toggle, Checkbox, Radio Group, Slider, Select, Combobox |
| Navigation | Tabs, Segmented Control, Breadcrumb, Pagination |
| Overlays | Popover, Context Menu, Dialog, Tooltip, Drawer |
| Feedback | Progress Bar, Spinner, Notification, Skeleton |

The initial inventory contains 39 components. Each group is implemented and reviewed independently, with documentation and substantive behavioral tests alongside the relevant implementation. Layout primitives already exist and are not counted again. The inventory may be refined where components would otherwise duplicate behavior.

## Expansion

[Foundational components](components/foundations.md) adds ten controls and content components to the original inventory, for 49 component factories.

[Additional controls and content](components/controls-and-content.md) adds ten more factories, bringing the total to 59.

[Forms, files and selection](components/forms-and-selection.md) adds nine further component factories, for 68 total.

[Date/time, tags and navigation](components/date-time-and-navigation.md) adds seven further component factories, for 75 total.

[Navigation Bar](components/navigation-bar.md) adds grouped destination navigation, including rail and bottom modes, for 76 component factories.

[Menus and commands](components/menus-and-commands.md) adds Dropdown Menu, Menu Bar and Command Palette, for 79 component factories.

[Calendar, Timeline and Agenda](components/calendar-timeline-agenda.md) adds three date and sequence display components, for 82 component factories.

[Data collections](components/data-collections.md) adds Data Table, Virtual List and Virtual Grid, for 85 component factories.

[Resizable](components/resizable.md) adds independently resizable containers, for 86 component factories.

[Data Grid](components/data-grid.md) adds editable scalar cells with keyboard navigation, for 87 component factories.

[Rich Text Editor](components/rich-text-editor.md) adds lightweight formatted text editing, for 88 component factories.

[Audio Player and Video Player](components/media-player.md) add native media playback with shared custom controls, for 90 component factories.

[Image Viewer and Gallery](components/image-collection.md) adds image browsing and selectable thumbnail collections, for 92 component factories.
