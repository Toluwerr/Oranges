import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const pkg = JSON.parse(await readFile("package.json", "utf8"));
const root = await import(pkg.name);
const core = await import(`${pkg.name}/core`);
const components = await import(`${pkg.name}/components`);
const layout = await import(`${pkg.name}/layout`);

for (const key of ["createElement", "adoptElement", "createRoot"]) {
  assert.equal(typeof root[key], "function");
  assert.equal(root[key], core[key]);
}

assert.equal("createMount" in root, false);

for (const [key, entry] of Object.entries(pkg.exports)) {
  if (typeof entry === "string") {
    await access(entry);
    continue;
  }
  await access(entry.types);
  await access(entry.import);
  await import(key === "." ? pkg.name : `${pkg.name}/${key.slice(2)}`);
}

const browser = {};
runInNewContext(await readFile("dist/browser.js", "utf8"), browser);
assert.equal(typeof browser.UI.createElement, "function");
assert.equal(typeof browser.UI.adoptElement, "function");
assert.equal(typeof browser.UI.createRoot, "function");
assert.equal("createMount" in browser.UI, false);

for (const key of ["createBox", "createContainer", "createSpacer"]) {
  assert.equal(typeof root[key], "function");
  assert.equal(root[key], layout[key]);
  assert.equal(typeof browser.UI[key], "function");
}

const factories = Object.keys(components).filter(key => key.startsWith("create") && key !== "createComponent");
assert.equal(factories.length, 92);
for (const key of Object.keys(components)) {
  assert.equal(root[key], components[key], `Root component export: ${key}`);
  assert.equal(typeof browser.UI[key], typeof components[key], `Browser component export: ${key}`);
}
for (const key of factories) assert.equal(typeof browser.UI[key], "function");

const upstream = JSON.parse(await readFile("node_modules/lucide-static/icon-nodes.json", "utf8"));
const { readdir } = await import("node:fs/promises");
const expectedNames = (await readdir("node_modules/lucide-static/icons"))
  .filter(file => file.endsWith(".svg")).map(file => file.slice(0, -4)).sort();
assert.deepEqual([...root.iconNames], expectedNames);
assert.deepEqual(Array.from(browser.UI.iconNames), expectedNames);
assert.ok(Object.keys(upstream).every(name => root.iconNames.includes(name)));
assert.equal(typeof browser.UI.createIcon, "function");
await access("dist/LUCIDE-LICENSE.txt");

assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0, "No runtime package dependencies");
for (const key of Object.keys(root)) {
  assert.equal(typeof browser.UI[key], typeof root[key], `Standalone export: ${key}`);
}
assert.deepEqual(Object.keys(browser.UI).sort(), Object.keys(root).sort());
