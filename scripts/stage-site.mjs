import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { stageExamples } from "./stage-examples.mjs";

const [buildDirectory, archiveDirectory] = process.argv.slice(2);
if (!buildDirectory || !archiveDirectory) throw new Error("Provide verified build and distribution archive directories");

const build = resolve(buildDirectory);
const archive = resolve(archiveDirectory);
if (build === archive || archive === resolve(".")) throw new Error("Distribution archive must be separate from the source");
const { version } = JSON.parse(await readFile(join(build, "package.json"), "utf8"));
if (typeof version !== "string" || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error("Invalid publication version");
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function manifest(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(directory, entry.name);
    const relative = prefix + entry.name;
    if (entry.isDirectory()) result.push(...await manifest(path, relative + "/"));
    else if (entry.isFile()) result.push([relative, createHash("sha256").update(await readFile(path)).digest("hex")]);
    else throw new Error("Unexpected distribution entry: " + relative);
  }
  return result;
}

const staging = await mkdtemp(join(tmpdir(), "oranges-build-"));
try {
  const candidate = join(staging, "distribution");
  await cp(join(build, "dist"), candidate, { recursive: true });
  await rename(join(candidate, "browser.js"), join(candidate, "oranges.js"));
  for (const file of ["oranges.js", "index.js", "index.d.ts", "LUCIDE-LICENSE.txt"]) {
    if (!(await stat(join(candidate, file))).isFile()) throw new Error("Missing distribution file: " + file);
  }
  const versions = join(archive, "versions");
  const destination = join(versions, version);
  await mkdir(versions, { recursive: true });
  if (await exists(destination)) {
    if (JSON.stringify(await manifest(destination)) !== JSON.stringify(await manifest(candidate))) {
      throw new Error("Version " + version + " already exists with different files. Increment the package version.");
    }
  } else {
    await cp(candidate, destination, { recursive: true, errorOnExist: true, force: false });
  }
  const latest = join(archive, "latest");
  await rm(latest, { recursive: true, force: true });
  await cp(destination, latest, { recursive: true });
  await stageExamples(build, archive);
  await writeFile(join(archive, ".nojekyll"), "");
  await writeFile(join(archive, "version.json"), JSON.stringify({ version }, null, 2) + "\n");
  await writeFile(join(archive, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Oranges</title>
<style>body{font:16px system-ui,sans-serif;background:#F5EFE4;color:#362D24;max-width:640px;margin:48px auto;padding:0 24px}a{color:#97421D}</style>
</head>
<body>
<h1>Oranges</h1>
<p>Version ${version}</p>
<p><a href="latest/oranges.js">Standalone script</a> · <a href="latest/index.js">ES module</a></p>
<p><a href="versions/${version}/oranges.js">Versioned standalone script</a></p>
<h2>Examples</h2>
<ul>
<li><a href="examples/basic.html">Basic</a> (<a href="offline/basic.html" download>offline</a>)</li>
<li><a href="examples/workspace.html">Workspace</a> (<a href="offline/workspace.html" download>offline</a>)</li>
<li><a href="examples/components.html">Components</a> (<a href="offline/components.html" download>offline</a>)</li>
<li><a href="examples/showcase.html">Showcase</a> (<a href="offline/showcase.html" download>offline</a>)</li>
</ul>
<p><a href="https://github.com/Toluwerr/Oranges">Source and documentation</a></p>
</body>
</html>
`);
  process.stdout.write("Prepared hosted distribution " + version + "\n");
} finally {
  await rm(staging, { recursive: true, force: true });
}
