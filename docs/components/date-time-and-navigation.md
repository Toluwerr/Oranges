# Date/time, tags and navigation

Each factory supports the managed lifecycle and an optional owner document. Programmatic updates do not emit user callbacks.

| Factory | Contract |
| --- | --- |
| createDateTimeField | Native date, time, datetime-local, month or week input. Set kind at construction; supports FieldProps, min, max and step. Values are normalized native strings, not Date objects; native constraints report out-of-range input. |
| createMeter | Native meter for a measured quantity, with label, value, min, max, low, high and optimum. Unlike a progress bar it represents a bounded measurement, not task completion. Its 10-pixel rail has a uniform 2-pixel inset around the fill. |
| createKeyboardShortcut | Displays a key combination, with keys and optional accessible label. Does not register a shortcut. |
| createToggleGroup | Fixed items with IDs and labels, selected IDs, disabled and onChange(selected, id). Independent pressed buttons allow multiple selections. |
| createTagInput | Editable list of unique trimmed strings; Enter or Add commits the draft, a remove button deletes a tag, and Backspace in the empty field removes the last tag. Supports maxTags, disabled, placeholder and onChange(tags). |
| createStepNavigation | Fixed steps, current ID, completed IDs, disabled and onChange(id). Uses an ordered navigation list, current-step semantics and explicit completed states. Consumer decides which steps are enabled. |
| createFileList | Displays file metadata (id, name, size in bytes); optional onRemove(id) requests removal. Consumer supplies updated files. No upload or file reading. |

```js
const date = UI.createDateTimeField({ label: "Due date", kind: "date" });
const tags = UI.createTagInput({ label: "Labels", tags: ["Personal"], maxTags: 5 });
const meter = UI.createMeter({ label: "Storage", value: 42, max: 100 });
root.append(date).append(tags).append(meter);
```
