import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const pageUrl = process.env.ORANGES_PAGE_URL;
if (!pageUrl) throw new Error("ORANGES_PAGE_URL is required");
const base = new URL(pageUrl.endsWith("/") ? pageUrl : pageUrl + "/");
const names = ["basic", "workspace", "components", "showcase"] as const;
let directory: string;
let server: Server;
let origin: string;

async function download(path: string): Promise<Buffer> {
  const response = await fetch(new URL(path, base), { cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(path + ": HTTP " + response.status);
  return Buffer.from(await response.arrayBuffer());
}

test.beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "oranges-downloads-"));
  for (const mode of ["examples", "offline"]) {
    await mkdir(join(directory, mode));
    for (const name of names) {
      const path = mode + "/" + name + ".html";
      const html = await download(path);
      if (mode === "examples") expect(html.equals(await readFile(path))).toBe(true);
      await writeFile(join(directory, path), html);
    }
  }

  const { version } = JSON.parse((await download("version.json")).toString("utf8"));
  const moduleBase = new URL("versions/" + version + "/", base).href;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>External module consumer</title></head><body><main id="mount"></main><script type="module">
import { createRoot, createButton, createText, applyTheme } from "${moduleBase}index.js";
import { createRoot as coreRoot } from "${moduleBase}core/index.js";
if (createRoot !== coreRoot) throw new Error("Module identity mismatch");
const root = createRoot(document.getElementById("mount"), { isolate: true });
applyTheme(root);
const value = createText({ text: "0" });
let count = 0;
root.append(createButton({ label: "Increment module", onClick: () => value.setProps({ text: String(++count) }) })).append(value);
</script></body></html>`;
  server = createServer((_request, response) => {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(html);
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
});

test.afterAll(async () => {
  if (server) await new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
  if (directory) await rm(directory, { recursive: true, force: true });
});

async function exercise(page: Page, name: typeof names[number]) {
  if (name === "basic") {
    await page.getByRole("button", { name: "Increment" }).click();
    await expect(page.getByText("1", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("0", { exact: true })).toBeVisible();
  } else if (name === "workspace") {
    await page.getByRole("button", { name: "View project" }).first().click();
    await expect(page.getByRole("dialog", { name: "Website" })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("tab", { name: "Settings" }).click();
    await page.getByRole("textbox", { name: "Workspace name" }).fill("Downloaded workspace");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Settings saved")).toBeVisible();
  } else if (name === "showcase") {
    await expect(page.locator("html")).toHaveAttribute("data-showcase-ready", "true");
    await expect(page.locator("[data-demo-error]")).toHaveCount(0);
    await page.getByRole("textbox", { name: "Find components" }).fill("DataGrid");
    await expect(page.getByRole("heading", { name: "DataGrid", exact: true })).toBeVisible();
  } else {
    await page.getByRole("slider", { name: "Completion level" }).press("End");
    await expect(page.getByText("100%", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Open popover" }).click();
    await expect(page.getByRole("dialog", { name: "Popover example" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Open dialog" }).click();
    await expect(page.getByRole("dialog", { name: "Confirm action" })).toBeVisible();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
}

for (const name of names) {
  test("runs downloaded " + name + " with the actual hosted standalone script", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const response = page.waitForResponse(new URL("latest/oranges.js", base).href);
    await page.goto(pathToFileURL(join(directory, "examples", name + ".html")).href);
    expect((await response).ok()).toBe(true);
    await expect(page.locator("#load-status")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath(name + ".png"), fullPage: true });
    await exercise(page, name);
    expect(errors).toEqual([]);
  });

  test("runs downloaded " + name + " offline with no network requests", async ({ page, context }) => {
    const errors: string[] = [];
    const requests: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    await context.setOffline(true);
    await page.goto(pathToFileURL(join(directory, "offline", name + ".html")).href);
    await expect(page.locator("#load-status")).toHaveCount(0);
    await exercise(page, name);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("imports the pinned ES module from a separate origin", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(origin);
  await page.getByRole("button", { name: "Increment module" }).click();
  await expect(page.getByText("1", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
