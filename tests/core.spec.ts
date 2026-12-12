import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

let bundle: string;

test.beforeAll(async () => {
  bundle = await readFile("dist/browser.js", "utf8");
});

test.beforeEach(async ({ page }) => {
  await page.goto("about:blank");
  await page.addScriptTag({ content: bundle });
});

test("creates detached elements and applies partial updates", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createElement } = (globalThis as unknown as { UI: typeof import("../src/core/index.js") }).UI;
    const parent = createElement("section", { text: "Before", attributes: { "data-active": "yes" }, styles: { color: "red" } });
    const child = createElement("button", { text: "Child" });
    const detached = !parent.element.isConnected;
    parent.append(child);
    document.body.append(parent.element);
    parent.update({ text: "After", attributes: { "data-active": null }, styles: { color: null } });
    return [detached, parent.element.textContent, parent.element.hasAttribute("data-active"), parent.element.style.color, child.element.isConnected];
  });
  expect(result).toEqual([true, "AfterChild", false, "", true]);
});

test("transfers ownership, rejects cycles and permits detachment", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createElement } = (globalThis as unknown as { UI: typeof import("../src/core/index.js") }).UI;
    const first = createElement("div");
    const second = createElement("div");
    const child = createElement("span");
    first.append(child);
    second.append(child);
    let rejected = false;
    try { child.append(second); } catch { rejected = true; }
    first.dispose();
    const survived = !child.disposed && child.element.parentNode === second.element;
    child.detach();
    second.dispose();
    const detached = !child.disposed && !child.element.parentNode;
    child.dispose();
    return [rejected, survived, detached, child.disposed];
  });
  expect(result).toEqual([true, true, true, true]);
});

test("removes listeners and releases owned resources exactly once", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createElement } = (globalThis as unknown as { UI: typeof import("../src/core/index.js") }).UI;
    const parent = createElement("div");
    const button = createElement("button");
    let clicks = 0;
    const order: string[] = [];
    parent.append(button);
    document.body.append(parent.element);
    const unsubscribe = button.on("click", () => clicks++);
    button.on("click", () => clicks++);
    button.element.click();
    unsubscribe();
    unsubscribe();
    button.element.click();
    parent.addCleanup(() => order.push("parent"));
    button.addCleanup(() => order.push("first"));
    button.addCleanup(() => order.push("second"));
    parent.dispose();
    parent.dispose();
    button.element.click();
    return [clicks, order, parent.disposed, button.disposed, parent.element.isConnected];
  });
  expect(result).toEqual([3, ["second", "first", "parent"], true, true, false]);
});

test("continues cleanup after a resource throws", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createElement } = (globalThis as unknown as { UI: typeof import("../src/core/index.js") }).UI;
    const root = createElement("div");
    const child = createElement("div");
    root.append(child);
    document.body.append(root.element);
    let released = false;
    root.addCleanup(() => { released = true; });
    child.addCleanup(() => { throw new Error("failure"); });
    let reported = false;
    try { root.dispose(); } catch (error) { reported = error instanceof AggregateError; }
    let rejected = false;
    try { child.update({ text: "Invalid" }); } catch { rejected = true; }
    return [reported, released, root.disposed, child.disposed, root.element.isConnected, rejected];
  });
  expect(result).toEqual([true, true, true, true, false, true]);
});

test("mounts independently without replacing existing content", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createElement, createRoot } = (globalThis as unknown as { UI: typeof import("../src/core/index.js") }).UI;
    const existing = document.createElement("p");
    document.body.append(existing);
    const first = createRoot(document.body);
    const second = createRoot(document.body, { isolate: true });
    const a = createElement("button");
    const b = createElement("button");
    first.append(a);
    second.append(b);
    let cleanup = 0;
    first.addCleanup(() => cleanup++);
    first.dispose();
    first.dispose();
    const state = [existing.isConnected, first.disposed, a.disposed, !first.host.isConnected, b.element.isConnected, !b.disposed, cleanup];
    second.dispose();
    return [...state, b.disposed, !second.host.isConnected, existing.isConnected];
  });
  expect(result).toEqual([true, true, true, true, true, true, 1, true, true, true]);
});

test("isolates internal CSS selectors while preserving normal mounts", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createElement, createRoot } = (globalThis as unknown as { UI: typeof import("../src/core/index.js") }).UI;
    const outside = document.createElement("style");
    outside.textContent = ".probe { background-color: rgb(255, 0, 0); }";
    document.head.append(outside);
    const plain = createRoot(document.body);
    const isolated = createRoot(document.body, { isolate: true });
    const a = createElement("div", { className: "probe" });
    const b = createElement("div", { className: "probe" });
    plain.append(a);
    isolated.append(b);
    const inside = document.createElement("style");
    inside.textContent = ".probe { background-color: rgb(0, 0, 255); }";
    isolated.shadowRoot!.prepend(inside);
    return [
      plain.shadowRoot === null,
      isolated.shadowRoot === isolated.host.shadowRoot,
      getComputedStyle(a.element).backgroundColor,
      getComputedStyle(b.element).backgroundColor
    ];
  });
  expect(result).toEqual([true, true, "rgb(255, 0, 0)", "rgb(0, 0, 255)"]);
});

test("supports existing shadow roots and transfers ownership between mounts", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createElement, createRoot } = (globalThis as unknown as { UI: typeof import("../src/core/index.js") }).UI;
    const externalHost = document.createElement("div");
    const externalRoot = externalHost.attachShadow({ mode: "open" });
    document.body.append(externalHost);
    const first = createRoot(externalRoot);
    const second = createRoot(document.body, { isolate: true });
    const child = createElement("span");
    first.append(child);
    const initiallyInside = child.element.getRootNode() === externalRoot;
    second.append(child);
    first.dispose();
    const transferred = child.element.getRootNode() === second.shadowRoot && !child.disposed;
    second.dispose();
    let rejected = false;
    const another = createElement("span");
    try { second.append(another); } catch { rejected = true; }
    another.dispose();
    return [initiallyInside, transferred, child.disposed, externalHost.isConnected, rejected];
  });
  expect(result).toEqual([true, true, true, true, true]);
});

test("uses the target document and removes the isolated host after cleanup errors", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createElement, createRoot } = (globalThis as unknown as { UI: typeof import("../src/core/index.js") }).UI;
    const frame = document.createElement("iframe");
    document.body.append(frame);
    const doc = frame.contentDocument!;
    const mount = createRoot(doc.body, { isolate: true });
    const child = createElement("div", {}, doc);
    mount.append(child);
    const correctDocument = mount.host.ownerDocument === doc && mount.container.ownerDocument === doc && child.element.ownerDocument === doc;
    child.addCleanup(() => { throw new Error("failure"); });
    let reported = false;
    try { mount.dispose(); } catch (error) { reported = error instanceof AggregateError; }
    return [correctDocument, reported, mount.disposed, child.disposed, !mount.host.isConnected, frame.isConnected];
  });
  expect(result).toEqual([true, true, true, true, true, true]);
});

test("applies the fixed theme within a managed root without changing its surroundings", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createElement, applyTheme, defaultTokens } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    document.body.style.color = "rgb(0, 0, 255)";
    document.body.style.fontSize = "21px";
    const root = createRoot(document.body, { isolate: true });
    const other = createRoot(document.body);
    const child = createElement("div", { text: "Example" });
    root.append(child);
    applyTheme(root);
    applyTheme(root);
    const styled = getComputedStyle(child.element);
    const result = [
      styled.color,
      styled.fontSize,
      styled.fontFamily.includes("DM Sans"),
      getComputedStyle(other.container).color,
      getComputedStyle(document.body).fontSize,
      Object.isFrozen(defaultTokens.color)
    ];
    root.dispose();
    let rejected = false;
    try { applyTheme(root); } catch { rejected = true; }
    other.dispose();
    return [...result, rejected];
  });
  expect(result).toEqual(["rgb(54, 45, 36)", "14px", true, "rgb(0, 0, 255)", "21px", true, true]);
});

test("lays out wrapped stacks and responsive grids using available space", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createStack, createGrid, createElement, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const stack = createStack({ direction: "horizontal", wrap: true, width: 150, gap: 10 });
    const grid = createGrid({ minColumnWidth: 100, width: 330, gap: 10 });
    root.append(stack).append(grid);

    for (let i = 0; i < 3; i++) {
      stack.append(createElement("div", { styles: { width: "65px", height: "20px", "flex-shrink": "0" } }));
      grid.append(createElement("div", { styles: { height: "20px" } }));
    }

    const stackChildren = Array.from(stack.element.children);
    const gridChildren = Array.from(grid.element.children);
    const rows = (children: Element[]) => new Set(children.map(child => child.getBoundingClientRect().top)).size;
    const initial = [rows(stackChildren), rows(gridChildren)];
    setLayoutSize(grid, { width: 170 });
    const narrow = rows(gridChildren);
    setLayoutSize(grid, { width: 70 });
    const fits = gridChildren.every(child => child.getBoundingClientRect().width === 70);
    root.dispose();
    return [...initial, narrow, fits, stack.disposed, grid.disposed];
  });
  expect(result).toEqual([2, 1, 3, true, true, true]);
});

test("updates layout sizing without discarding unrelated properties", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createStack, createElement, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const stack = createStack({ direction: "horizontal", width: 240, gap: 8 });
    const child = createElement("div");
    stack.append(child);
    document.body.append(stack.element);
    setLayoutSize(child, { grow: 1, basis: 0, minWidth: 0 });
    const initial = child.element.getBoundingClientRect().width;
    setLayoutSize(stack, { width: 160 });
    const updated = child.element.getBoundingClientRect().width;
    setLayoutSize(child, { grow: null, width: 40 });
    return [initial, updated, child.element.style.flexGrow, child.element.style.width, child.element.style.minWidth, stack.element.style.gap];
  });
  expect(result).toEqual([240, 160, "", "40px", "0px", "8px"]);
});

test("tracks a captured pointer and cancels an active drag on disposal", async ({ page }) => {
  await page.evaluate(() => {
    const { createElement, bindPointerDrag } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const area = createElement("div", { attributes: { id: "drag-area" }, styles: { width: "120px", height: "120px", "touch-action": "none" } });
    document.body.append(area.element);
    const events: string[] = [];
    bindPointerDrag(area, {
      start: () => { events.push("start"); },
      move: () => { events.push("move"); },
      end: () => { events.push("end"); },
      cancel: () => { events.push("cancel"); }
    });
    Object.assign(globalThis, { dragEvents: events, disposeDrag: () => area.dispose() });
  });

  await page.mouse.move(30, 30);
  await page.mouse.down();
  await page.mouse.move(300, 200);
  await page.mouse.up();
  await page.mouse.move(30, 30);
  await page.mouse.down();
  await page.evaluate(() => (globalThis as unknown as { disposeDrag: () => void }).disposeDrag());
  await page.mouse.up();
  const result = await page.evaluate(() => (globalThis as unknown as { dragEvents: string[] }).dragEvents);
  expect(result).toEqual(["start", "move", "end", "start", "cancel"]);
});

test("restores focus across shadow roots and keeps key actions local", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createElement, captureFocus, getFocusedElement, bindKeyActions } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const original = createElement("button", { text: "Original" });
    const target = createElement("div", { attributes: { tabindex: 0 } });
    const child = createElement("input");
    root.append(original).append(target);
    target.append(child);
    original.element.focus();
    const restore = captureFocus();
    target.element.focus();
    let calls = 0;
    const unbind = bindKeyActions(target, [{ key: "ArrowDown", action: () => calls++ }]);
    const fire = (element: HTMLElement, options: KeyboardEventInit = {}) =>
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true, composed: true, ...options }));
    const handled = !fire(target.element);
    fire(child.element);
    fire(target.element, { ctrlKey: true });
    unbind();
    fire(target.element);
    const restored = restore() && getFocusedElement() === original.element;
    root.dispose();
    return [handled, calls, restored, restore()];
  });
  expect(result).toEqual([true, 1, true, false]);
});

test("reverses transitions from their current position and releases active playback on disposal", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createElement, createTransition } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const panel = createElement("div");
    document.body.append(panel.element);
    const transition = createTransition(panel, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "linear" });
    const opening = transition.play(true);
    const animation = panel.element.getAnimations()[0]!;
    animation.currentTime = 160;
    const before = Number(animation.currentTime);
    const closing = transition.play(false);
    const after = Number(animation.currentTime);
    const interrupted = await opening;
    const completed = await closing;
    const endpoint = getComputedStyle(panel.element).opacity;
    const next = transition.play(true);
    panel.dispose();
    return [Math.abs(before - after) < 1, interrupted, completed, endpoint, await next, transition.disposed, panel.element.getAnimations().length];
  });
  expect(result).toEqual([true, false, true, "0", false, true, 0]);
});

test("applies transition endpoints immediately when reduced motion is requested", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const result = await page.evaluate(async () => {
    const { createElement, createTransition } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const element = createElement("div");
    document.body.append(element.element);
    const transition = createTransition(element, [{ opacity: 0 }, { opacity: 1 }], { duration: 60000 });
    const opened = await transition.play(true);
    const visible = getComputedStyle(element.element).opacity;
    const closed = await transition.play(false);
    const hidden = getComputedStyle(element.element).opacity;
    transition.dispose();
    return [opened, visible, closed, hidden, getComputedStyle(element.element).opacity];
  });
  expect(result).toEqual([true, "1", true, "0", "1"]);
});

test("positions overlays within the viewport and dismisses only the topmost open overlay", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 240 });
  await page.evaluate(() => {
    const { createRoot, createElement, createOverlay } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const anchor = createElement("button", { text: "Anchor", styles: { position: "fixed", left: "280px", top: "205px", width: "60px", height: "25px" } });
    root.append(anchor);
    const dismissals: string[] = [];
    const first = createOverlay(root, anchor.element, { onDismiss: reason => dismissals.push("first:" + reason) });
    const second = createOverlay(root, anchor.element, { onDismiss: reason => dismissals.push("second:" + reason) });
    for (const overlay of [first, second]) {
      overlay.content.append(createElement("div", { styles: { width: "120px", height: "70px" } }));
      overlay.open();
    }
    Object.assign(globalThis, { overlays: { root, first, second, dismissals, anchor } });
  });

  const positioned = await page.evaluate(() => {
    const { first, anchor } = (globalThis as any).overlays;
    const rect = first.content.element.getBoundingClientRect();
    return rect.right <= 352 && rect.bottom < anchor.element.getBoundingClientRect().top && rect.left >= 8;
  });
  expect(positioned).toBe(true);
  await page.keyboard.press("Escape");
  await page.mouse.click(20, 20);
  const result = await page.evaluate(() => {
    const { root, first, second, dismissals } = (globalThis as any).overlays;
    const closed = !first.isOpen && !second.isOpen;
    first.open();
    root.dispose();
    return [closed, dismissals, first.disposed, second.disposed, !first.content.element.isConnected];
  });
  expect(result).toEqual([true, ["second:escape", "first:outside"], true, true, true]);
});

test("composes a typed component using the existing managed element lifecycle", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createStack, createElement, createComponent } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const stack = createStack();
    const base = createElement("button");
    const component = createComponent(base, { text: "Before", count: 2 }, (handle, props) => {
      handle.update({ text: props.text });
    });
    const initial = component.props;
    let clicks = 0;
    component.on("click", () => { clicks += component.props.count; });
    stack.append(component);
    root.append(stack);
    component.element.focus();
    component.setProps({ text: "After" });
    component.element.click();
    const state = [
      component === base,
      component.element.textContent,
      component.props.count,
      initial.text,
      Object.isFrozen(component.props),
      root.shadowRoot!.activeElement === component.element,
      clicks
    ];
    root.dispose();
    component.element.click();
    let rejected = false;
    try { component.setProps({ text: "Disposed" }); } catch { rejected = true; }
    return [...state, component.disposed, clicks, rejected];
  });
  expect(result).toEqual([true, "After", 2, "Before", true, true, 2, true, 2, true]);
});

test("updates a surface without rebuilding its content or changing adjacent surfaces", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createSurface, createElement, createStack } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const surface = createSurface();
    const neighbor = createSurface();
    const stack = createStack({ gap: 8 });
    const child = createElement("button", { text: "Action" });
    stack.append(child);
    surface.append(stack);
    root.append(surface).append(neighbor);
    child.element.focus();
    const original = surface.element;
    surface.setProps({ variant: "inset", density: "compact" });
    const style = getComputedStyle(surface.element);
    const updated = [style.backgroundColor, style.padding, style.borderRadius, style.display];
    surface.setProps({ variant: "transparent" });
    const state = [
      ...updated,
      getComputedStyle(surface.element).backgroundColor,
      getComputedStyle(neighbor.element).backgroundColor,
      surface.element === original,
      root.shadowRoot!.activeElement === child.element,
      surface.props.density,
      child.element.isConnected
    ];
    root.dispose();
    return [...state, child.disposed, surface.disposed];
  });
  expect(result).toEqual(["rgb(234, 225, 211)", "8px", "8px", "block", "rgba(0, 0, 0, 0)", "rgb(251, 246, 237)", true, true, "compact", true, true, true]);
});

test("preserves card regions when properties change and disposes owned content", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createRoot, createCard, createElement } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const card = createCard({ title: "Before" });
    root.append(card);
    const initiallyHidden = card.footer.element.hidden;
    const action = createElement("button", { text: "Open" });
    card.footer.append(action);
    await Promise.resolve();
    action.element.focus();
    card.setProps({ title: "After", variant: "inset" });
    const state = [
      initiallyHidden,
      !card.footer.element.hidden,
      card.element.querySelector("h3")?.textContent,
      root.shadowRoot!.activeElement === action.element,
      getComputedStyle(card.element).backgroundColor,
      card.footer.element.contains(action.element)
    ];
    action.detach();
    await Promise.resolve();
    const hiddenAgain = card.footer.element.hidden;
    card.content.append(action);
    root.dispose();
    return [...state, hiddenAgain, action.disposed, card.content.disposed, card.footer.disposed];
  });
  expect(result).toEqual([true, true, "After", true, "rgb(234, 225, 211)", true, true, true, true, true]);
});

test("updates section semantics without replacing its heading or content", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createSection, createElement } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const section = createSection({ title: "Preferences", headingLevel: 3 });
    const child = createElement("button", { text: "Action" });
    section.append(child);
    root.append(section);
    child.element.focus();
    const heading = section.element.querySelector("h3")!;
    const before = [section.element.tagName, section.element.getAttribute("aria-label"), heading.textContent];
    section.setProps({ title: "" });
    const hidden = getComputedStyle(heading).display === "none" && !section.element.hasAttribute("aria-label");
    section.setProps({ title: "Settings" });
    const after = [
      section.element.getAttribute("aria-label"),
      section.element.querySelector("h3") === heading,
      heading.textContent,
      getComputedStyle(heading).display !== "none",
      root.shadowRoot!.activeElement === child.element
    ];
    root.dispose();
    return [...before, hidden, ...after, child.disposed];
  });
  expect(result).toEqual(["SECTION", "Preferences", "Preferences", true, "Settings", true, "Settings", true, true, true]);
});

test("scrolls panel content independently and preserves header actions during updates", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createRoot, createPanel, createElement, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const panel = createPanel({ title: "Files" });
    setLayoutSize(panel, { width: 240, height: 180 });
    const action = createElement("button", { text: "New" });
    panel.actions.append(action);
    panel.content.append(createElement("div", { styles: { height: "600px" } }));
    root.append(panel);
    await Promise.resolve();

    const header = panel.element.querySelector("header")!;
    const top = header.getBoundingClientRect().top;
    panel.content.element.scrollTop = 100;
    action.element.focus({ preventScroll: true });
    panel.setProps({ title: "Documents", variant: "inset" });
    const state = [
      panel.content.element.scrollTop === 100,
      header.getBoundingClientRect().top === top,
      panel.content.element.scrollHeight > panel.content.element.clientHeight,
      panel.element.getAttribute("aria-label"),
      root.shadowRoot!.activeElement === action.element
    ];
    panel.setProps({ title: "" });
    const visibleWithActions = getComputedStyle(header).display !== "none";
    action.detach();
    await Promise.resolve();
    const emptyHidden = getComputedStyle(header).display === "none";
    panel.content.append(action);
    root.dispose();
    return [...state, visibleWithActions, emptyHidden, action.disposed, panel.content.disposed, panel.actions.disposed];
  });
  expect(result).toEqual([true, true, true, "Documents", true, true, true, true, true, true]);
});

test("navigates toolbar actions and restores tab order when actions leave", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createRoot, createToolbar, createElement } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const toolbar = createToolbar({ label: "Editing" });
    const first = createElement("button", { text: "First" });
    const disabled = createElement("button", { text: "Disabled", attributes: { disabled: true } });
    const last = createElement("button", { text: "Last" });
    const input = createElement("input");
    toolbar.leading.append(first).append(disabled).append(input);
    toolbar.trailing.append(last);
    root.append(toolbar);
    await Promise.resolve();
    const initial = [first.element.tabIndex, disabled.element.tabIndex, last.element.tabIndex, input.element.tabIndex];
    first.element.focus();
    const key = (element: HTMLElement, name: string) =>
      element.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, composed: true, cancelable: true }));
    key(first.element, "ArrowRight");
    const moved = root.shadowRoot!.activeElement === last.element;
    toolbar.setProps({ orientation: "vertical" });
    key(last.element, "ArrowDown");
    const wrapped = root.shadowRoot!.activeElement === first.element;
    input.element.focus();
    const retained = key(input.element, "ArrowDown");
    last.detach();
    await Promise.resolve();
    const restored = last.element.getAttribute("tabindex") === null;
    root.dispose();
    return [...initial, moved, wrapped, retained, restored, first.disposed, last.disposed];
  });
  expect(result).toEqual([0, -1, -1, 0, true, true, true, true, true, false]);
});

test("keeps sidebar navigation independently scrollable and preserves its regions", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createRoot, createSidebar, createElement, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const sidebar = createSidebar({ label: "Workspace" });
    setLayoutSize(sidebar, { width: 220, height: 200 });
    const header = createElement("strong", { text: "Workspace" });
    const link = createElement("a", { text: "Projects", attributes: { href: "#projects", "aria-current": "page" } });
    const action = createElement("button", { text: "Settings" });
    sidebar.header.append(header);
    sidebar.navigation.append(link).append(createElement("div", { styles: { height: "500px", "flex-shrink": "0" } }));
    root.append(sidebar);
    await Promise.resolve();
    const footerInitiallyHidden = getComputedStyle(sidebar.footer.element).display === "none";
    sidebar.footer.append(action);
    await Promise.resolve();
    const footerTop = sidebar.footer.element.getBoundingClientRect().top;
    sidebar.navigation.element.scrollTop = 100;
    action.element.focus({ preventScroll: true });
    sidebar.setProps({ label: "Projects navigation", variant: "inset" });
    const state = [
      footerInitiallyHidden,
      getComputedStyle(sidebar.footer.element).display !== "none",
      sidebar.navigation.element.tagName,
      sidebar.navigation.element.getAttribute("aria-label"),
      sidebar.navigation.element.scrollTop === 100,
      sidebar.footer.element.getBoundingClientRect().top === footerTop,
      root.shadowRoot!.activeElement === action.element,
      link.element.getAttribute("aria-current"),
      getComputedStyle(sidebar.element).backgroundColor
    ];
    root.dispose();
    return [...state, header.disposed, link.disposed, action.disposed];
  });
  expect(result).toEqual([true, true, "NAV", "Projects navigation", true, true, true, "page", "rgb(234, 225, 211)", true, true, true]);
});

test("resizes split panes through pointer and keyboard without rebuilding content", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createSplitView, createElement, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const values: number[] = [];
    const split = createSplitView({ minimum: 20, maximum: 80, onChange: value => values.push(value) });
    setLayoutSize(split, { width: 412, height: 200 });
    const child = createElement("button", { text: "Content" });
    split.first.append(child);
    root.append(split);
    Object.assign(globalThis, { splitTest: { root, split, child, values } });
  });
  const divider = page.getByRole("separator", { name: "Resize panes" });
  const bounds = (await divider.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 80, bounds.y + bounds.height / 2);
  await page.mouse.up();
  await expect(divider).toHaveAttribute("aria-valuenow", "70");
  await divider.press("End");
  await expect(divider).toHaveAttribute("aria-valuenow", "80");
  const result = await page.evaluate(() => {
    const { root, split, child, values } = (globalThis as any).splitTest;
    const width = split.first.element.getBoundingClientRect().width;
    split.setProps({ orientation: "vertical", position: 50 });
    const state = [width, split.first.element.getBoundingClientRect().height, values, child.element.isConnected];
    root.dispose();
    return [...state, child.disposed];
  });
  expect(result).toEqual([320, 94, [70, 80], true, true]);
});

test("preserves accordion content and focus across single and multiple expansion", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createAccordion, createElement } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const changes: string[][] = [];
    const accordion = createAccordion([
      { id: "general", title: "General" },
      { id: "advanced", title: "Advanced" }
    ], { expanded: ["general"], onChange: ids => changes.push([...ids]) });
    const input = createElement("input");
    input.element.value = "Retained";
    accordion.getContent("general").append(input);
    root.append(accordion);
    const buttons = accordion.element.querySelectorAll("button");
    input.element.focus();
    buttons[1]!.click();
    const single = [
      accordion.getContent("general").element.hidden,
      !accordion.getContent("advanced").element.hidden,
      root.shadowRoot!.activeElement === buttons[0],
      input.element.value
    ];
    accordion.setProps({ multiple: true });
    buttons[0]!.click();
    const both = [buttons[0]!.getAttribute("aria-expanded"), buttons[1]!.getAttribute("aria-expanded")];
    buttons[0]!.focus();
    buttons[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    const moved = root.shadowRoot!.activeElement === buttons[1];
    accordion.setProps({ multiple: false, expanded: [] });
    const retained = input.element.isConnected && input.element.value === "Retained";
    root.dispose();
    return [...single, ...both, moved, retained, changes, input.disposed];
  });
  expect(result).toEqual([true, true, true, "Retained", "true", "true", true, true, [["advanced"], ["advanced", "general"]], true]);
});

test("scrolls within a managed scroll area and preserves content across axis changes", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createScrollArea, createElement, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const area = createScrollArea({ label: "Documents" });
    const child = createElement("div", { styles: { width: "600px", height: "600px" } });
    setLayoutSize(area, { width: 200, height: 180 });
    area.append(child);
    root.append(area);
    Object.assign(globalThis, { scrollAreaTest: { root, area, child } });
  });
  const area = page.getByRole("region", { name: "Documents" });
  await area.focus();
  await area.press("PageDown");
  await expect.poll(() => area.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  const result = await page.evaluate(() => {
    const { root, area, child } = (globalThis as any).scrollAreaTest;
    const before = getComputedStyle(area.element).overflowX;
    area.setProps({ horizontal: true });
    area.element.scrollLeft = 100;
    const state = [
      before,
      getComputedStyle(area.element).overflowX,
      area.element.scrollLeft,
      area.element.contains(child.element),
      root.shadowRoot.activeElement === area.element
    ];
    area.setProps({ horizontal: false, vertical: false });
    const disabled = !area.element.hasAttribute("tabindex") && !area.element.hasAttribute("role");
    root.dispose();
    return [...state, disabled, child.disposed];
  });
  expect(result).toEqual(["hidden", "auto", 100, true, true, true, true]);
});

test("renders canonical and alias icons locally and updates their accessible presentation", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createIcon, iconNames } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const icon = createIcon({ name: "house" });
    root.append(icon);
    const svg = icon.element.querySelector("svg")!;
    const before = [svg.namespaceURI, svg.children.length > 0, icon.element.getAttribute("aria-hidden"), iconNames.includes("home")];
    icon.setProps({ name: "home", label: "Home", size: "large" });
    const alias = [svg === icon.element.querySelector("svg"), svg.children.length > 0, icon.element.getAttribute("aria-label"), svg.getAttribute("width")];
    icon.setProps({ name: "search" });
    const changed = svg.children.length > 0;
    root.dispose();
    return [...before, ...alias, changed, icon.disposed];
  });
  expect(result).toEqual(["http://www.w3.org/2000/svg", true, "true", true, true, true, "Home", "20px", true, true]);
});

test("updates native image sources and callbacks without replacing the element", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createImage } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const events: string[] = [];
    const src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="8"><rect width="12" height="8"/></svg>');
    const image = createImage({ src, alt: "Cover", loading: "eager", onLoad: () => events.push("loaded") });
    root.append(image);
    Object.assign(globalThis, { imageTest: { root, image, events, original: image.element } });
  });
  await expect.poll(() => page.evaluate(() => (globalThis as any).imageTest.events.length)).toBe(1);
  const image = page.getByRole("img", { name: "Cover" });
  await expect(image).toBeVisible();
  const state = await page.evaluate(() => {
    const { image, original, events } = (globalThis as any).imageTest;
    image.setProps({ fit: "cover", alt: "Updated", onError: () => events.push("failed") });
    return [image.element === original, image.element.naturalWidth, getComputedStyle(image.element).objectFit, events.length];
  });
  expect(state).toEqual([true, 12, "cover", 1]);
  await page.evaluate(() => (globalThis as any).imageTest.image.setProps({ src: "data:image/png;base64,invalid" }));
  await expect.poll(() => page.evaluate(() => (globalThis as any).imageTest.events)).toEqual(["loaded", "failed"]);
  const disposed = await page.evaluate(() => {
    const { root, image, events } = (globalThis as any).imageTest;
    root.dispose();
    image.element.dispatchEvent(new Event("error"));
    return [image.disposed, events.length];
  });
  expect(disposed).toEqual([true, 2]);
});

test("composes and removes list items without replacing retained content", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createList, createElement } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const list = createList({ ordered: true });
    const first = list.addItem("First");
    const input = createElement("input");
    const second = list.addItem(input);
    const third = list.addItem("Third");
    root.append(list);
    input.element.value = "Retained";
    input.element.focus();
    list.setProps({ markers: true, density: "compact" });
    const updated = [
      list.element.tagName,
      list.element.getAttribute("role"),
      getComputedStyle(list.element).listStyleType,
      getComputedStyle(list.element).gap,
      root.shadowRoot!.activeElement === input.element,
      input.element.value
    ];
    first.dispose();
    third.detach();
    const count = list.element.children.length;
    root.dispose();
    const state = [...updated, count, first.disposed, second.disposed, input.disposed, third.disposed];
    third.dispose();
    return state;
  });
  expect(result).toEqual(["OL", "list", "decimal", "4px", true, "Retained", 1, true, true, true, false]);
});

test("manages table rows and cells without replacing retained content", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createTable, createElement } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const table = createTable([{ label: "Name" }, { label: "Amount", align: "end" }], { label: "Items" });
    const input = createElement("input");
    const first = table.addRow(["First", 12]);
    const second = table.addRow([input, 24]);
    root.append(table);
    input.element.value = "Retained";
    input.element.focus();
    table.setProps({ density: "compact" });
    second.cells[1]!.update({ text: "30" });
    let rejected = false;
    try { table.addRow(["Invalid"]); } catch { rejected = true; }
    const state = [
      table.element.getAttribute("aria-label"),
      table.element.tHead!.rows[0]!.cells[0]!.scope,
      getComputedStyle(second.cells[1]!.element).textAlign,
      getComputedStyle(second.cells[1]!.element).padding,
      root.shadowRoot!.activeElement === input.element,
      input.element.value,
      second.cells[1]!.element.textContent,
      rejected
    ];
    first.dispose();
    const count = table.element.tBodies[0]!.rows.length;
    root.dispose();
    return [...state, count, first.disposed, second.disposed, input.disposed];
  });
  expect(result).toEqual(["Items", "col", "end", "4px 8px", true, "Retained", "30", true, 1, true, true, true]);
});

test("navigates a tree and restores focus when a branch closes", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createTreeView } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const changes: string[] = [];
    const tree = createTreeView([
      { id: "src", label: "Source", icon: "folder", children: [{ id: "index", label: "index.ts", icon: "file-code" }] },
      { id: "readme", label: "README" }
    ], { onSelect: id => changes.push(id) });
    root.append(tree);
    Object.assign(globalThis, { treeTest: { root, tree, changes } });
  });
  const branch = page.getByRole("treeitem", { name: "Source", exact: true });
  const child = page.getByRole("treeitem", { name: "index.ts", exact: true });
  await branch.focus();
  await branch.press("ArrowRight");
  await expect(branch).toHaveAttribute("aria-expanded", "true");
  await branch.press("ArrowRight");
  await expect(child).toBeFocused();
  await child.press("Space");
  await expect(child).toHaveAttribute("aria-selected", "true");
  await page.evaluate(() => (globalThis as any).treeTest.tree.setProps({ expanded: [] }));
  await expect(branch).toBeFocused();
  await expect(child).toBeHidden();
  await branch.press("ArrowDown");
  await expect(page.getByRole("treeitem", { name: "README" })).toBeFocused();
  const result = await page.evaluate(() => {
    const { root, tree, changes } = (globalThis as any).treeTest;
    const state = [tree.props.selected, changes];
    root.dispose();
    return [...state, tree.disposed];
  });
  expect(result).toEqual(["index", ["index"], true]);
});

test("uses native button interaction states and releases shared scoped styles", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createButton, createStack } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const other = createRoot(document.body, { isolate: true });
    const group = createStack();
    let clicks = 0;
    const first = createButton({ label: "Save", icon: "check", onClick: () => clicks++ });
    const second = createButton({ label: "Cancel", variant: "secondary" });
    group.append(first).append(second);
    root.append(group);
    Object.assign(globalThis, { buttonTest: { root, other, group, first, second, clicks: () => clicks } });
  });
  const button = page.getByRole("button", { name: "Save" });
  await expect(button).toHaveCSS("background-color", "rgb(168, 79, 32)");
  await button.hover();
  await expect(button).toHaveCSS("background-color", "rgb(150, 68, 27)");
  await button.focus();
  await button.press("Enter");
  const result = await page.evaluate(() => {
    const { root, other, group, first, second, clicks } = (globalThis as any).buttonTest;
    const shared = root.shadowRoot.querySelectorAll("style").length;
    first.setProps({ disabled: true, label: "Saving" });
    first.element.click();
    const disabled = first.element.disabled && clicks() === 1;
    other.append(group);
    const transferred = [root.shadowRoot.querySelectorAll("style").length, other.shadowRoot.querySelectorAll("style").length];
    second.dispose();
    const retained = other.shadowRoot.querySelectorAll("style").length;
    first.dispose();
    const removed = other.shadowRoot.querySelectorAll("style").length;
    root.dispose();
    other.dispose();
    return [shared, disabled, ...transferred, retained, removed];
  });
  expect(result).toEqual([1, true, 0, 1, 1, 0]);
});

test("shares button styling with accessible icon-only controls", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createButton, createIconButton } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    let clicks = 0;
    const regular = createButton({ label: "Save" });
    const icon = createIconButton({ label: "Settings", icon: "settings", onClick: () => clicks++ });
    root.append(regular).append(icon);
    Object.assign(globalThis, { iconButtonTest: { root, icon, regular, clicks: () => clicks } });
  });
  const button = page.getByRole("button", { name: "Settings" });
  await expect(button).toHaveCSS("width", "36px");
  await expect(button).toHaveCSS("height", "36px");
  await expect(button).toHaveText("");
  await button.focus();
  await button.press("Space");
  const result = await page.evaluate(() => {
    const { root, icon, regular, clicks } = (globalThis as any).iconButtonTest;
    const original = icon.element;
    icon.setProps({ label: "Close", icon: "x", size: "large" });
    const state = [
      root.shadowRoot.querySelectorAll("style").length,
      icon.element === original,
      root.shadowRoot.activeElement === original,
      icon.element.getAttribute("aria-label"),
      icon.element.getBoundingClientRect().width,
      clicks()
    ];
    icon.setProps({ disabled: true });
    icon.element.click();
    regular.dispose();
    const retained = root.shadowRoot.querySelectorAll("style").length;
    icon.dispose();
    const released = root.shadowRoot.querySelectorAll("style").length;
    root.dispose();
    return [...state, clicks(), retained, released];
  });
  expect(result).toEqual([1, true, true, "Close", 44, 1, 1, 1, 0]);
});

test("preserves native input editing and synchronizes user changes without emitting programmatic events", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createInput } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const events: string[] = [];
    const input = createInput({
      label: "Project name",
      value: "abcd",
      onInput: value => events.push("input:" + value),
      onChange: value => events.push("change:" + value)
    });
    const number = createInput({ label: "Count", type: "number", value: "12" });
    root.append(input).append(number);
    Object.assign(globalThis, { inputTest: { root, input, number, events } });
  });
  const input = page.getByRole("textbox", { name: "Project name" });
  await input.focus();
  await page.evaluate(() => {
    const { input } = (globalThis as any).inputTest;
    input.element.setSelectionRange(2, 2);
    input.setProps({ placeholder: "Name", invalid: true });
  });
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.press("x");
  await expect(input).toHaveValue("abxcd");
  await page.getByRole("spinbutton", { name: "Count" }).focus();
  const result = await page.evaluate(() => {
    const { root, input, number, events } = (globalThis as any).inputTest;
    const userValue = input.props.value;
    input.setProps({ value: "Updated", invalid: false, readOnly: true });
    let rejected = false;
    try { number.setProps({ value: "invalid" }); } catch { rejected = true; }
    const state = [userValue, [...events], input.element.value, input.element.readOnly, number.element.value, rejected, root.shadowRoot.querySelectorAll("style").length];
    root.dispose();
    return [...state, input.disposed, number.disposed];
  });
  expect(result).toEqual(["abxcd", ["input:abxcd", "change:abxcd"], "Updated", true, "12", true, 1, true, true]);
});

test("shares field styles and preserves multiline textarea editing", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createInput, createTextarea } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const input = createInput({ label: "Name" });
    const events: string[] = [];
    const area = createTextarea({
      label: "Description",
      value: "firstsecond",
      onInput: value => events.push("input:" + value),
      onChange: value => events.push("change:" + value)
    });
    root.append(input).append(area);
    Object.assign(globalThis, { textareaTest: { root, input, area, events } });
  });
  const area = page.getByRole("textbox", { name: "Description" });
  await area.focus();
  await page.evaluate(() => {
    const { area } = (globalThis as any).textareaTest;
    area.element.setSelectionRange(5, 5);
    area.setProps({ rows: 6, resize: "none" });
  });
  await area.press("Enter");
  await expect(area).toHaveValue("first\nsecond");
  await page.getByRole("textbox", { name: "Name" }).focus();
  const result = await page.evaluate(() => {
    const { root, input, area, events } = (globalThis as any).textareaTest;
    const userValue = area.props.value;
    area.setProps({ value: "Updated\ntext", readOnly: true });
    const state = [userValue, [...events], area.element.value, area.element.rows, getComputedStyle(area.element).resize, root.shadowRoot.querySelectorAll("style").length];
    input.dispose();
    const retained = root.shadowRoot.querySelectorAll("style").length;
    area.dispose();
    const released = root.shadowRoot.querySelectorAll("style").length;
    root.dispose();
    return [...state, retained, released];
  });
  expect(result).toEqual(["first\nsecond", ["input:first\nsecond", "change:first\nsecond"], "Updated\ntext", 6, "none", 1, 1, 0]);
});

test("toggles switch state through native activation and suppresses disabled changes", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createToggle } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const changes: boolean[] = [];
    const toggle = createToggle({ label: "Notifications", onChange: checked => changes.push(checked) });
    root.append(toggle);
    Object.assign(globalThis, { toggleTest: { root, toggle, changes } });
  });
  const toggle = page.getByRole("switch", { name: "Notifications" });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.focus();
  await toggle.press("Space");
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  const result = await page.evaluate(() => {
    const { root, toggle, changes } = (globalThis as any).toggleTest;
    toggle.setProps({ checked: true, disabled: true });
    toggle.element.click();
    const state = [toggle.props.checked, toggle.element.disabled, toggle.element.getAttribute("aria-checked"), [...changes]];
    root.dispose();
    return [...state, toggle.disposed, root.shadowRoot.querySelectorAll("style").length];
  });
  expect(result).toEqual([true, true, "true", [true, false], true, 0]);
});

test("preserves native checkbox activation, mixed state and form submission", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createElement, createCheckbox } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const form = createElement("form");
    const changes: boolean[] = [];
    const checkbox = createCheckbox({ label: "Include archived", name: "archived", value: "yes", indeterminate: true, required: true, onChange: checked => changes.push(checked) });
    form.append(checkbox);
    root.append(form);
    Object.assign(globalThis, { checkboxTest: { root, form, checkbox, changes } });
  });
  const checkbox = page.getByRole("checkbox", { name: "Include archived" });
  await expect(checkbox).toHaveJSProperty("indeterminate", true);
  await checkbox.focus();
  await checkbox.press("Space");
  await expect(checkbox).toBeChecked();
  await expect(checkbox).toHaveJSProperty("indeterminate", false);
  const result = await page.evaluate(() => {
    const { root, form, checkbox, changes } = (globalThis as any).checkboxTest;
    const state = [checkbox.props.checked, checkbox.props.indeterminate, new FormData(form.element).get("archived"), form.element.checkValidity()];
    checkbox.setProps({ checked: false });
    const invalid = !form.element.checkValidity();
    checkbox.setProps({ checked: true, disabled: true });
    checkbox.element.click();
    const disabled = new FormData(form.element).has("archived");
    root.dispose();
    return [...state, invalid, disabled, changes, checkbox.disposed];
  });
  expect(result).toEqual([true, false, "yes", true, true, false, [true], true]);
});

test("maintains independent radio groups with native keyboard selection and form values", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createElement, createRadioGroup } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const form = createElement("form");
    const changes: string[] = [];
    const group = createRadioGroup([
      { value: "small", label: "Small" },
      { value: "medium", label: "Medium" },
      { value: "large", label: "Large", disabled: true }
    ], { label: "Text size", name: "size", value: "small", required: true, onChange: value => changes.push(value) });
    const other = createRadioGroup([{ value: "a", label: "A" }], { label: "Other", value: "a" });
    form.append(group).append(other);
    root.append(form);
    Object.assign(globalThis, { radioTest: { root, form, group, other, changes } });
  });
  const small = page.getByRole("radio", { name: "Small", exact: true });
  const medium = page.getByRole("radio", { name: "Medium", exact: true });
  await small.focus();
  await small.press("ArrowDown");
  await expect(medium).toBeChecked();
  await expect(small).not.toBeChecked();
  await expect(page.getByRole("radio", { name: "Large", exact: true })).toBeDisabled();
  await expect(page.getByRole("radio", { name: "A", exact: true })).toBeChecked();
  const result = await page.evaluate(() => {
    const { root, form, group, other, changes } = (globalThis as any).radioTest;
    const selected = [group.props.value, new FormData(form.element).get("size"), other.props.value];
    group.setProps({ value: null });
    const invalid = !form.element.checkValidity();
    group.setProps({ value: "small", disabled: true, orientation: "horizontal" });
    const excluded = !new FormData(form.element).has("size");
    root.dispose();
    return [...selected, invalid, excluded, changes, group.disposed];
  });
  expect(result).toEqual(["medium", "medium", "a", true, true, ["medium"], true]);
});

test("maintains native slider values, steps, callbacks and form participation", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createElement, createSlider } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const form = createElement("form");
    const events: string[] = [];
    const slider = createSlider({
      label: "Volume", min: 0, max: 100, value: 40, step: 5, name: "volume",
      onInput: value => events.push("input:" + value),
      onChange: value => events.push("change:" + value)
    });
    form.append(slider);
    root.append(form);
    Object.assign(globalThis, { sliderTest: { root, form, slider, events } });
  });
  const slider = page.getByRole("slider", { name: "Volume" });
  await slider.focus();
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("45");
  const result = await page.evaluate(() => {
    const { root, form, slider, events } = (globalThis as any).sliderTest;
    const initial = [slider.props.value, new FormData(form.element).get("volume"), [...events]];
    slider.setProps({ min: -20, max: 20, step: 2, value: 0 });
    const position = slider.element.style.getPropertyValue("--ui-slider-position");
    let rejected = false;
    try { slider.setProps({ value: 3 }); } catch { rejected = true; }
    const updated = [slider.element.valueAsNumber, position, rejected, [...events]];
    slider.setProps({ disabled: true });
    const excluded = !new FormData(form.element).has("volume");
    root.dispose();
    return [...initial, ...updated, excluded, slider.disposed];
  });
  expect(result[0]).toBe(45);
  expect(result[1]).toBe("45");
  expect(result[2]).toEqual(["input:45", "change:45"]);
  expect(result[3]).toBe(0);
  expect(result[4]).toContain("50%");
  expect(result.slice(5)).toEqual([true, ["input:45", "change:45"], true, true]);
});

test("preserves native select values, disabled options and form validation", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createElement, createInput, createSelect } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const form = createElement("form");
    const changes: (string | null)[] = [];
    const input = createInput({ label: "Name" });
    const select = createSelect([
      { value: "daily", label: "Daily" },
      { value: "weekly", label: "Weekly" },
      { value: "monthly", label: "Monthly", disabled: true }
    ], { label: "Frequency", name: "frequency", required: true, onChange: value => changes.push(value) });
    form.append(input).append(select);
    root.append(form);
    Object.assign(globalThis, { selectTest: { root, form, input, select, changes } });
  });
  const select = page.getByRole("combobox", { name: "Frequency" });
  await expect(select).toHaveValue("");
  await expect(select.locator('option[value="monthly"]')).toBeDisabled();
  await select.selectOption("weekly");
  await expect(select).toHaveValue("weekly");
  const result = await page.evaluate(() => {
    const { root, form, input, select, changes } = (globalThis as any).selectTest;
    const initial = [select.props.value, new FormData(form.element).get("frequency"), form.element.checkValidity()];
    select.setProps({ value: null, invalid: true });
    const invalid = !form.element.checkValidity();
    let rejected = false;
    try { select.setProps({ value: "unknown" }); } catch { rejected = true; }
    const state = [select.element.value, select.element.getAttribute("aria-invalid"), rejected, [...changes], root.shadowRoot.querySelectorAll("style").length];
    input.dispose();
    const retained = root.shadowRoot.querySelectorAll("style").length;
    select.dispose();
    const released = root.shadowRoot.querySelectorAll("style").length;
    root.dispose();
    return [...initial, invalid, ...state, retained, released];
  });
  expect(result).toEqual(["weekly", "weekly", true, true, "", "true", true, ["weekly"], 1, 1, 0]);
});

test("filters combobox results, commits keyboard selection and restores the selected label on dismissal", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createCombobox } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const changes: (string | null)[] = [];
    const combo = createCombobox(root, [
      { value: "apple", label: "Apple" },
      { value: "banana", label: "Banana" },
      { value: "apricot", label: "Apricot", disabled: true }
    ], { label: "Fruit", value: "banana", onChange: value => changes.push(value) });
    root.append(combo);
    Object.assign(globalThis, { comboTest: { root, combo, changes } });
  });
  const combo = page.getByRole("combobox", { name: "Fruit" });
  await combo.fill("ap");
  await expect(combo).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("option", { name: "Banana" })).toHaveCount(0);
  await expect(page.getByRole("option", { name: "Apricot" })).toHaveAttribute("aria-disabled", "true");
  await combo.press("ArrowDown");
  await combo.press("Enter");
  await expect(combo).toHaveValue("Apple");
  await expect(combo).toHaveAttribute("aria-expanded", "false");
  await combo.fill("missing");
  await expect(page.getByRole("status")).toHaveText("No matching options");
  await combo.press("Escape");
  await expect(combo).toHaveValue("Apple");
  const result = await page.evaluate(() => {
    const { root, combo, changes } = (globalThis as any).comboTest;
    const selected = combo.props.value;
    combo.setProps({ value: null });
    const cleared = combo.element.value;
    combo.dispose();
    const panels = root.shadowRoot.querySelectorAll("[data-ui-combobox-results]").length;
    root.dispose();
    return [selected, cleared, [...changes], panels, combo.disposed];
  });
  expect(result).toEqual(["apple", "", ["apple"], 0, true]);
});

test("retains tab panel contents and navigates enabled tabs with focus preservation", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createInput, createTabs } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const changes: string[] = [];
    const tabs = createTabs([
      { id: "overview", label: "Overview" },
      { id: "disabled", label: "Unavailable", disabled: true },
      { id: "settings", label: "Settings" }
    ], { label: "Workspace", onChange: id => changes.push(id) });
    const input = createInput({ label: "Name", value: "Original" });
    tabs.getContent("overview").append(input);
    root.append(tabs);
    Object.assign(globalThis, { tabsTest: { root, tabs, input, changes } });
  });
  const overview = page.getByRole("tab", { name: "Overview" });
  const settings = page.getByRole("tab", { name: "Settings" });
  await page.getByRole("textbox", { name: "Name" }).fill("Retained");
  await overview.focus();
  await overview.press("ArrowRight");
  await expect(settings).toHaveAttribute("aria-selected", "true");
  await expect(settings).toBeFocused();
  await expect(page.getByRole("tabpanel", { name: "Overview" })).toHaveCount(0);
  await settings.click();
  await settings.press("Home");
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Retained");
  await page.getByRole("textbox", { name: "Name" }).focus();
  const result = await page.evaluate(() => {
    const { root, tabs, input, changes } = (globalThis as any).tabsTest;
    tabs.setProps({ selected: "settings" });
    const focused = root.shadowRoot.activeElement?.textContent;
    let rejected = false;
    try { tabs.setProps({ selected: "disabled" }); } catch { rejected = true; }
    const state = [tabs.props.selected, focused, rejected, input.element.value, [...changes]];
    root.dispose();
    return [...state, input.disposed];
  });
  expect(result).toEqual(["settings", "Settings", true, "Retained", ["settings", "overview"], true]);
});

test("keeps segmented selection native and independent from ordinary radio groups", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createRadioGroup, createSegmentedControl } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const changes: string[] = [];
    const segments = createSegmentedControl([
      { value: "list", label: "List" },
      { value: "disabled", label: "Unavailable", disabled: true },
      { value: "grid", label: "Grid" }
    ], { label: "View", onChange: value => changes.push(value) });
    const radio = createRadioGroup([{ value: "a", label: "A" }], { label: "Other", value: "a" });
    root.append(segments).append(radio);
    Object.assign(globalThis, { segmentTest: { root, segments, radio, changes } });
  });
  const list = page.getByRole("radio", { name: "List", exact: true });
  const grid = page.getByRole("radio", { name: "Grid", exact: true });
  await expect(list).toBeChecked();
  await list.focus();
  await list.press("ArrowRight");
  await expect(grid).toBeChecked();
  await expect(page.getByRole("radio", { name: "A", exact: true })).toBeChecked();
  await list.click();
  await expect(list).toBeChecked();
  const result = await page.evaluate(() => {
    const { root, segments, radio, changes } = (globalThis as any).segmentTest;
    segments.setProps({ value: "grid", disabled: true });
    const state = [segments.props.value, segments.element.disabled, radio.props.value, [...changes], segments.element.hasAttribute("data-ui-segmented"), root.shadowRoot.querySelectorAll("style").length];
    root.dispose();
    return [...state, segments.disposed];
  });
  expect(result).toEqual(["grid", true, "a", ["grid", "list"], true, 2, true]);
});

test("renders a semantic breadcrumb and replaces its path without remounting the landmark", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createBreadcrumb } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const breadcrumb = createBreadcrumb([
      { label: "Home", href: "/" },
      { label: "Projects", href: "/projects" },
      { label: "Website", href: "/projects/website" }
    ]);
    root.append(breadcrumb);
    Object.assign(globalThis, { breadcrumbTest: { root, breadcrumb } });
  });
  const nav = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/projects");
  await expect(nav.getByText("Website")).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Website" })).toHaveCount(0);
  const result = await page.evaluate(() => {
    const { root, breadcrumb } = (globalThis as any).breadcrumbTest;
    const element = breadcrumb.element;
    const home = element.querySelector("a");
    breadcrumb.setProps({ label: "Location" });
    const retained = element.querySelector("a") === home;
    breadcrumb.setProps({ items: [{ label: "Home", href: "/" }, { label: "Settings" }] });
    let rejected = false;
    try { breadcrumb.setProps({ items: [{ label: "" }] }); } catch { rejected = true; }
    const state = [breadcrumb.element === element, retained, !home.isConnected, element.querySelector("[aria-current]")?.textContent, element.querySelectorAll("li").length, rejected];
    root.dispose();
    return [...state, breadcrumb.disposed];
  });
  expect(result).toEqual([true, true, true, "Settings", 2, true, true]);
});

test("bounds pagination controls and preserves focus across compact page windows", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createPagination } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const changes: number[] = [];
    const pagination = createPagination({ pageCount: 1000000, page: 1, onChange: value => changes.push(value) });
    root.append(pagination);
    Object.assign(globalThis, { paginationTest: { root, pagination, changes } });
  });
  const nav = page.getByRole("navigation", { name: "Pagination" });
  await expect(nav.getByRole("button", { name: "Previous page" })).toBeDisabled();
  await expect(nav.getByRole("button", { name: "Page 1", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("button", { name: "Page 5", exact: true }).click();
  await expect(nav.getByRole("button", { name: "Page 5", exact: true })).toBeFocused();
  await expect(nav.getByRole("button", { name: "Page 5", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("button", { name: "Next page" }).click();
  await expect(nav.getByRole("button", { name: "Next page" })).toBeFocused();
  await expect(nav.getByRole("button", { name: "Page 6", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("button")).toHaveCount(7);
  const result = await page.evaluate(() => {
    const { root, pagination, changes } = (globalThis as any).paginationTest;
    pagination.setProps({ page: 3, pageCount: 3 });
    const next = pagination.element.querySelector('[aria-label="Next page"]');
    const boundary = next.disabled;
    let rejected = false;
    try { pagination.setProps({ page: 4 }); } catch { rejected = true; }
    const state = [pagination.props.page, boundary, rejected, [...changes], pagination.element.querySelectorAll("button").length];
    root.dispose();
    return [...state, pagination.disposed];
  });
  expect(result).toEqual([3, true, true, [5, 6], 5, true]);
});

test("opens and dismisses a managed popover while preserving content and trigger ownership", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createButton, createInput, createPopover } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const trigger = createButton({ label: "Filters" });
    const outside = createButton({ label: "Outside" });
    root.append(trigger).append(outside);
    const changes: boolean[] = [];
    const popover = createPopover(root, trigger, { label: "Filter settings", onOpenChange: open => changes.push(open) });
    const input = createInput({ label: "Search" });
    popover.append(input);
    Object.assign(globalThis, { popoverTest: { root, trigger, popover, input, changes } });
  });
  const trigger = page.getByRole("button", { name: "Filters", exact: true });
  const panel = page.getByRole("dialog", { name: "Filter settings" });
  await trigger.click({ timeout: 5000 });
  await expect(panel).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeFocused();
  await panel.getByRole("textbox", { name: "Search" }).fill("Retained", { timeout: 5000 });
  await panel.getByRole("textbox", { name: "Search" }).press("Escape", { timeout: 5000 });
  await expect(panel).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(panel.getByRole("textbox", { name: "Search" })).toHaveValue("Retained");
  await page.getByRole("button", { name: "Outside", exact: true }).click({ timeout: 5000 });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  const result = await page.evaluate(() => {
    const { root, trigger, popover, input, changes } = (globalThis as any).popoverTest;
    popover.open();
    const opened = popover.isOpen;
    popover.close();
    const closed = !popover.isOpen;
    trigger.dispose();
    const state = [opened, closed, [...changes], popover.disposed, input.disposed, root.shadowRoot.querySelectorAll("[popover]").length];
    root.dispose();
    return state;
  });
  expect(result).toEqual([true, true, [true, false, true, false], true, true, 0]);
});

test("opens a context menu at the pointer and supports keyboard actions and managed dismissal", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createButton, createContextMenu } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const target = createButton({ label: "File" });
    const outside = createButton({ label: "Outside" });
    root.append(target).append(outside);
    const selected: string[] = [];
    const menu = createContextMenu(root, target, [
      { id: "rename", label: "Rename", icon: "pencil" },
      { id: "delete", label: "Delete", disabled: true },
      { id: "copy", label: "Copy", icon: "copy" }
    ], { label: "File actions", onSelect: id => selected.push(id) });
    Object.assign(globalThis, { contextMenuTest: { root, target, menu, selected } });
  });
  const target = page.getByRole("button", { name: "File", exact: true });
  const menu = page.getByRole("menu", { name: "File actions" });
  await target.click({ button: "right" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Rename" })).toBeFocused();
  await expect(menu.getByRole("menuitem", { name: "Delete" })).toBeDisabled();
  await menu.getByRole("menuitem", { name: "Rename" }).press("ArrowDown");
  await expect(menu.getByRole("menuitem", { name: "Copy" })).toBeFocused();
  await menu.getByRole("menuitem", { name: "Copy" }).press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(target).toBeFocused();
  await target.press("Shift+F10");
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: "Rename" }).press("Escape");
  await expect(target).toHaveAttribute("aria-expanded", "false");
  const result = await page.evaluate(() => {
    const { root, target, menu, selected } = (globalThis as any).contextMenuTest;
    menu.open({ x: 100, y: 100 });
    const bounds = menu.element.getBoundingClientRect();
    const outer = menu.element.parentElement.getBoundingClientRect();
    const positioned = Math.abs(bounds.x - 100) <= 1 && Math.abs(bounds.y - 106) <= 1;
    menu.dispose();
    const state = { positioned, bounds: [bounds.x, bounds.y], outer: [outer.x, outer.y], selected: [...selected], targetDisposed: target.disposed, hasPopup: target.element.hasAttribute("aria-haspopup"), remaining: root.shadowRoot.querySelectorAll("[popover]").length };
    root.dispose();
    return state;
  });
  expect(result, `Menu bounds: ${result.bounds}; overlay bounds: ${result.outer}`).toMatchObject({ positioned: true, selected: ["copy"], targetDisposed: false, hasPopup: false, remaining: 0 });
});

test("preserves native dialog modality, dismissals, content and focus restoration", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createButton, createInput, createDialog } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const trigger = createButton({ label: "Rename" });
    root.append(trigger);
    const reasons: string[] = [];
    const dialog = createDialog(root, {
      title: "Rename project", description: "Enter a name", onClose: reason => reasons.push(reason)
    });
    const input = createInput({ label: "Project name", value: "Original" });
    dialog.content.append(input);
    dialog.actions.append(createButton({ label: "Save", onClick: () => dialog.close() }));
    trigger.setProps({ onClick: () => dialog.open() });
    Object.assign(globalThis, { dialogTest: { root, trigger, dialog, input, reasons } });
  });
  const trigger = page.getByRole("button", { name: "Rename", exact: true });
  const dialog = page.getByRole("dialog", { name: "Rename project" });
  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription("Enter a name");
  await dialog.getByRole("textbox", { name: "Project name" }).fill("Retained");
  const modal = await page.evaluate(() => {
    const { dialog, trigger } = (globalThis as any).dialogTest;
    trigger.element.focus();
    return dialog.element.matches(":modal") && dialog.element.contains(dialog.element.getRootNode().activeElement);
  });
  expect(modal).toBe(true);
  await page.mouse.click(1, 1);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("textbox", { name: "Project name" }).press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog.getByRole("textbox", { name: "Project name" })).toHaveValue("Retained");
  await page.evaluate(() => (globalThis as any).dialogTest.dialog.setProps({ dismissOnOutside: true }));
  await page.mouse.click(1, 1);
  await expect(dialog).toHaveCount(0);
  await trigger.click();
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  await expect(trigger).toBeFocused();
  const result = await page.evaluate(() => {
    const { root, dialog, input, reasons } = (globalThis as any).dialogTest;
    dialog.open();
    const opened = dialog.isOpen;
    dialog.close();
    const closed = !dialog.isOpen;
    dialog.dispose();
    const state = [opened, closed, [...reasons], dialog.disposed, input.disposed];
    root.dispose();
    return state;
  });
  expect(result).toEqual([true, true, ["escape", "outside", "button"], true, true]);
});

test("shows accessible tooltips on hover and focus without stealing focus and cleans up pending activation", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createButton, createElement, createTooltip } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const existing = createElement("span", { text: "Existing description", attributes: { id: "existing-description" } });
    const target = createButton({ label: "Refresh" });
    target.update({ attributes: { "aria-describedby": "existing-description" } });
    const outside = createButton({ label: "Outside" });
    root.append(existing).append(target).append(outside);
    const tooltip = createTooltip(root, target, { text: "Refresh results", delay: 20, placement: "bottom" });
    Object.assign(globalThis, { tooltipTest: { root, target, tooltip } });
  });
  const target = page.getByRole("button", { name: "Refresh", exact: true });
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toHaveCount(0);
  await target.hover();
  await expect(tooltip).toBeVisible();
  await tooltip.hover();
  await expect(tooltip).toBeVisible();
  await page.getByRole("button", { name: "Outside", exact: true }).hover();
  await expect(tooltip).toHaveCount(0);
  await target.focus();
  await expect(tooltip).toBeVisible();
  await expect(target).toBeFocused();
  await expect(target).toHaveAccessibleDescription("Existing description Refresh results");
  await target.press("Escape");
  await expect(tooltip).toHaveCount(0);
  await expect(target).toBeFocused();
  const result = await page.evaluate(() => {
    const { root, target, tooltip } = (globalThis as any).tooltipTest;
    tooltip.dispose();
    const state = [target.element.getAttribute("aria-describedby"), target.disposed, tooltip.disposed, root.shadowRoot.querySelectorAll("[popover]").length];
    root.dispose();
    return state;
  });
  expect(result).toEqual(["existing-description", false, true, 0]);
});

test("positions drawers at viewport edges and shares modal focus and dismissal behavior", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createButton, createDrawer } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const trigger = createButton({ label: "Settings" });
    root.append(trigger);
    const reasons: string[] = [];
    const drawer = createDrawer(root, { title: "Project settings", onClose: reason => reasons.push(reason) });
    drawer.content.append(createButton({ label: "Apply" }));
    trigger.setProps({ onClick: () => drawer.open() });
    Object.assign(globalThis, { drawerTest: { root, trigger, drawer, reasons } });
  });
  const trigger = page.getByRole("button", { name: "Settings", exact: true });
  const drawer = page.getByRole("dialog", { name: "Project settings" });
  await trigger.click();
  await expect(drawer).toBeVisible();
  const geometry = await page.evaluate(() => {
    const { drawer } = (globalThis as any).drawerTest;
    const bounds = drawer.element.getBoundingClientRect();
    return [Math.abs(bounds.right - innerWidth) < 1, Math.abs(bounds.top) < 1, Math.abs(bounds.bottom - innerHeight) < 1, drawer.element.matches(":modal")];
  });
  expect(geometry).toEqual([true, true, true, true]);
  await page.mouse.click(1, 1);
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await drawer.getByRole("button", { name: "Close drawer" }).click();
  await expect(trigger).toBeFocused();
  const result = await page.evaluate(() => {
    const { createDrawer } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const { root, drawer, reasons } = (globalThis as any).drawerTest;
    const bottom = createDrawer(root, { title: "Options", edge: "bottom" });
    bottom.open();
    const bounds = bottom.element.getBoundingClientRect();
    const aligned = Math.abs(bounds.bottom - innerHeight) < 1 && Math.abs(bounds.width - innerWidth) < 1;
    bottom.dispose();
    drawer.dispose();
    const state = [aligned, [...reasons], drawer.disposed, root.shadowRoot.querySelectorAll("dialog").length];
    root.dispose();
    return state;
  });
  expect(result).toEqual([true, ["outside", "button"], true, 0]);
});

test("switches native progress between determinate and indeterminate states without remounting", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createProgressBar } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const progress = createProgressBar({ label: "Upload", value: 25, max: 50 });
    root.append(progress);
    Object.assign(globalThis, { progressTest: { root, progress } });
  });
  const progress = page.getByRole("progressbar", { name: "Upload" });
  await expect(progress).toHaveAttribute("value", "25");
  const result = await page.evaluate(() => {
    const { root, progress } = (globalThis as any).progressTest;
    const element = progress.element;
    const initial = element.position;
    progress.setProps({ value: null });
    const indefinite = element.matches(":indeterminate") && !element.hasAttribute("value");
    progress.setProps({ max: 10, value: 10, size: "large" });
    let rejected = false;
    try { progress.setProps({ value: 11 }); } catch { rejected = true; }
    const state = [initial, indefinite, element === progress.element, element.position, element.value, rejected, getComputedStyle(element).height];
    root.dispose();
    return [...state, progress.disposed];
  });
  expect(result).toEqual([0.5, true, true, 1, 10, true, "8px", true]);
});

test("updates spinner semantics and sizing and honors reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    const { createRoot, createSpinner } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const spinner = createSpinner({ label: "Loading results" });
    root.append(spinner);
    Object.assign(globalThis, { spinnerTest: { root, spinner } });
  });
  const spinner = page.getByRole("progressbar", { name: "Loading results" });
  await expect(spinner).toBeVisible();
  await expect(spinner).not.toHaveAttribute("aria-valuenow", /.+/);
  const result = await page.evaluate(() => {
    const { root, spinner } = (globalThis as any).spinnerTest;
    const element = spinner.element;
    const initial = getComputedStyle(element).width;
    const animation = getComputedStyle(element, "::before").animationName;
    spinner.setProps({ label: "", size: "large", tone: "inherit" });
    let rejected = false;
    try { spinner.setProps({ size: "invalid" }); } catch { rejected = true; }
    const state = [initial, animation, element === spinner.element, getComputedStyle(element).width, element.getAttribute("aria-hidden"), element.hasAttribute("role"), rejected];
    root.dispose();
    return [...state, spinner.disposed];
  });
  expect(result).toEqual(["20px", "none", true, "28px", "true", false, true, true]);
});

test("dismisses notifications and pauses optional expiration during interaction", async ({ page }) => {
  await page.clock.install();
  await page.evaluate(() => {
    const { createRoot, createNotification } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const reasons: string[] = [];
    const persistent = createNotification(root, { title: "Saved", tone: "success", onDismiss: reason => reasons.push(reason) });
    const timed = createNotification(root, { title: "Updated", duration: 1000, onDismiss: reason => reasons.push(reason) });
    timed.element.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    Object.assign(globalThis, { notificationTest: { root, persistent, timed, reasons } });
  });
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await page.clock.runFor(1500);
  await expect(page.getByRole("status").filter({ hasText: "Updated" })).toBeVisible();
  await page.evaluate(() => {
    const { timed } = (globalThis as any).notificationTest;
    timed.element.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
  });
  await page.clock.runFor(1100);
  await expect(page.getByRole("status").filter({ hasText: "Updated" })).toHaveCount(0);
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  const result = await page.evaluate(() => {
    const { root, persistent, timed, reasons } = (globalThis as any).notificationTest;
    const state = [persistent.disposed, timed.disposed, [...reasons], root.shadowRoot.querySelectorAll("[data-ui-notification]").length];
    root.dispose();
    return state;
  });
  expect(result).toEqual([true, true, ["timeout", "button"], 0]);
});

test("composes skeleton placeholders with layout sizing and updates their shape without remounting", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const result = await page.evaluate(() => {
    const { createRoot, createSkeleton, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const skeleton = createSkeleton();
    root.append(skeleton);
    const element = skeleton.element;
    const initial = getComputedStyle(element).height;
    const animation = getComputedStyle(element).animationName;
    skeleton.setProps({ shape: "circle" });
    const circle = getComputedStyle(element);
    const dimensions = [circle.width, circle.height];
    setLayoutSize(skeleton, { width: 32, height: 32 });
    skeleton.setProps({ animated: false });
    let rejected = false;
    try { skeleton.setProps({ shape: "invalid" as never }); } catch { rejected = true; }
    const state = [initial, animation, ...dimensions, element === skeleton.element, getComputedStyle(element).width, getComputedStyle(element).height, element.getAttribute("aria-hidden"), element.hasAttribute("data-animated"), rejected];
    root.dispose();
    return [...state, skeleton.disposed];
  });
  expect(result).toEqual(["12px", "none", "40px", "40px", true, "32px", "32px", "true", false, true, true]);
});

test("composes fields, tabs, toolbar and tooltip without competing state or keyboard ownership", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, applyTheme, createPanel, createToolbar, createButton, createTabs, createInput, createTextarea, createTooltip, createStack, createNotification } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    applyTheme(root);
    const panel = createPanel({ title: "Project settings" });
    const toolbar = createToolbar({ label: "Project actions" });
    const save = createButton({ label: "Save" });
    const tabs = createTabs([{ id: "general", label: "General" }, { id: "advanced", label: "Advanced" }]);
    const fields = createStack({ gap: 8 });
    const name = createInput({ label: "Project name" });
    const description = createTextarea({ label: "Description" });
    fields.append(name).append(description);
    tabs.getContent("general").append(fields);
    toolbar.leading.append(save).append(tabs);
    panel.content.append(toolbar);
    root.append(panel);
    const tooltip = createTooltip(root, save, { text: "Save settings", delay: 0, placement: "bottom" });
    save.setProps({ onClick: () => createNotification(panel.content, { title: "Saved", tone: "success" }) });
    Object.assign(globalThis, { compositionTest: { root, panel, toolbar, tabs, name, description, tooltip } });
  });
  const general = page.getByRole("tab", { name: "General" });
  const advanced = page.getByRole("tab", { name: "Advanced" });
  await expect(general).toHaveAttribute("tabindex", "0");
  await expect(advanced).toHaveAttribute("tabindex", "-1");
  const name = page.getByRole("textbox", { name: "Project name" });
  const description = page.getByRole("textbox", { name: "Description" });
  await name.fill("Edited name");
  await description.fill("Edited description");
  await general.focus();
  await general.press("ArrowRight");
  await expect(advanced).toBeFocused();
  await expect(advanced).toHaveAttribute("tabindex", "0");
  await advanced.press("ArrowLeft");
  await expect(name).toHaveValue("Edited name");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.hover();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveCSS("color", "rgb(255, 247, 236)");
  await expect(tooltip).toHaveCSS("font-size", "12px");
  await save.click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  const result = await page.evaluate(() => {
    const { root, panel, toolbar, tabs, name, description, tooltip } = (globalThis as any).compositionTest;
    const state = [name.props.value, description.props.value, tabs.props.selected];
    root.dispose();
    return [...state, panel.disposed, toolbar.disposed, tabs.disposed, name.disposed, description.disposed, tooltip.disposed, root.shadowRoot.querySelectorAll("style").length];
  });
  expect(result).toEqual(["Edited name", "Edited description", "general", true, true, true, true, true, true, 0]);
});

test("adopts native content without replacing it and composes custom component ownership", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createElement, adoptElement, createComponent, createSurface, createText, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const host = document.createElement("section");
    document.body.append(host);
    const native = document.createElement("input");
    native.value = "Preserved";
    host.append(native);
    const adopted = adoptElement(native);
    const unmoved = native.parentElement === host;
    let duplicate = false;
    try { adoptElement(native); } catch { duplicate = true; }
    let containing = false;
    try { adoptElement(host); } catch { containing = true; }
    let bodyRejected = false;
    try { adoptElement(document.body); } catch { bodyRejected = true; }
    const root = createRoot(host, { isolate: true });
    const surface = createSurface();
    const wrapper = createElement("div");
    const text = createText({ text: "Initial" });
    wrapper.append(adopted).append(text);
    surface.append(wrapper);
    const custom = createComponent(wrapper, { value: "Initial" }, (_, props) => text.setProps({ text: props.value }));
    root.append(surface);
    custom.setProps({ value: "Updated" });
    setLayoutSize(adopted, { width: 180 });
    let changes = 0;
    let cleanup = 0;
    adopted.on("input", () => changes++);
    adopted.addCleanup(() => cleanup++);
    native.dispatchEvent(new Event("input"));
    const before = [unmoved, duplicate, containing, bodyRejected, adopted.element === native, native.value, native.style.width, text.element.textContent, native.getRootNode() === root.shadowRoot, changes];
    root.dispose();
    native.dispatchEvent(new Event("input"));
    const after = [adopted.disposed, custom.disposed, text.disposed, native.isConnected, host.isConnected, changes, cleanup];
    const readopted = adoptElement(native);
    const fresh = !readopted.disposed && readopted !== adopted;
    readopted.dispose();
    host.remove();
    return [...before, ...after, fresh];
  });
  expect(result).toEqual([true, true, true, true, true, "Preserved", "180px", "Updated", true, 1, true, true, true, false, true, 1, 1, true]);
});

test("uses the target document's constructors for anchored overlays and observed content", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createRoot, createCard, createButton, createContextMenu } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const frame = document.createElement("iframe");
    document.body.append(frame);
    const other = frame.contentDocument!;
    const view = frame.contentWindow!;
    const root = createRoot(other.body, { isolate: true });
    const originalObserver = view.ResizeObserver;
    const originalRect = view.DOMRect;
    const originalMutation = view.MutationObserver;
    let observers = 0;
    let rectangles = 0;
    let mutations = 0;
    view.ResizeObserver = class extends originalObserver {
      constructor(callback: ResizeObserverCallback) {
        super(callback);
        observers++;
      }
    };
    view.DOMRect = class extends originalRect {
      constructor(x?: number, y?: number, width?: number, height?: number) {
        super(x, y, width, height);
        rectangles++;
      }
    };
    view.MutationObserver = class extends originalMutation {
      constructor(callback: MutationCallback) {
        super(callback);
        mutations++;
      }
    };
    const card = createCard({ title: "Settings" }, other);
    const target = createButton({ label: "Actions" }, other);
    card.content.append(target);
    root.append(card);
    await Promise.resolve();
    const menu = createContextMenu(root, target, [{ id: "copy", label: "Copy" }], { label: "Actions" });
    menu.open({ x: 20, y: 20 });
    const state = [observers > 0, rectangles > 0, mutations > 0, menu.isOpen, menu.element.ownerDocument === other];
    root.dispose();
    frame.remove();
    return [...state, menu.disposed];
  });
  expect(result).toEqual([true, true, true, true, true, true]);
});

test("rejects unavailable optional native capabilities before attaching resources", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createElement, createOverlay, createTransition, bindPointerDrag } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const target = createElement("div");
    root.append(target);
    Object.defineProperty(target.element, "animate", { value: undefined });
    Object.defineProperty(target.element, "setPointerCapture", { value: undefined });
    const original = window.ResizeObserver;
    let transition = false;
    let pointer = false;
    let overlay = false;
    try { createTransition(target, [{ opacity: 0 }, { opacity: 1 }]); } catch { transition = true; }
    try { bindPointerDrag(target, { move() {} }); } catch { pointer = true; }
    try {
      Object.defineProperty(window, "ResizeObserver", { value: undefined, configurable: true, writable: true });
      try { createOverlay(root, target.element); } catch { overlay = true; }
    } finally {
      window.ResizeObserver = original;
    }
    const state = [transition, pointer, overlay, root.shadowRoot!.querySelectorAll("[popover]").length];
    root.dispose();
    return state;
  });
  expect(result).toEqual([true, true, true, 0]);
});

test("keeps independent roots active while disposing shared styles, overlays and timed feedback", async ({ page }) => {
  await page.clock.install();
  await page.evaluate(() => {
    const { createRoot, createButton, createPopover, createNotification, createElement } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const firstHost = document.createElement("section");
    const secondHost = document.createElement("section");
    firstHost.textContent = "First host";
    secondHost.textContent = "Second host";
    document.body.append(firstHost, secondHost);
    const first = createRoot(firstHost);
    const second = createRoot(secondHost);
    let expired = 0;
    let clicks = 0;
    const one = createButton({ label: "First" });
    const two = createButton({ label: "Second", onClick: () => clicks++ });
    first.append(one);
    second.append(two);
    const firstPopover = createPopover(first, one, { label: "First popover" });
    const secondPopover = createPopover(second, two, { label: "Second popover" });
    firstPopover.append(createElement("span", { text: "First content" }));
    secondPopover.append(createElement("span", { text: "Second content" }));
    secondPopover.open();
    firstPopover.open();
    const notice = createNotification(first, { title: "Temporary", duration: 1000, onDismiss: () => expired++ });
    const style = Array.from(document.head.querySelectorAll("style")).find(node => node.textContent?.includes("[data-ui-button]"));
    if (!style) throw new Error("Missing shared button stylesheet");
    first.dispose();
    first.dispose();
    Object.assign(globalThis, { lifecycleTest: { first, second, firstHost, secondHost, one, two, firstPopover, secondPopover, notice, style, expired: () => expired, clicks: () => clicks } });
  });
  await page.clock.runFor(1500);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Second", exact: true }).click();
  const result = await page.evaluate(() => {
    const { createRoot, createButton } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const { first, second, firstHost, secondHost, one, two, firstPopover, secondPopover, notice, style, expired, clicks } = (globalThis as any).lifecycleTest;
    const state = [first.disposed, one.disposed, firstPopover.disposed, notice.disposed, expired(), !first.host.isConnected, firstHost.textContent, !second.disposed, !two.disposed, style.isConnected, clicks()];
    second.dispose();
    state.push(secondPopover.disposed, !style.isConnected, secondHost.textContent, document.querySelectorAll("[popover]").length);
    for (let i = 0; i < 3; i++) {
      const root = createRoot(secondHost, { isolate: true });
      const button = createButton({ label: "Repeated mount" });
      root.append(button);
      root.dispose();
      if (!button.disposed || root.host.isConnected || root.shadowRoot!.querySelectorAll("style").length) throw new Error("Repeated mount leaked resources");
    }
    state.push(document.head.querySelectorAll("style").length);
    firstHost.remove();
    secondHost.remove();
    return state;
  });
  expect(result).toEqual([true, true, true, true, 0, true, "First host", true, true, true, 1, true, true, "Second host", 0, 0]);
});

test("rejects cross-document ownership transfers without moving or disposing the original element", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createButton } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const frame = document.createElement("iframe");
    document.body.append(frame);
    const first = createRoot(document.body);
    const second = createRoot(frame.contentDocument!.body);
    const button = createButton({ label: "Original" });
    first.append(button);
    let rejected = false;
    try { second.append(button); } catch { rejected = true; }
    const state = [rejected, button.element.ownerDocument === document, first.container.contains(button.element), !second.container.contains(button.element)];
    second.dispose();
    state.push(!button.disposed);
    first.dispose();
    state.push(button.disposed);
    frame.remove();
    return state;
  });
  expect(result).toEqual([true, true, true, true, true, true]);
});

test("positions overlays against the layout viewport in standards and quirks documents", async ({ page }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createElement, createOverlay } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    return ["CSS1Compat", "BackCompat"].map(mode => {
      const frame = document.createElement("iframe");
      frame.style.cssText = "width:400px;height:300px;border:0";
      document.body.append(frame);
      const doc = frame.contentDocument!;
      doc.open();
      doc.write((mode === "CSS1Compat" ? "<!doctype html>" : "") + "<html><body></body></html>");
      doc.close();
      const root = createRoot(doc.body, { isolate: true });
      const anchor = createElement("button", { text: "Anchor", styles: { position: "fixed", left: "100px", top: "80px", width: "60px", height: "30px", "box-sizing": "border-box" } }, doc);
      root.append(anchor);
      const overlay = createOverlay(root, anchor.element);
      const content = createElement("div", { styles: { width: "140px", height: "96px" } }, doc);
      overlay.content.append(content);
      overlay.open();
      const bounds = content.element.getBoundingClientRect();
      const state = { mode: doc.compatMode, x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, maxHeight: overlay.content.element.style.maxHeight };
      root.dispose();
      frame.remove();
      return state;
    });
  });
  expect(result).toEqual([
    { mode: "CSS1Compat", x: 100, y: 116, width: 140, height: 96, maxHeight: "284px" },
    { mode: "BackCompat", x: 100, y: 116, width: 140, height: 96, maxHeight: "284px" }
  ]);
});

test.describe("responsive touch interfaces", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 } });

  test("adapts a composed interface to narrow and wide viewports with touch activation", async ({ page }) => {
    await page.evaluate(() => {
      const { createRoot, applyTheme, createPanel, createGrid, createCard, createButton, createToggle, createPopover, createDrawer, createText, setLayoutSize } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
      document.body.style.margin = "0";
      const root = createRoot(document.body, { isolate: true });
      applyTheme(root);
      const panel = createPanel({ title: "Project settings" });
      setLayoutSize(panel, { width: "100%" });
      const grid = createGrid({ minColumnWidth: 160, gap: 8, width: "100%" });
      const first = createCard({ title: "Preferences" });
      const second = createCard({ title: "Actions" });
      const toggle = createToggle({ label: "Notifications" });
      const trigger = createButton({ label: "Options", size: "large" });
      const drawerTrigger = createButton({ label: "Details", size: "large" });
      first.content.append(toggle);
      second.content.append(trigger).append(drawerTrigger);
      grid.append(first).append(second);
      panel.content.append(grid);
      root.append(panel);
      const popover = createPopover(root, trigger, { label: "Options panel" });
      popover.append(createText({ text: "Project options" }));
      const drawer = createDrawer(root, { title: "Project details", edge: "bottom" });
      drawer.content.append(createText({ text: "Project details content" }));
      drawerTrigger.setProps({ onClick: () => drawer.open() });
      Object.assign(globalThis, { responsiveTest: { root, panel, grid, first, second, popover, drawer } });
    });

    const geometry = () => page.evaluate(() => {
      const { panel, grid, first, second } = (globalThis as any).responsiveTest;
      const a = first.element.getBoundingClientRect();
      const b = second.element.getBoundingClientRect();
      const bounds = grid.element.getBoundingClientRect();
      return { singleColumn: b.top > a.top, fits: a.left >= bounds.left - 1 && b.right <= bounds.right + 1 && panel.element.getBoundingClientRect().right <= innerWidth + 1 };
    });

    expect(await geometry()).toEqual({ singleColumn: true, fits: true });
    await page.getByRole("switch", { name: "Notifications" }).tap();
    await expect(page.getByRole("switch", { name: "Notifications" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Options", exact: true }).tap();
    await expect(page.getByRole("dialog", { name: "Options panel" })).toBeVisible();
    expect(await page.evaluate(() => {
      const { popover } = (globalThis as any).responsiveTest;
      const bounds = popover.element.getBoundingClientRect();
      return bounds.left >= 0 && bounds.top >= 0 && bounds.right <= innerWidth + 1 && bounds.bottom <= innerHeight + 1;
    })).toBe(true);
    await page.evaluate(() => (globalThis as any).responsiveTest.popover.close());
    await page.getByRole("button", { name: "Details", exact: true }).tap();
    const drawer = page.getByRole("dialog", { name: "Project details" });
    await expect(drawer).toBeVisible();
    expect(await page.evaluate(() => {
      const { drawer } = (globalThis as any).responsiveTest;
      const bounds = drawer.element.getBoundingClientRect();
      return Math.abs(bounds.width - innerWidth) <= 1 && Math.abs(bounds.bottom - innerHeight) <= 1 && bounds.top >= 0;
    })).toBe(true);
    await drawer.getByRole("button", { name: "Close drawer" }).tap();
    await expect(drawer).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await geometry()).toEqual({ singleColumn: false, fits: true });
    await page.setViewportSize({ width: 844, height: 390 });
    expect(await geometry()).toEqual({ singleColumn: false, fits: true });
    await expect(page.getByRole("switch", { name: "Notifications" })).toHaveAttribute("aria-checked", "true");
    await page.evaluate(() => (globalThis as any).responsiveTest.root.dispose());
    await expect(page.getByRole("switch", { name: "Notifications" })).toHaveCount(0);
  });
});

test("preserves keyboard access, focus indication and named control state in a composed root", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createStack, createInput, createButton, createToggle, applyTheme } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    applyTheme(root);
    const fields = createStack({ gap: 8 });
    fields.append(createInput({ label: "Project name" }));
    fields.append(createButton({ label: "Unavailable", disabled: true }));
    fields.append(createInput({ label: "Description", invalid: true }));
    fields.append(createToggle({ label: "Notifications" }));
    root.append(fields);
    Object.assign(globalThis, { keyboardReviewRoot: root });
  });

  const first = page.getByRole("textbox", { name: "Project name" });
  const second = page.getByRole("textbox", { name: "Description" });
  await first.focus();
  await page.keyboard.press("Tab");
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("aria-invalid", "true");
  await expect(second).toHaveCSS("outline-style", "solid");
  await expect(second).toHaveCSS("outline-width", "2px");
  await page.keyboard.press("Shift+Tab");
  await expect(first).toBeFocused();
  const toggle = page.getByRole("switch", { name: "Notifications" });
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await page.evaluate(() => (globalThis as any).keyboardReviewRoot.dispose());
  await expect(first).toHaveCount(0);
});

test("keeps anchored overlays interactive inside modal surfaces and dismisses them before their parent", async ({ page }) => {
  await page.evaluate(() => {
    const { createRoot, createDialog, createDrawer, createButton, createPopover, createCombobox, createInput } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const open = createButton({ label: "Open settings" });
    const dialog = createDialog(root, { title: "Settings", dismissOnOutside: true });
    const trigger = createButton({ label: "Filter" });
    const popover = createPopover(root, trigger, { label: "Filter options" });
    popover.append(createInput({ label: "Query" }));
    dialog.content.append(trigger);
    const drawer = createDrawer(root, { title: "Editor", edge: "right" });
    const combo = createCombobox(root, [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }], { label: "Category" });
    drawer.content.append(combo);
    root.append(open);
    open.setProps({ onClick: () => dialog.open() });
    Object.assign(globalThis, { nestedOverlayTest: { root, dialog, trigger, popover, drawer, combo } });
  });
  await page.getByRole("button", { name: "Open settings" }).click();
  const modal = page.getByRole("dialog", { name: "Settings", exact: true });
  const trigger = modal.getByRole("button", { name: "Filter" });
  await trigger.click();
  const floating = modal.getByRole("dialog", { name: "Filter options" });
  await floating.getByRole("textbox", { name: "Query" }).fill("Retained");
  await page.keyboard.press("Escape");
  await expect(floating).toHaveCount(0);
  await expect(modal).toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.mouse.click(1, 1);
  await expect(floating).toHaveCount(0);
  await expect(modal).toBeVisible();
  await trigger.click();
  await expect(floating.getByRole("textbox", { name: "Query" })).toHaveValue("Retained");
  await page.evaluate(() => (globalThis as any).nestedOverlayTest.dialog.close());
  await expect(modal).toHaveCount(0);
  const closed = await page.evaluate(() => {
    const { root, popover, trigger, drawer } = (globalThis as any).nestedOverlayTest;
    const state = [!popover.isOpen, trigger.element.getAttribute("aria-expanded"), popover.element.parentNode === root.container];
    drawer.open();
    return state;
  });
  expect(closed).toEqual([true, "false", true]);
  const drawer = page.getByRole("dialog", { name: "Editor" });
  const combo = drawer.getByRole("combobox", { name: "Category" });
  await combo.click();
  await drawer.getByRole("option", { name: "Beta" }).click();
  await expect(combo).toHaveValue("Beta");
  await combo.click();
  await expect(drawer.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("listbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  const disposed = await page.evaluate(() => {
    const { root, popover, combo, drawer } = (globalThis as any).nestedOverlayTest;
    root.dispose();
    return [popover.disposed, combo.disposed, drawer.disposed, root.shadowRoot.querySelectorAll("style, [popover], dialog").length];
  });
  expect(disposed).toEqual([true, true, true, 0]);
});

test("settles repeated and interrupted transition requests consistently at their requested endpoints", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createRoot, createElement, createTransition } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = createRoot(document.body, { isolate: true });
    const item = createElement("div");
    root.append(item);
    const transition = createTransition(item, [{ opacity: 0 }, { opacity: 1 }], { duration: 1000, easing: "linear" });
    const animation = item.element.getAnimations()[0]!;
    const opening = transition.play(true);
    const repeated = transition.play(true);
    animation.currentTime = 300;
    const closing = transition.play(false);
    animation.currentTime = 200;
    const reopening = transition.play(true);
    animation.currentTime = 1000;
    const endpoint = transition.play(true);
    const outcomes = await Promise.all([opening, closing, reopening, endpoint]);
    const opacity = getComputedStyle(item.element).opacity;
    const interrupted = transition.play(false);
    root.dispose();
    return [opening === repeated, ...outcomes, opacity, await interrupted, transition.disposed, item.element.getAnimations().length];
  });
  expect(result).toEqual([true, false, false, true, true, "1", false, true, 0]);
});

test("measures composed rendering and repeated mounting without retaining managed resources", async ({ page, browserName }) => {
  const result = await page.evaluate(() => {
    const { createRoot, createGrid, createCard, createButton, createText, applyTheme } = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const host = document.createElement("main");
    host.textContent = "Existing content";
    document.body.append(host);
    const initialStyles = document.head.querySelectorAll("style").length;
    const samples: { mount: number; update: number; dispose: number }[] = [];
    const count = 100;
    for (let cycle = 0; cycle < 6; cycle++) {
      const start = performance.now();
      const root = createRoot(host, { isolate: true });
      applyTheme(root);
      const grid = createGrid({ minColumnWidth: 120, gap: 8 });
      const items = Array.from({ length: count }, (_, i) => {
        const card = createCard({ title: "Item " + i });
        const label = createText({ text: "Ready" });
        const button = createButton({ label: "Update", onClick: () => label.setProps({ text: "Updated" }) });
        card.content.append(label).append(button);
        grid.append(card);
        return { card, label, button };
      });
      root.append(grid);
      grid.element.getBoundingClientRect();
      const mounted = performance.now();
      for (const { button } of items) button.element.click();
      grid.element.getBoundingClientRect();
      const updated = performance.now();
      const correct = items.every(({ label }) => label.props.text === "Updated");
      root.dispose();
      const disposed = performance.now();
      const retained = items.some(({ card, label, button }) => [card, label, button].some(handle => !handle.disposed || handle.element.isConnected));
      if (!correct || retained || root.host.isConnected || root.shadowRoot!.querySelectorAll("style").length ||
        document.head.querySelectorAll("style").length !== initialStyles || host.textContent !== "Existing content") {
        throw new Error("Managed rendering or cleanup failed");
      }
      if (cycle > 0) samples.push({ mount: mounted - start, update: updated - mounted, dispose: disposed - updated });
    }
    host.remove();
    const median = (key: "mount" | "update" | "dispose") => samples.map(sample => sample[key]).sort((a, b) => a - b)[2]!;
    return { count, cycles: samples.length, mountMs: median("mount"), updateMs: median("update"), disposeMs: median("dispose") };
  });
  console.log(JSON.stringify({ benchmark: "composed-rendering", browser: browserName, ...result }));
  expect(result.count).toBe(100);
  expect(result.cycles).toBe(5);
  for (const value of [result.mountMs, result.updateMs, result.disposeMs]) {
    expect(Number.isFinite(value) && value >= 0).toBe(true);
  }
});

test("composes foundational actions with native semantics and managed disposal", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const group = UI.createButtonGroup({ label: "Actions" });
    group.append(UI.createButton({ label: "First" })).append(UI.createButton({ label: "Second" }));
    const state = UI.createText({ text: "initial" });
    const history = UI.createUndoRedoControl({ canUndo: true, onUndo: () => { state.setProps({ text: "undone" }); history.setProps({ canUndo: false, canRedo: true }); }, onRedo: () => state.setProps({ text: "redone" }) });
    const region = UI.createElement("div", { text: "Details", attributes: { id: "details", hidden: true } });
    const expand = UI.createExpandControl({ controls: "details", onChange: value => region.update({ attributes: { hidden: !value } }) });
    root.append(group).append(history).append(state).append(expand).append(region);
    Object.assign(globalThis, { expansionRoot: root });
  });
  await expect(page.getByRole("group", { name: "Actions" })).toBeVisible();
  await expect(page.getByRole("button", { name: "First" })).toHaveCSS("border-top-right-radius", "0px");
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("undone")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByText("redone")).toBeVisible();
  await page.getByRole("button", { name: "Expand" }).click();
  await expect(page.getByRole("button", { name: "Collapse" })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("Details")).toBeVisible();
  await page.evaluate(() => (globalThis as any).expansionRoot.dispose());
  await expect(page.getByRole("group", { name: "Actions" })).toHaveCount(0);
});

test("handles asynchronous actions, clipboard failures and pending disposal", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const received = UI.createText({ text: "Not copied" });
    const copy = UI.createCopyButton({ text: "Copied value", writeText: async text => { received.setProps({ text }); } });
    const fail = UI.createCopyButton({ label: "Fail copy", text: "Other", writeText: async () => { throw new Error("Denied"); } });
    let finish!: () => void;
    const task = UI.createAsyncButton({ label: "Run action", action: () => new Promise<void>(resolve => { finish = resolve; }) });
    const abortable = UI.createAsyncButton({ label: "Abortable", action: signal => new Promise<void>(resolve => signal.addEventListener("abort", () => { (globalThis as any).aborted = true; resolve(); }, { once: true })) });
    root.append(copy).append(fail).append(task).append(abortable).append(received);
    Object.assign(globalThis, { finishTask: () => finish(), abortTask: () => abortable.dispose(), aborted: false });
  });
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByText("Copied", { exact: true })).toBeVisible();
  await expect(page.getByText("Copied value", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fail copy" }).click();
  await expect(page.getByText("Could not copy")).toBeVisible();
  await page.getByRole("button", { name: "Run action" }).click();
  await expect(page.getByRole("button", { name: "Working…" })).toBeDisabled();
  await page.evaluate(() => (globalThis as any).finishTask());
  await expect(page.getByText("Completed")).toBeVisible();
  await page.getByRole("button", { name: "Abortable" }).click();
  await page.evaluate(() => (globalThis as any).abortTask());
  expect(await page.evaluate(() => (globalThis as any).aborted)).toBe(true);
});

test("validates number stepper bounds, typed input, and text counter state", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body);
    const stepper = UI.createNumberStepper({ label: "Quantity", min: 0, max: 4, step: 2, value: 2 });
    const counter = UI.createTextCounter({ text: "A🍊", max: 2 });
    root.append(stepper).append(counter);
    Object.assign(globalThis, { stepper, counter });
  });
  const input = page.getByRole("spinbutton", { name: "Quantity" });
  await page.getByRole("button", { name: "Increase Quantity" }).click();
  await expect(input).toHaveValue("4");
  await expect(page.getByRole("button", { name: "Increase Quantity" })).toBeDisabled();
  await input.fill("3");
  await input.press("Tab");
  await expect(input).toHaveValue("4");
  await input.fill("0");
  await input.press("Tab");
  await expect(input).toHaveValue("0");
  await expect(page.getByRole("button", { name: "Decrease Quantity" })).toBeDisabled();
  await expect(page.getByText("2 / 2 characters")).toBeVisible();
  const state = await page.evaluate(() => {
    const counter = (globalThis as any).counter;
    counter.setProps({ text: "one two three", mode: "words" });
    return [counter.count, counter.exceeded, (globalThis as any).stepper.props.value];
  });
  expect(state).toEqual([3, true, 0]);
  await expect(page.getByText("3 / 2 words")).toBeVisible();
});

test("updates semantic content and dismisses persistent alerts", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body);
    const badge = UI.createBadge({ text: "Draft" });
    const details = UI.createDescriptionList({ entries: [{ term: "Version", description: "One" }] });
    const alert = UI.createAlert({ title: "Unable to save", description: "Try again", tone: "error", dismissible: true, onDismiss: () => { badge.setProps({ text: "Dismissed" }); } });
    root.append(badge).append(details).append(alert);
    details.setProps({ entries: [{ term: "Version", description: "Two" }] });
  });
  await expect(page.locator("dl dt")).toHaveText("Version");
  await expect(page.locator("dl dd")).toHaveText("Two");
  await expect(page.getByRole("alert")).toContainText("Unable to save");
  await page.getByRole("button", { name: "Dismiss alert" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("Dismissed")).toBeVisible();
});

test("searches and clears text, and reveals passwords without changing their value", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const result = UI.createText({ text: "No search" });
    const search = UI.createSearchField({ label: "Find projects", onSearch: value => result.setProps({ text: "Query: " + value }) });
    const password = UI.createPasswordField({ label: "Password", value: "example-only" });
    root.append(search).append(password).append(result);
    Object.assign(globalThis, { searchField: search, passwordField: password });
  });
  const search = page.getByRole("searchbox", { name: "Find projects" });
  await search.fill("Project");
  await search.press("Enter");
  await expect(page.getByText("Query: Project")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  const password = page.locator("input[aria-label='Password']");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("example-only");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  expect(await page.evaluate(() => (globalThis as any).searchField.props.value)).toBe("");
});

test("requests a native download and navigates to a scroll target", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body);
    const target = UI.createElement("div", { text: "Destination", styles: { "margin-top": "2000px", height: "80px" } });
    root.append(UI.createDownloadButton({ filename: "example.txt", data: new Blob(["example"], { type: "text/plain" }) }));
    root.append(UI.createScrollToControl({ label: "Jump", target: target.element })).append(target);
  });
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("example.txt");
  await expect(page.getByText("Download requested")).toBeVisible();
  await page.getByRole("button", { name: "Jump" }).click();
  await expect(page.getByText("Destination")).toBeInViewport();
});

test("composes avatar fallbacks, overflow names, and an actionable empty state", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body);
    const avatar = UI.createAvatar({ name: "Alex Kim", src: "data:image/png;base64,invalid" });
    const group = UI.createAvatarGroup({ items: [{ name: "Sam Rivera" }, { name: "Taylor Lee" }], maxVisible: 1 });
    const empty = UI.createEmptyState({ title: "Nothing here", actionLabel: "Reload", onAction: () => empty.setProps({ title: "Loaded", actionLabel: null }) });
    root.append(avatar).append(group).append(empty);
  });
  await expect(page.getByRole("img", { name: "Alex Kim" })).toContainText("AK");
  await expect(page.getByRole("img", { name: "1 more: Taylor Lee" })).toBeVisible();
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.getByText("Loaded")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload" })).toHaveCount(0);
});

test("controls checklist selection and swatches with keyboard and property updates", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const checklist = UI.createChecklist([{ id: "a", label: "Alpha" }, { id: "b", label: "Beta", disabled: true }], { label: "Tasks" });
    const swatch = UI.createColorSwatch({ color: "#A84F2080", label: "Orange sample", onSelect: () => swatch.setProps({ selected: true }) });
    root.append(checklist).append(swatch);
    Object.assign(globalThis, { checklist });
  });
  await page.getByRole("checkbox", { name: "Alpha" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Alpha" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Beta" })).toBeDisabled();
  expect(await page.evaluate(() => (globalThis as any).checklist.props.checked)).toEqual(["a"]);
  await page.getByRole("button", { name: "Orange sample" }).click();
  await expect(page.getByRole("button", { name: "Orange sample" })).toHaveAttribute("aria-pressed", "true");
});

test("pauses, resumes, resets and disposes a monotonic stopwatch", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const stopwatch = UI.createStopwatch();
    root.append(stopwatch);
    Object.assign(globalThis, { stopwatch });
  });
  await page.getByRole("button", { name: "Start" }).click();
  await expect.poll(() => page.evaluate(() => (globalThis as any).stopwatch.elapsed)).toBeGreaterThan(100);
  await page.getByRole("button", { name: "Pause" }).click();
  const paused = await page.evaluate(() => (globalThis as any).stopwatch.elapsed);
  expect(await page.evaluate(() => (globalThis as any).stopwatch.elapsed)).toBe(paused);
  await page.getByRole("button", { name: "Resume" }).click();
  await expect.poll(() => page.evaluate(() => (globalThis as any).stopwatch.elapsed)).toBeGreaterThan(paused);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("timer")).toHaveText("00:00.0");
  await page.getByRole("button", { name: "Start" }).click();
  await page.evaluate(() => (globalThis as any).stopwatch.dispose());
  expect(await page.evaluate(() => (globalThis as any).stopwatch.running)).toBe(false);
  await expect(page.getByRole("timer")).toHaveCount(0);
});

test("selects local files and rejects incompatible dropped files", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const picker = UI.createFilePicker({ label: "Pick files", multiple: true });
    const accepted = UI.createText({ text: "None accepted" });
    const rejected = UI.createText({ text: "None rejected" });
    const drop = UI.createFileDropzone({ label: "Drop files", accept: ".txt", onFiles: files => accepted.setProps({ text: files.map(file => file.name).join(", ") }), onReject: files => rejected.setProps({ text: files.map(file => file.name).join(", ") }) });
    root.append(picker).append(drop).append(accepted).append(rejected);
    Object.assign(globalThis, { picker, drop });
  });
  await page.locator("input[aria-label='Pick files']").setInputFiles({ name: "one.txt", mimeType: "text/plain", buffer: Buffer.from("one") });
  expect(await page.evaluate(() => (globalThis as any).picker.files.map((file: File) => file.name))).toEqual(["one.txt"]);
  await page.evaluate(() => {
    const { picker, drop } = globalThis as any;
    picker.clear();
    const transfer = new DataTransfer();
    transfer.items.add(new File(["a"], "accepted.txt", { type: "text/plain" }));
    transfer.items.add(new File(["b"], "rejected.png", { type: "image/png" }));
    drop.element.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  });
  await expect(page.getByText("accepted.txt", { exact: true })).toBeVisible();
  await expect(page.getByText("rejected.png", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (globalThis as any).picker.files.length)).toBe(0);
});

test("composes labeled fields and respects native disabled fieldsets", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const group = UI.createFieldset({ label: "Details" });
    const field = UI.createFormField(UI.createInput({ label: "Name" }), { label: "Full name", description: "Enter your name", error: "Required", required: true });
    group.content.append(field);
    root.append(group);
    Object.assign(globalThis, { group, field });
  });
  const input = page.getByRole("textbox", { name: "Full name" });
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAccessibleDescription("Enter your name Required");
  await page.evaluate(() => (globalThis as any).group.setProps({ disabled: true }));
  await expect(input).toBeDisabled();
  await page.evaluate(() => {
    (globalThis as any).group.setProps({ disabled: false });
    (globalThis as any).field.setProps({ error: "" });
  });
  await expect(input).toBeEnabled();
  await expect(input).not.toHaveAttribute("aria-invalid", "true");
});

test("edits hex colors and exposes determinate progress and fractional ratings", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const picker = UI.createColorPicker({ label: "Sample", value: "#A84F20" });
    const progress = UI.createCircularProgress({ label: "Completion", value: 25 });
    const rating = UI.createRatingControl({ label: "Rating", value: 3.5 });
    root.append(picker).append(progress).append(rating);
    Object.assign(globalThis, { picker, progress, rating });
  });
  const hex = page.getByRole("textbox", { name: "Sample hex" });
  await hex.fill("#112233");
  await hex.press("Tab");
  expect(await page.evaluate(() => (globalThis as any).picker.props.value)).toBe("#112233");
  await hex.fill("invalid");
  await hex.press("Tab");
  await expect(hex).toHaveValue("#112233");
  const progress = page.getByRole("progressbar", { name: "Completion" });
  await expect(progress).toHaveAttribute("aria-valuenow", "25");
  await page.evaluate(() => (globalThis as any).progress.setProps({ value: 80 }));
  await expect(progress).toHaveAttribute("aria-valuenow", "80");
  const rating = page.getByRole("slider", { name: "Rating" });
  await rating.press("ArrowRight");
  await expect(rating).toHaveAttribute("aria-valuetext", "4 of 5 stars");
});

test("clears selection through a consumer callback and finishes countdown once", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as any).UI as typeof import("../src/index.js");
    const root = UI.createRoot(document.body, { isolate: true });
    const selection = UI.createSelectionSummary({ count: 2, total: 5, onClear: () => selection.setProps({ count: 0 }) });
    const countdown = UI.createCountdown({ duration: 150, onFinish: () => { (globalThis as any).finishes++; } });
    root.append(selection).append(countdown);
    Object.assign(globalThis, { countdown, finishes: 0 });
  });
  await expect(page.getByText("2 of 5 selected")).toBeVisible();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(page.getByText("0 of 5 selected")).toBeVisible();
  await expect(page.getByRole("button", { name: "Clear selection" })).toBeDisabled();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText("Time is up")).toBeVisible();
  expect(await page.evaluate(() => (globalThis as any).finishes)).toBe(1);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("timer")).toHaveText("00:01");
  await page.evaluate(() => {
    const countdown = (globalThis as any).countdown;
    countdown.setProps({ duration: 10000 });
    countdown.start();
    countdown.dispose();
  });
  expect(await page.evaluate(() => (globalThis as any).countdown.running)).toBe(false);
});

test("date/time fields preserve native bounds and emit changes", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const changes: string[] = [];
    const field = UI.createDateTimeField({ label: "Due", value: "2026-12-12", min: "2026-12-01", max: "2026-12-31", onChange: value => changes.push(value) });
    document.body.append(field.element);
    field.setProps({ value: "2026-12-14" });
    field.element.value = "2026-12-20";
    field.element.dispatchEvent(new Event("change", { bubbles: true }));
    field.element.value = "2027-01-01";
    const invalid = field.element.validity.rangeOverflow;
    let rejected = false;
    try { field.setProps({ min: "2027-01-01" }); } catch { rejected = true; }
    field.dispose();
    return [changes, invalid, rejected, field.disposed];
  });
  expect(result).toEqual([["2026-12-20"], true, true, true]);
});

test("meter and keyboard shortcut update semantic content", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const meter = UI.createMeter({ label: "Storage", value: 40, high: 80, optimum: 20 });
    meter.setProps({ value: 90 });
    let rejected = false;
    try { meter.setProps({ value: 120 }); } catch { rejected = true; }
    const shortcut = UI.createKeyboardShortcut({ keys: ["Ctrl", "K"] });
    shortcut.setProps({ keys: ["Command", "P"] });
    return [meter.element.value, meter.element.high, rejected, shortcut.element.getAttribute("aria-label"), [...shortcut.element.querySelectorAll("kbd")].map(key => key.textContent)];
  });
  expect(result).toEqual([90, 80, true, "Command + P", ["Command", "P"]]);
});

test("toggle group preserves independent selection and disabled items", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const changes: string[][] = [];
    const group = UI.createToggleGroup([{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C", disabled: true }], { label: "Formats", selected: ["a"], onChange: selected => changes.push([...selected]) });
    const buttons = group.element.querySelectorAll("button");
    buttons[1]!.click(); buttons[2]!.click(); buttons[0]!.click();
    group.setProps({ selected: ["a", "b"] });
    return [changes, [...buttons].map(button => button.getAttribute("aria-pressed")), buttons[2]!.disabled];
  });
  expect(result).toEqual([[["a", "b"], ["b"]], ["true", "true", "false"], true]);
});

test("tag input adds, deduplicates, removes and respects its limit", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const changes: string[][] = [];
    const tags = UI.createTagInput({ label: "Tags", tags: ["one"], maxTags: 2, onChange: value => changes.push([...value]) });
    document.body.append(tags.element);
    const field = tags.element.querySelector("input")!;
    function enter(value: string) {
      field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    }
    enter("one"); enter(" two ");
    const full = field.disabled;
    tags.element.querySelector<HTMLButtonElement>('[data-ui-tag-remove="one"]')!.click();
    const enabled = !field.disabled;
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }));
    tags.dispose();
    return [changes, full, enabled, tags.disposed];
  });
  expect(result).toEqual([[["one", "two"], ["two"], []], true, true, true]);
});

test("step navigation and file list keep consumer state boundaries", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const changes: string[] = [];
    const steps = UI.createStepNavigation([{ id: "a", label: "Start" }, { id: "b", label: "Review" }, { id: "c", label: "Finish", disabled: true }], { label: "Setup", current: "a", completed: ["a"], onChange: id => changes.push(id) });
    const buttons = steps.element.querySelectorAll("button");
    buttons[1]!.click(); buttons[2]!.click();
    const list = UI.createFileList({ label: "Attachments", files: [{ id: "1", name: "a.txt", size: 1024 }, { id: "2", name: "a.txt", size: 15 }], onRemove: id => changes.push(id) });
    const first = list.element.querySelector("li")!;
    list.element.querySelectorAll("button")[1]!.click();
    const requestedOnly = list.props.files.length === 2;
    list.setProps({ files: [list.props.files[0]!] });
    return [steps.props.current, buttons[1]!.getAttribute("aria-current"), changes, requestedOnly, list.element.firstElementChild === first, list.element.textContent?.includes("1 KiB")];
  });
  expect(result).toEqual(["b", "step", ["b", "2"], true, true, true]);
});

test("shared layout is opt-in, chainable and restores component sizing", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const button = UI.createButton({ label: "Save" });
    root.append(button);
    const before = getComputedStyle(button.element).paddingLeft;
    const same = button.setLayout({ width: 180, margin: 8, padding: 12, paddingLeft: 20 }) === button;
    const computed = getComputedStyle(button.element);
    const configured = [computed.width, computed.marginTop, computed.paddingTop, computed.paddingLeft];
    button.setProps({ label: "Updated" });
    const afterProps = getComputedStyle(button.element).width;
    button.setLayout({ padding: null, width: null, margin: null });
    const restored = getComputedStyle(button.element).paddingLeft === before;
    root.dispose();
    return [same, configured, afterProps, restored, button.disposed];
  });
  expect(result).toEqual([true, ["180px", "8px", "12px", "20px"], "180px", true, true]);
});

test("shared layout preserves managed updates and rejects invalid patches", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const handle = UI.createElement("div", { styles: { padding: "4px", width: "40px" }, layout: { width: 80, paddingLeft: 16 } });
    document.body.append(handle.element);
    handle.update({ styles: { width: "50px", padding: "6px" }, layout: { marginTop: -3 } });
    const active = [handle.element.style.width, handle.element.style.paddingLeft, handle.element.style.paddingTop, handle.element.style.marginTop];
    let rejected = false;
    try { handle.setLayout({ width: 100, grow: -1 }); } catch { rejected = true; }
    const unchanged = handle.element.style.width === "80px";
    handle.setLayout({ width: null, paddingLeft: null });
    const base = [handle.element.style.width, handle.element.style.paddingLeft];
    handle.dispose();
    let disposed = false;
    try { handle.setLayout({ width: 20 }); } catch { disposed = true; }
    return [active, rejected, unchanged, base, disposed];
  });
  expect(result).toEqual([["80px", "16px", "6px", "-3px"], true, true, ["50px", "6px"], true]);
});

test("neutral layout primitives compose with existing components", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const host = UI.createBox({ width: 400 });
    const content = UI.createContainer({ maxWidth: 200 });
    const row = UI.createStack({ direction: "horizontal", layout: { height: 40 } });
    const first = UI.createBox({ width: 20, shrink: 0 });
    const flexible = UI.createSpacer();
    const fixed = UI.createSpacer({ size: 12 });
    const last = UI.createBox({ width: 20, shrink: 0 });
    row.append(first).append(flexible).append(fixed).append(last);
    content.append(row);
    host.append(content);
    root.append(host);
    const width = (handle: ReturnType<typeof UI.createBox>) => handle.element.getBoundingClientRect().width;
    const dimensions = [width(content), width(flexible), width(fixed), row.element.getBoundingClientRect().height];
    const centered = content.element.getBoundingClientRect().left - host.element.getBoundingClientRect().left;
    content.setLayout({ maxWidth: 300 });
    const resized = width(content);
    const hidden = flexible.element.getAttribute("aria-hidden");
    root.dispose();
    return [dimensions, centered, resized, hidden, fixed.disposed, row.disposed];
  });
  expect(result).toEqual([[200, 148, 12, 40], 100, 300, "true", true, true]);
});

test("layout primitives keep native ownership and reject invalid sizing", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const doc = document.implementation.createHTMLDocument();
    const box = UI.createBox({ aspectRatio: "2 / 1" }, doc);
    const spacer = UI.createSpacer({ size: 8 }, doc);
    const grid = UI.createGrid({ columns: 2, layout: { columnGap: 20 } }, doc);
    box.append(grid);
    grid.append(spacer);
    const owner = spacer.element.ownerDocument === doc;
    const gap = grid.element.style.columnGap;
    const ratio = box.element.style.aspectRatio;
    let invalid = false;
    try { UI.createSpacer({ size: -2 }, doc); } catch { invalid = true; }
    box.dispose();
    return [owner, gap, ratio, invalid, spacer.disposed];
  });
  expect(result).toEqual([true, "20px", "2 / 1", true, true]);
});

test("responsive layouts cascade, update and restore across viewport changes", async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 600 });
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const stack = UI.createStack({ gap: 8, responsive: [
      { minWidth: 900, layout: { gap: 24 } },
      { minWidth: 600, layout: { flexDirection: "row", gap: 16 } }
    ] });
    const grid = UI.createGrid({ columns: 1, responsive: [
      { minWidth: 600, layout: { columns: 2 } },
      { minWidth: 900, layout: { columns: 3 } }
    ] });
    const button = UI.createButton({ label: "Responsive" }).setLayout({ width: 100 });
    button.setResponsive([{ minWidth: 600, layout: { width: 180 } }, { minWidth: 900, layout: { width: null } }]);
    stack.update({ attributes: { id: "responsive-stack" } });
    grid.update({ attributes: { id: "responsive-grid" } });
    button.update({ attributes: { id: "responsive-button" } });
    stack.append(button);
    root.append(stack).append(grid);
    (globalThis as any).responsiveTest = { root, stack, grid, button };
  });
  const state = () => page.evaluate(() => {
    const { stack, grid, button } = (globalThis as any).responsiveTest;
    return [stack.element.style.flexDirection, stack.element.style.gap, Number(grid.element.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1]), button.element.style.width];
  });
  expect(await state()).toEqual(["column", "8px", 1, "100px"]);
  await page.setViewportSize({ width: 750, height: 600 });
  await expect.poll(state).toEqual(["row", "16px", 2, "180px"]);
  await page.setViewportSize({ width: 1000, height: 600 });
  await expect.poll(state).toEqual(["row", "24px", 3, ""]);
  await page.evaluate(() => {
    const { stack, grid, button } = (globalThis as any).responsiveTest;
    stack.setResponsive([]);
    grid.setResponsive([]);
    button.setResponsive([]);
  });
  expect(await state()).toEqual(["column", "8px", 1, "100px"]);
  await page.evaluate(() => (globalThis as any).responsiveTest.root.dispose());
});

test("responsive rules reject invalid replacements and release listeners", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const box = UI.createBox({ width: 100 });
    box.setResponsive([{ minWidth: 600, layout: { width: 200 } }]);
    let rejected = false;
    try { box.setResponsive([{ minWidth: 600, layout: { width: 300 } }, { minWidth: 600, layout: { width: 400 } }]); } catch { rejected = true; }
    const active = box.element.style.width;
    box.dispose();
    let disposed = false;
    try { box.setResponsive([]); } catch { disposed = true; }
    (globalThis as any).disposedResponsive = box;
    return [rejected, active, disposed];
  });
  expect(result).toEqual([true, "200px", true]);
  await page.setViewportSize({ width: 400, height: 600 });
  expect(await page.evaluate(() => (globalThis as any).disposedResponsive.element.style.width)).toBe("200px");
});

test("scroll areas configure native gutters, insets and chaining without replacing children", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const area = UI.createScrollArea({ gutter: "stable", chain: "contain", inset: 8 }).setLayout({ width: 200, height: 120 });
    const child = UI.createBox({ height: 500 });
    area.append(child);
    root.append(area);
    const initial = [area.element.style.scrollbarWidth, area.element.style.scrollbarGutter, area.element.style.overscrollBehaviorY, area.element.style.paddingInlineEnd];
    let observed = 0;
    area.setProps({ onScroll: state => { observed = state.top; } });
    const same = area.scrollTo({ top: 60 }) === area;
    area.element.dispatchEvent(new Event("scroll"));
    const position = area.getScrollState();
    area.setProps({ horizontal: true, visibility: "always", gutter: "both-edges", scrollbar: "auto" });
    const changed = [area.element.style.overflowX, area.element.style.scrollbarWidth, area.element.style.scrollbarGutter, area.element.style.paddingBlockEnd];
    let rejected = false;
    try { area.setProps({ inset: -1 }); } catch { rejected = true; }
    const retained = area.element.contains(child.element) && area.props.inset === 8;
    area.setProps({ inset: 0, scrollbar: "none", vertical: false });
    const reset = [area.element.style.paddingInlineEnd, area.element.style.paddingBlockEnd, area.element.style.scrollbarGutter, area.element.style.overscrollBehaviorY];
    root.dispose();
    let disposed = false;
    try { area.getScrollState(); } catch { disposed = true; }
    return { initial, same, observed, position, changed, rejected, retained, reset, disposed, childDisposed: child.disposed };
  });
  expect(result.initial).toEqual(["thin", "stable", "contain", "8px"]);
  expect(result.same).toBe(true);
  expect(result.observed).toBe(60);
  expect(result.position.top).toBe(60);
  expect(result.position.scrollHeight).toBeGreaterThan(result.position.clientHeight);
  expect(result.changed).toEqual(["scroll", "auto", "stable both-edges", "8px"]);
  expect(result.rejected && result.retained && result.disposed && result.childDisposed).toBe(true);
  expect(result.reset).toEqual(["", "", "auto", "auto"]);
});

test("shared overflow properties preserve and restore component declarations", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const area = UI.createScrollArea();
    area.setLayout({ overflow: "clip", overflowY: "auto" });
    const first = [area.element.style.overflowX, area.element.style.overflowY];
    area.setProps({ horizontal: true });
    const active = area.element.style.overflowX;
    area.setLayout({ overflow: null });
    const restored = [area.element.style.overflowX, area.element.style.overflowY];
    area.dispose();
    return [first, active, restored];
  });
  expect(result).toEqual([["clip", "auto"], "clip", ["auto", "auto"]]);
});

test("responsive components share native breakpoint queries and release the final subscription", async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 600 });
  const initial = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const original = window.matchMedia.bind(window);
    let calls = 0;
    window.matchMedia = query => { calls++; return original(query); };
    const root = UI.createRoot(document.body, { isolate: true });
    const first = UI.createBox({ width: 100 }).setResponsive([{ minWidth: 600, layout: { width: 200 } }]);
    const second = UI.createBox({ width: 110 }).setResponsive([{ minWidth: 600, layout: { width: 210 } }]);
    root.append(first).append(second);
    first.setResponsive([{ minWidth: 600, layout: { width: 220 } }]);
    (globalThis as any).queryPoolTest = { root, first, second, calls: () => calls, restore: () => { window.matchMedia = original; } };
    return [calls, first.element.style.width, second.element.style.width];
  });
  expect(initial).toEqual([1, "100px", "110px"]);
  await page.setViewportSize({ width: 800, height: 600 });
  await expect.poll(() => page.evaluate(() => {
    const { first, second } = (globalThis as any).queryPoolTest;
    return [first.element.style.width, second.element.style.width];
  })).toEqual(["220px", "210px"]);
  const released = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const { root, first, second, calls, restore } = (globalThis as any).queryPoolTest;
    first.dispose();
    const third = UI.createBox().setResponsive([{ minWidth: 600, layout: { width: 300 } }]);
    root.append(third);
    const shared = calls();
    second.setResponsive([]);
    third.dispose();
    const fourth = UI.createBox().setResponsive([{ minWidth: 600, layout: { width: 400 } }]);
    root.append(fourth);
    const fresh = calls();
    root.dispose();
    restore();
    return [shared, fresh, fourth.disposed];
  });
  expect(released).toEqual([1, 2, true]);
});

test("navigation modes share selection, grouped items and native semantics", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const changes: string[] = [];
    const groups = [{ id: "main", label: "Main", items: [
      { id: "home", label: "Home", icon: "house" as const },
      { id: "files", label: "Files", icon: "folder" as const },
      { id: "disabled", label: "Disabled", icon: "settings" as const, disabled: true }
    ] }];
    const nav = UI.createNavigationBar(groups, { selected: "home", onChange: id => changes.push(id) });
    root.append(nav);
    const find = (label: string) => nav.element.querySelector<HTMLElement>('[aria-label="' + label + '"]')!;
    const home = find("Home");
    const files = find("Files");
    files.click();
    find("Disabled").click();
    const selected = [nav.props.selected, files.getAttribute("aria-current"), home.getAttribute("aria-current"), [...changes]];
    files.focus();
    nav.setProps({ mode: "rail" });
    const rail = [files === find("Files"), getComputedStyle(files.querySelector("[data-ui-navigation-label]")!).display, root.shadowRoot!.activeElement === files];
    nav.setProps({ mode: "bottom" });
    const bottom = getComputedStyle(files).flexDirection;
    nav.setProps({ groups: [{ id: "main", items: [groups[0]!.items[1]!, groups[0]!.items[0]!] }] });
    const reorder = [nav.element.querySelector("[data-ui-navigation-item]") === files, files === find("Files")];
    let rejected = false;
    try { nav.setProps({ selected: "unknown" }); } catch { rejected = true; }
    root.dispose();
    return [selected, rail, bottom, reorder, rejected, nav.disposed];
  });
  expect(result).toEqual([["files", "page", null, ["files"]], [true, "none", true], "column", [true, true], true, true]);
});

test("navigation links retain native destinations and tabs no longer have underline decorations", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const navigation = UI.createNavigationBar([{ id: "links", items: [
      { id: "docs", label: "Docs", href: "https://example.com/docs" },
      { id: "offline", label: "Offline", href: "https://example.com/offline", disabled: true }
    ] }], { selected: "docs" });
    const tabs = UI.createTabs([{ id: "one", label: "One" }, { id: "two", label: "Two" }]);
    root.append(navigation).append(tabs);
    const docs = navigation.element.querySelector('[aria-label="Docs"]')!;
    const offline = navigation.element.querySelector('[aria-label="Offline"]')!;
    const tab = tabs.element.querySelector('[role="tab"][aria-selected="true"]')!;
    const tablist = tabs.element.querySelector('[role="tablist"]')!;
    const result = [docs.tagName, docs.getAttribute("href"), docs.getAttribute("aria-current"), offline.hasAttribute("href"), offline.getAttribute("aria-disabled"), getComputedStyle(tab, "::after").content, getComputedStyle(tablist).boxShadow];
    root.dispose();
    return result;
  });
  expect(result).toEqual(["A", "https://example.com/docs", "page", false, "true", "none", "none"]);
});

test("dynamic tabs retain panel state across insertion, reorder and removal", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const tabs = UI.createTabs([{ id: "a", label: "A" }, { id: "b", label: "B", closable: true }]);
    const a = tabs.getContent("a");
    const b = tabs.getContent("b");
    const input = UI.createInput({ label: "Name", value: "Retained" });
    a.append(input);
    root.append(tabs);
    tabs.addTab({ id: "c", label: "C" }, 1).moveTab("b", 0);
    const order = tabs.getItems().map(item => item.id);
    const preserved = tabs.getContent("a") === a && input.element.value === "Retained";
    tabs.setProps({ selected: "b" });
    tabs.removeTab("b");
    const selected = tabs.props.selected;
    tabs.setItems([]);
    const empty = [tabs.props.selected, tabs.element.querySelectorAll('[role="tab"]').length, a.disposed, b.disposed, input.disposed];
    tabs.addTab({ id: "new", label: "New" });
    const restored = tabs.props.selected;
    root.dispose();
    return [order, preserved, selected, empty, restored];
  });
  expect(result).toEqual([["b", "a", "c"], true, "a", ["", 0, true, true, true], "new"]);
});

test("closable tabs support keyboard closure and opt-in keyboard reordering", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const events: string[] = [];
    const tabs = UI.createTabs([{ id: "a", label: "A", closable: true }, { id: "b", label: "B", closable: true }], {
      reorderable: true,
      onChange: id => events.push("select:" + id),
      onClose: id => events.push("close:" + id),
      onReorder: ids => events.push("order:" + ids.join(","))
    });
    root.append(tabs);
    (globalThis as any).dynamicTabsTest = { root, tabs, events };
  });
  const a = page.getByRole("tab", { name: "A", exact: true });
  await a.focus();
  await a.press("Shift+ArrowRight");
  await expect(a).toBeFocused();
  await a.press("Delete");
  await expect(page.getByRole("tab", { name: "B", exact: true })).toBeFocused();
  await expect(a).toHaveCount(0);
  await page.getByRole("button", { name: "Close B" }).click();
  const result = await page.evaluate(() => {
    const { root, tabs, events } = (globalThis as any).dynamicTabsTest;
    const state = [tabs.props.selected, [...events]];
    root.dispose();
    return state;
  });
  expect(result).toEqual(["", ["order:b,a", "close:a", "select:b", "close:b", "select:"]]);
});

test("dropdown and menu bar share menu keyboard navigation and cleanup", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const events: string[] = [];
    const bar = UI.createMenuBar(root, [
      { id: "file", label: "File", items: [{ id: "new", label: "New" }, { id: "disabled", label: "Disabled", disabled: true }, { id: "save", label: "Save" }] },
      { id: "edit", label: "Edit", items: [{ id: "undo", label: "Undo" }] }
    ], { onSelect: (group, item) => events.push(group + ":" + item) });
    root.append(bar);
    (globalThis as any).menuBarTest = { root, bar, events };
  });
  const file = page.getByRole("button", { name: "File", exact: true });
  await file.focus();
  await file.press("ArrowUp");
  const save = page.getByRole("menuitem", { name: "Save" });
  await expect(save).toBeFocused();
  await save.press("Enter");
  await expect(file).toBeFocused();
  await file.press("ArrowRight");
  const edit = page.getByRole("button", { name: "Edit", exact: true });
  await expect(edit).toBeFocused();
  await edit.click();
  await expect(page.getByRole("menuitem", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
  const result = await page.evaluate(() => {
    const { root, bar, events } = (globalThis as any).menuBarTest;
    const menu = bar.getMenu("file");
    bar.dispose();
    root.dispose();
    return [[...events], menu.disposed, bar.disposed];
  });
  expect(result).toEqual([["file:save"], true, true]);
});

test("command palette searches keywords, skips disabled commands and restores focus", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const events: string[] = [];
    const trigger = UI.createButton({ label: "Open commands" });
    root.append(trigger);
    const palette = UI.createCommandPalette(root, [
      { id: "disabled", label: "Preferences unavailable", disabled: true },
      { id: "settings", label: "Settings", keywords: ["preferences"] },
      { id: "other", label: "Other" }
    ], { onSelect: id => events.push(id) });
    trigger.setProps({ onClick: () => palette.open() });
    (globalThis as any).paletteTest = { root, palette, events };
  });
  const trigger = page.getByRole("button", { name: "Open commands" });
  await trigger.click();
  const search = page.getByRole("combobox", { name: "Search commands" });
  await expect(search).toBeFocused();
  await search.fill("preferences");
  await expect(page.getByRole("option", { name: "Settings" })).toHaveAttribute("aria-selected", "true");
  await search.press("Enter");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(search).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  const result = await page.evaluate(() => {
    const { root, palette, events } = (globalThis as any).paletteTest;
    root.dispose();
    return [[...events], palette.disposed];
  });
  expect(result).toEqual([["settings"], true]);
});

test("calendar supports bounded date selection, month navigation and keyboard focus", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const events: string[] = [];
    const calendar = UI.createCalendar({ month: "2028-02", selected: "2028-02-28", min: "2028-02-01", max: "2028-03-31", locale: "en-US", weekStartsOn: 1,
      onChange: value => events.push(value), onMonthChange: value => events.push(value) });
    root.append(calendar);
    (globalThis as any).calendarTest = { root, calendar, events };
  });
  const day = page.getByRole("button", { name: "Monday, February 28, 2028", exact: true });
  await day.focus();
  await day.press("ArrowRight");
  const leap = page.getByRole("button", { name: "Tuesday, February 29, 2028", exact: true });
  await expect(leap).toBeFocused();
  await leap.press("Enter");
  await leap.press("ArrowRight");
  const march = page.getByRole("button", { name: "Wednesday, March 1, 2028", exact: true });
  await expect(march).toBeFocused();
  await march.press("Enter");
  await expect(page.getByRole("button", { name: "Next month" })).toBeDisabled();
  const result = await page.evaluate(() => {
    const { root, calendar, events } = (globalThis as any).calendarTest;
    const state = [calendar.props.month, calendar.props.selected, [...events]];
    root.dispose();
    return state;
  });
  expect(result).toEqual(["2028-03", "2028-03-01", ["2028-02-29", "2028-03", "2028-03-01"]]);
});

test("agenda groups and filters dates and timeline preserves supplied order", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const selected: string[] = [];
    const items = [
      { id: "later", date: "2028-02-20", title: "Later" },
      { id: "first", date: "2028-02-01", title: "First" },
      { id: "second", date: "2028-02-01", title: "Second", disabled: true }
    ];
    const agenda = UI.createAgenda({ items, locale: "en-US", onSelect: id => selected.push(id) });
    const timeline = UI.createTimeline({ items: [{ id: "b", title: "B" }, { id: "a", title: "A" }] });
    root.append(agenda).append(timeline);
    const dates = [...agenda.element.querySelectorAll("section")].map(section => section.getAttribute("aria-label"));
    const buttons = agenda.element.querySelectorAll("button");
    buttons[0]!.click(); buttons[1]!.click();
    agenda.setProps({ from: "2028-02-20" });
    const remaining = agenda.element.querySelector("button")?.textContent;
    const order = [...timeline.element.querySelectorAll("li")].map(row => row.textContent);
    timeline.setProps({ items: [] });
    const empty = timeline.element.textContent?.includes("No entries");
    root.dispose();
    return [dates, selected, remaining, order, empty, agenda.disposed, timeline.disposed];
  });
  expect(result).toEqual([["Tuesday, February 1, 2028", "Sunday, February 20, 2028"], ["first"], "Later", ["B", "A"], true, true, true]);
});

test("data table sorts scalar data and paginates without changing source order", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const rows = [{ id: "a", values: { name: "A", size: 30 } }, { id: "b", values: { name: "B", size: 10 } }, { id: "c", values: { name: "C", size: null } }];
    const changes: string[] = [];
    const data = UI.createDataTable([{ key: "name", label: "Name" }, { key: "size", label: "Size", sortable: true }], { rows, pageSize: 2, onSortChange: sort => changes.push(sort?.direction ?? "none") });
    root.append(data);
    const cells = () => [...data.table.element.tBodies[0]!.rows].map(row => row.cells[0]!.textContent);
    const original = cells();
    const sort = data.table.headerCells[1]!.element.querySelector("button")!;
    sort.click();
    const ascending = cells();
    sort.click();
    const descending = cells();
    data.setProps({ page: 2 });
    const last = cells();
    data.setRows(rows.slice(0, 1));
    const clamped = [data.props.page, cells()];
    root.dispose();
    return [original, ascending, descending, last, clamped, changes, rows.map(row => row.id)];
  });
  expect(result).toEqual([["A","B"], ["B","A"], ["A","B"], ["C"], [1, ["A"]], ["ascending","descending"], ["a","b","c"]]);
});

test("virtual collections bound mounted content and dispose rows after scrolling", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const items = Array.from({ length: 10000 }, (_, i) => i);
    const handles: ReturnType<typeof UI.createText>[] = [];
    const list = UI.createVirtualList({ items, itemHeight: 20, overscan: 2, renderItem: (value, _, doc) => {
      const handle = UI.createText({ text: String(value) }, doc); handles.push(handle); return handle;
    } }).setLayout({ height: 100 });
    root.append(list);
    list.refresh();
    const initial = list.getVisibleRange();
    const first = handles.at(-1)!;
    list.scrollToIndex(5000);
    const next = list.getVisibleRange();
    const disposed = first.disposed;
    const grid = UI.createVirtualGrid({ items, columns: 4, itemHeight: 40, overscan: 1, renderItem: (value, _, doc) => UI.createText({ text: String(value) }, doc) }).setLayout({ height: 100 });
    root.append(grid);
    grid.refresh().scrollToIndex(800);
    const gridRange = grid.getVisibleRange();
    const gridCount = grid.element.querySelectorAll("[data-virtual-index]").length;
    root.dispose();
    return [initial, next, disposed, gridRange, gridCount, handles.every(handle => handle.disposed)];
  });
  expect(result).toEqual([{ start: 0, end: 7 }, { start: 4998, end: 5007 }, true, { start: 796, end: 816 }, 20, true]);
});

test("virtual collections support individual item heights and cached geometry", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const items = Array.from({ length: 1000 }, (_, i) => i);
    let calls = 0;
    const list = UI.createVirtualList({
      items, itemHeight: 20, gap: 0, overscan: 0,
      getItemHeight: value => { calls++; return value % 2 ? 40 : 20; },
      renderItem: (value, _, doc) => UI.createText({ text: String(value) }, doc)
    }).setLayout({ height: 100 });
    root.append(list);
    list.scrollToIndex(500);
    const viewport = list.element.querySelector<HTMLElement>('[role="region"]')!;
    const cell = list.element.querySelector<HTMLElement>('[data-virtual-index="500"]')!;
    const next = list.element.querySelector<HTMLElement>('[data-virtual-index="501"]')!;
    const variable = [viewport.scrollTop, cell.style.height, next.style.height, list.getVisibleRange(), calls];
    let rejected = false;
    try { list.setProps({ getItemHeight: () => -1 }); } catch { rejected = true; }
    const retained = list.getVisibleRange().start;
    list.setProps({ getItemHeight: null });
    list.scrollToIndex(500);
    const fixed = [viewport.scrollTop, list.getVisibleRange()];
    const grid = UI.createVirtualGrid({
      items: [20, 40, 15, 30, 50, 10], columns: 2, itemHeight: 20, gap: 5, overscan: 0,
      getItemHeight: height => height,
      renderItem: (value, _, doc) => UI.createText({ text: String(value) }, doc)
    }).setLayout({ height: 60 });
    root.append(grid);
    grid.scrollToIndex(2);
    const gridCell = grid.element.querySelector<HTMLElement>('[data-virtual-index="2"]')!;
    const gridState = [gridCell.style.height, gridCell.parentElement!.style.height, gridCell.parentElement!.style.top];
    root.dispose();
    return [variable, rejected, retained, fixed, gridState, list.disposed, grid.disposed];
  });
  expect(result).toEqual([[15000, "20px", "40px", { start: 500, end: 504 }, 1000], true, 500, [10000, { start: 500, end: 505 }], ["15px", "30px", "45px"], true, true]);
});

test("resizable container enforces bounds and supports keyboard and pointer resizing", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const changes: number[][] = [];
    const panel = UI.createResizable({ width: 240, height: 160, minWidth: 180, maxWidth: 300, minHeight: 100, maxHeight: 200, step: 20,
      onChange: size => changes.push([size.width, size.height]) });
    const nested = UI.createSplitView().setLayout({ width: "100%", height: "100%" });
    panel.content.append(nested);
    root.append(panel);
    (globalThis as any).resizeTest = { root, panel, nested, changes };
  });
  const width = page.getByRole("separator", { name: "Resizable content: resize width" });
  await width.focus();
  await width.press("ArrowRight");
  await expect(width).toHaveAttribute("aria-valuenow", "260");
  const bounds = (await width.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 100, bounds.y + bounds.height / 2);
  await page.mouse.up();
  await expect(width).toHaveAttribute("aria-valuenow", "300");
  const height = page.getByRole("separator", { name: "Resizable content: resize height" });
  await height.focus();
  await height.press("Home");
  await expect(height).toHaveAttribute("aria-valuenow", "100");
  const result = await page.evaluate(() => {
    const { root, panel, nested, changes } = (globalThis as any).resizeTest;
    panel.setProps({ disabled: true });
    panel.resize({ width: 10, height: 1000 });
    const state = [panel.props.width, panel.props.height, panel.element.getBoundingClientRect().width, changes, nested.element.isConnected];
    root.dispose();
    return [...state, nested.disposed];
  });
  expect(result).toEqual([180, 200, 180, [[260, 160], [300, 160], [300, 100]], true, true]);
});
test("split view supports a keyboard step and user resizing lock", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const split = UI.createSplitView({ step: 2 }).setLayout({ width: 400, height: 200 });
    root.append(split);
    (globalThis as any).lockedSplit = split;
  });
  const divider = page.getByRole("separator", { name: "Resize panes" });
  await divider.focus();
  await divider.press("ArrowRight");
  await expect(divider).toHaveAttribute("aria-valuenow", "52");
  await page.evaluate(() => (globalThis as any).lockedSplit.setProps({ disabled: true }));
  await divider.press("ArrowRight");
  await expect(divider).toHaveAttribute("aria-valuenow", "52");
});

test("data grid navigates, validates and edits cells without mutating source rows", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const original = [{ id: "a", values: { name: "Notebook", qty: 3 } }, { id: "b", values: { name: "Pen", qty: 2 } }];
    const edits: import("../src/index.js").GridEdit[] = [];
    const grid = UI.createDataGrid([{ key: "name", label: "Name", editable: true }, { key: "qty", label: "Quantity", editable: true, type: "number" }],
      { rows: original, onEdit: edit => edits.push(edit) });
    root.append(grid);
    (globalThis as any).dataGridTest = { root, grid, original, edits };
  });
  const name = page.getByRole("gridcell", { name: "Notebook", exact: true });
  await name.focus();
  await name.press("ArrowRight");
  const qty = page.getByRole("gridcell", { name: "3", exact: true });
  await expect(qty).toBeFocused();
  await qty.press("F2");
  const input = page.getByRole("textbox", { name: "Edit Quantity" });
  await input.fill("invalid");
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("12");
  await input.press("Enter");
  const updated = page.getByRole("gridcell", { name: "12", exact: true });
  await expect(updated).toBeFocused();
  await updated.press("ArrowDown");
  const second = page.getByRole("gridcell", { name: "2", exact: true });
  await second.press("Enter");
  await input.fill("99");
  await input.press("Escape");
  await expect(second).toBeFocused();
  const result = await page.evaluate(() => {
    const { root, grid, original, edits } = (globalThis as any).dataGridTest;
    grid.setCell({ rowId: "b", columnKey: "qty" }, 7);
    const state = [grid.props.rows.map((r: any) => r.values.qty), original.map((r: any) => r.values.qty), edits, grid.props.selected];
    root.dispose();
    return [...state, grid.disposed];
  });
  expect(result).toEqual([[12, 7], [3, 2], [{ rowId: "a", columnKey: "qty", previous: 3, value: 12 }], { rowId: "b", columnKey: "qty" }, true]);
});

test("rich text sanitizes imported markup, publishes edits and supports read-only state", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: false });
    const changes: string[] = [];
    const editor = UI.createRichTextEditor({
      label: "Notes", html: '<p onclick="bad()"><strong>Safe</strong><img src="invalid" onerror="bad()"><script>bad()</script><a href="javascript:bad()"> text</a></p>',
      onChange: html => changes.push(html)
    });
    root.append(editor);
    (globalThis as any).richTextTest = { root, editor, changes };
  });
  const field = page.getByRole("textbox", { name: "Notes" });
  await expect(field).toHaveText("Safe text");
  await expect(field.locator("strong")).toHaveText("Safe");
  await expect(field.locator("img,script,a,[onclick]")).toHaveCount(0);
  await field.fill("Changed");
  const result = await page.evaluate(() => {
    const { root, editor, changes } = (globalThis as any).richTextTest;
    const edited = editor.getHTML();
    editor.setHTML("<p><i>New</i></p>");
    const replaced = editor.getHTML();
    editor.setProps({ readOnly: true });
    const executed = editor.execute("bold");
    const template = document.createElement("template");
    template.innerHTML = edited;
    const state = [template.content.textContent, replaced, changes.length > 0 && changes.at(-1) === edited, executed];
    root.dispose();
    return [...state, editor.disposed];
  });
  expect(result).toEqual(["Changed", "<p><i>New</i></p>", true, false, true]);
});

test("rich text applies a supported native formatting command", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: false });
    const editor = UI.createRichTextEditor({ html: "Example" });
    root.append(editor);
    editor.focus();
    const field = editor.element.querySelector('[contenteditable="true"]')!;
    const range = document.createRange();
    range.selectNodeContents(field);
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    (globalThis as any).formatTest = { root, editor };
  });
  const result = await page.evaluate(() => {
    const { root, editor } = (globalThis as any).formatTest;
    const supported = document.queryCommandSupported("bold");
    const applied = editor.execute("bold");
    const html = editor.getHTML();
    root.dispose();
    return { supported, applied, html };
  });
  if (result.supported) {
    expect(result.applied).toBe(true);
    expect(result.html).toMatch(/<(b|strong)>Example<\/(b|strong)>/);
  }
});

test("media players share controls and manage native settings and cleanup", async ({ page }) => {
  const result = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const audio = UI.createAudioPlayer({ label: "Recording", volume: 0.4, muted: true, loop: true });
    const video = UI.createVideoPlayer({ label: "Clip", poster: "poster.jpg", tracks: [{ src: "captions.vtt", label: "English", language: "en", default: true }] });
    root.append(audio).append(video);
    const initial = [audio.media.tagName, video.media.tagName, audio.media.muted, audio.media.loop,
      audio.getState().volume, audio.element.querySelector<HTMLInputElement>('[aria-label="Playback position"]')!.disabled,
      video.media.getAttribute("poster"), video.media.querySelector("track")?.getAttribute("srclang")];
    audio.setProps({ playbackRate: 1.5, muted: false, nativeControls: true });
    const settings = [audio.media.playbackRate, audio.media.muted, audio.media.controls,
      audio.element.querySelector<HTMLElement>("[data-ui-media-controls]")!.hidden, audio.media.hidden];
    video.setProps({ tracks: [], poster: "" });
    const changed = [video.media.querySelectorAll("track").length, video.media.hasAttribute("poster")];
    let rejected = false;
    try { audio.setProps({ volume: 2 }); } catch { rejected = true; }
    root.dispose();
    return [initial, settings, changed, rejected, audio.disposed, video.disposed, audio.media.paused, video.media.hasAttribute("src")];
  });
  expect(result).toEqual([["AUDIO", "VIDEO", true, true, 0.4, true, "poster.jpg", "en"], [1.5, false, true, true, false], [0, false], true, true, true, true, false]);
});

test("audio player seeks through a locally generated WAV recording", async ({ page }) => {
  const supported = await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const audio = UI.createAudioPlayer({ label: "Test audio", muted: true });
    if (!audio.media.canPlayType("audio/wav")) { root.dispose(); audio.dispose(); return false; }
    const bytes = new Uint8Array(44 + 16000);
    const view = new DataView(bytes.buffer);
    const write = (offset: number, value: string) => bytes.set([...value].map(char => char.charCodeAt(0)), offset);
    write(0, "RIFF"); view.setUint32(4, bytes.length - 8, true); write(8, "WAVE"); write(12, "fmt ");
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, 8000, true); view.setUint32(28, 16000, true); view.setUint16(32, 2, true);
    view.setUint16(34, 16, true); write(36, "data"); view.setUint32(40, 16000, true);
    const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
    root.append(audio);
    audio.setProps({ src: url });
    Object.assign(globalThis, { mediaTest: { root, audio, url } });
    return true;
  });
  test.skip(!supported, "Browser does not advertise WAV support");
  const position = page.getByRole("slider", { name: "Playback position" });
  await expect(position).toBeEnabled();
  const result = await page.evaluate(() => {
    const { root, audio, url } = (globalThis as any).mediaTest;
    audio.seek(0.5);
    const state = audio.getState();
    root.dispose();
    URL.revokeObjectURL(url);
    return [state.duration, state.currentTime, audio.media.paused];
  });
  expect(result[0]).toBeCloseTo(1, 1);
  expect(result[1]).toBeCloseTo(0.5, 1);
  expect(result[2]).toBe(true);
});

test("meter has an even inset and slider retains its rectangular thumb geometry", async ({ page }, testInfo) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const stack = UI.createStack({ gap: 12, width: 240 });
    const meter = UI.createMeter({ label: "Inset meter", value: 42 });
    const progress = UI.createProgressBar({ label: "Aligned progress", value: 60 });
    const slider = UI.createSlider({ label: "Thicker slider", value: 60 });
    root.append(stack);
    stack.append(meter).append(progress).append(slider);
    Object.assign(globalThis, { alignmentTest: { root, meter, progress, slider } });
  });
  const result = await page.evaluate(() => {
    const { meter, progress, slider } = (globalThis as any).alignmentTest;
    const style = getComputedStyle(meter.element);
    const bounds = meter.element.getBoundingClientRect();
    return [
      bounds.height, style.paddingTop, style.paddingBottom, style.paddingLeft, style.paddingRight,
      getComputedStyle(progress.element).height,
      getComputedStyle(slider.element).height,
      slider.element.valueAsNumber
    ];
  });
  expect(result).toEqual([10, "2px", "2px", "2px", "2px", "6px", "36px", 60]);
  await page.screenshot({ path: testInfo.outputPath("bar-alignment.png") });
  await page.getByRole("slider", { name: "Thicker slider" }).press("ArrowRight");
  await expect(page.getByRole("slider", { name: "Thicker slider" })).toHaveValue("61");
  await page.evaluate(() => (globalThis as any).alignmentTest.root.dispose());
});

test("gallery and image viewer synchronize selection and preserve thumbnail identity", async ({ page }) => {
  await page.evaluate(() => {
    const UI = (globalThis as unknown as { UI: typeof import("../src/index.js") }).UI;
    const root = UI.createRoot(document.body, { isolate: true });
    const src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="orange"/></svg>');
    const items = [{ id: "a", src, alt: "First picture", caption: "First" }, { id: "b", src, alt: "Second picture", caption: "Second" }];
    const changes: string[] = [];
    const viewer = UI.createImageViewer({ items, height: 120, onSelect: id => { changes.push(id); gallery.setProps({ selected: id }); } });
    const gallery = UI.createGallery({ items, selected: "a", onSelect: id => viewer.select(id) });
    root.append(gallery).append(viewer);
    Object.assign(globalThis, { galleryTest: { root, viewer, gallery, items, changes, first: gallery.element.querySelector("button") } });
  });
  await page.getByRole("button", { name: "Second picture" }).click();
  await expect(page.getByRole("img", { name: "Second picture" })).toBeVisible();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByRole("button", { name: "Reset zoom, 150 percent" })).toBeEnabled();
  await page.getByRole("button", { name: "Previous image" }).click();
  await expect(page.getByRole("img", { name: "First picture" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reset zoom, 100 percent" })).toBeDisabled();
  const result = await page.evaluate(() => {
    const { root, viewer, gallery, items, changes, first } = (globalThis as any).galleryTest;
    gallery.setItems([...items].reverse());
    const retained = gallery.element.querySelectorAll("button")[1] === first;
    viewer.setItems([items[1]]);
    gallery.setItems([]);
    const state = [retained, viewer.props.selected, gallery.props.selected, [...changes]];
    root.dispose();
    return [...state, viewer.disposed, gallery.disposed];
  });
  expect(result).toEqual([true, "b", null, ["a"], true, true]);
});
