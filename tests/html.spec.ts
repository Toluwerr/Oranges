import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { AddressInfo } from "node:net";

let server: Server;
let origin: string;

const application = `
const root = createRoot(document.getElementById("mount"), { isolate: true });
applyTheme(root);
const panel = createPanel({ title: "Settings" });
const fields = createStack({ gap: 12 });
const input = createInput({ label: "Project name", value: "Website" });
const checkbox = createCheckbox({ label: "Enable notifications" });
const output = createText({ text: "Ready" });
const button = createButton({ label: "Save", onClick: () => {
  output.setProps({ text: input.props.value + (checkbox.props.checked ? " enabled" : " disabled") });
} });
fields.append(input).append(checkbox).append(button).append(output);
panel.content.append(fields);
root.append(panel);
document.getElementById("remove").addEventListener("click", () => root.dispose());
document.documentElement.dataset.ready = "true";
`;

const names = "createRoot, applyTheme, createPanel, createStack, createInput, createCheckbox, createText, createButton";
const classic = `<script src="/dist/browser.js"></script><script>const { ${names} } = UI;${application}</script>`;
const module = `<script type="module">
import { ${names} } from "/dist/index.js";
import { createRoot as coreRoot } from "/dist/core/index.js";
import { createInput as componentInput } from "/dist/components/index.js";
if (coreRoot !== createRoot || componentInput !== createInput) throw new Error("Entry point identity mismatch");
${application}
</script>`;

function documentFor(script: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>HTML integration</title></head><body><main><p>Existing page content</p><button id="remove">Remove interface</button><div id="mount"></div></main>${script}</body></html>`;
}

async function assets(directory: string, prefix: string, files: Map<string, Buffer>): Promise<void> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    const url = prefix + "/" + entry.name;
    if (entry.isDirectory()) await assets(path, url, files);
    else if (entry.name.endsWith(".js")) files.set(url, await readFile(path));
  }
}

test.beforeAll(async () => {
  const files = new Map<string, Buffer>();
  await assets("dist", "/dist", files);
  for (const name of ["basic", "workspace", "components", "showcase"]) files.set("/examples/" + name + ".html", await readFile("examples/" + name + ".html"));
  server = createServer((request, response) => {
    if (request.url === "/classic" || request.url === "/module" || request.url === "/host") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(documentFor(request.url === "/classic" ? classic : request.url === "/module" ? module : ""));
      return;
    }
    const asset = files.get(request.url ?? "");
    if (asset) {
      response.writeHead(200, { "Content-Type": request.url?.endsWith(".html") ? "text/html; charset=utf-8" : "text/javascript; charset=utf-8" });
      response.end(asset);
    } else {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

test.afterAll(async () => {
  if (server) await new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
});

for (const format of ["classic", "module"]) {
  test(`loads the compiled ${format} build from an HTML document and preserves host content`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/" + format);
    await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
    await expect(page.getByRole("textbox", { name: "Project name" })).toHaveValue("Website");
    await page.getByRole("textbox", { name: "Project name" }).fill("Workspace");
    await page.getByRole("checkbox", { name: "Enable notifications" }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Workspace enabled", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Remove interface" }).click();
    await expect(page.locator("#mount")).toBeEmpty();
    await expect(page.getByText("Existing page content")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("loads the standalone library after navigation and removes only its managed interface", async ({ page, browserName }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(origin + "/host");
  expect(await page.evaluate(() => typeof (globalThis as any).UI)).toBe("undefined");
  const client = browserName === "chromium" ? await page.context().newCDPSession(page) : null;
  async function evaluate(expression: string): Promise<unknown> {
    if (!client) return page.evaluate(expression);
    const result = await client.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    expect(result.exceptionDetails).toBeUndefined();
    return result.result.value;
  }
  const evaluated = await evaluate(`(async () => {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "/dist/browser.js";
        script.onload = () => { script.remove(); resolve(); };
        script.onerror = () => { script.remove(); reject(new Error("Library loading failed")); };
        document.head.append(script);
      });
      const root = UI.createRoot(document.getElementById("mount"), { isolate: true });
      UI.applyTheme(root);
      const count = UI.createText({ text: "0" });
      let value = 0;
      root.append(UI.createButton({ label: "Increment", onClick: () => count.setProps({ text: String(++value) }) })).append(count);
      globalThis.integrationRoot = root;
      return typeof UI.createRoot;
    })()`);
  expect(evaluated).toBe("function");
  await page.getByRole("button", { name: "Increment" }).click();
  await expect(page.getByText("1", { exact: true })).toBeVisible();
  await evaluate("integrationRoot.dispose(); delete globalThis.integrationRoot;");
  await expect(page.locator("#mount")).toBeEmpty();
  await expect(page.getByText("Existing page content")).toBeVisible();
  expect(await page.evaluate(() => document.querySelectorAll("style").length)).toBe(0);
  expect(errors).toEqual([]);
  await client?.detach();
});

test("loads the basic example and updates its counter", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("https://toluwerr.github.io/Oranges/latest/oranges.js", route => route.fulfill({ path: "dist/browser.js", contentType: "text/javascript" }));
  await page.goto(origin + "/examples/basic.html");
  await page.getByRole("button", { name: "Increment" }).click();
  await expect(page.getByText("1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByText("0", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("basic.png"), fullPage: true });
});

test("loads the workspace example and exercises its settings and project dialog", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("https://toluwerr.github.io/Oranges/latest/oranges.js", route => route.fulfill({ path: "dist/browser.js", contentType: "text/javascript" }));
  await page.goto(origin + "/examples/workspace.html");
  await expect(page.getByRole("button", { name: "View project" })).toHaveCount(3);
  await page.screenshot({ path: testInfo.outputPath("workspace.png"), fullPage: true });
  await page.getByRole("button", { name: "View project" }).first().click();
  await expect(page.getByRole("dialog", { name: "Website" })).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("tab", { name: "Settings" }).click();
  await page.getByRole("textbox", { name: "Workspace name" }).fill("Updated workspace");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  expect(errors).toEqual([]);
});

test("loads the showcase example and exercises the controls and overlays", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("https://toluwerr.github.io/Oranges/latest/oranges.js", route => route.fulfill({ path: "dist/browser.js", contentType: "text/javascript" }));
  await page.goto(origin + "/examples/components.html");
  await expect(page.getByRole("button", { name: "Open popover" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("components.png"), fullPage: true });
  await page.getByRole("slider", { name: "Completion level" }).press("End");
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Open popover" }).click();
  await expect(page.getByRole("dialog", { name: "Popover example" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog", { name: "Confirm action" })).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  expect(errors).toEqual([]);
});

test("reports unavailable hosted library instead of leaving a blank example", async ({ page }) => {
  await page.route("https://toluwerr.github.io/Oranges/latest/oranges.js", route => route.abort());
  await page.goto(origin + "/examples/basic.html");
  await expect(page.getByRole("alert")).toContainText("Oranges could not be loaded");
});

test("showcase mounts every exported component and filters its examples", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("https://toluwerr.github.io/Oranges/latest/oranges.js", route => route.fulfill({ path: "dist/browser.js", contentType: "text/javascript" }));
  await page.goto(origin + "/examples/showcase.html");
  await expect(page.locator("html")).toHaveAttribute("data-showcase-ready", "true");
  await expect(page.locator("[data-demo-error]")).toHaveCount(0);
  const actual = (await page.locator("html").getAttribute("data-showcase-factories"))!.split(",");
  const { readFile } = await import("node:fs/promises");
  const source = await readFile("src/components/index.ts", "utf8");
  const expected = [...source.matchAll(/export \{ ([^}]+) \}/g)].flatMap(match => match[1]!.split(", ")).filter(name => name.startsWith("create") && name !== "createComponent").sort();
  expect(actual).toEqual(expected);
  await page.getByRole("textbox", { name: "Find components" }).fill("DataGrid");
  await expect(page.getByRole("heading", { name: "DataGrid", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "RichTextEditor", exact: true })).toBeHidden();
  expect(errors).toEqual([]);
});
