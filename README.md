# Oranges

A DOM UI library with a fixed visual system, typed components and explicit resource ownership. Use individual components or compose complete interfaces without a framework.

86 components, 2,025 icon names, no runtime dependencies.

## Start

Save this as an HTML file and open it with network access.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Oranges</title>
</head>
<body>
  <script src="https://toluwerr.github.io/Oranges/latest/oranges.js"></script>
  <script>
    const root = UI.createRoot(document.body, { isolate: true });
    UI.applyTheme(root);
    root.append(UI.createButton({
      label: "Continue",
      onClick: () => alert("Ready")
    }));
  </script>
</body>
</html>
```

Use `root.dispose()` to remove the interface and its managed resources. Existing host content is preserved.

For reproducible integration, pin a version. See [Hosted distribution](docs/hosting.md) for URLs and ES module usage.

## Examples

Open the hosted examples or download their HTML source and open it in a browser with network access. The examples load the library from its hosted standalone URL; no local build or server is required.

| Example | Open | Offline | Source |
| --- | --- | --- | --- |
| Basic | [Open](https://toluwerr.github.io/Oranges/examples/basic.html) | [HTML](https://toluwerr.github.io/Oranges/offline/basic.html) | [Source](examples/basic.html) |
| Workspace | [Open](https://toluwerr.github.io/Oranges/examples/workspace.html) | [HTML](https://toluwerr.github.io/Oranges/offline/workspace.html) | [Source](examples/workspace.html) |
| Components | [Open](https://toluwerr.github.io/Oranges/examples/components.html) | [HTML](https://toluwerr.github.io/Oranges/offline/components.html) | [Source](examples/components.html) |

The examples use the compiled library, not a separate mock implementation. The deployment also generates self-contained offline copies at `offline/` for use without network access. See [Hosted distribution](docs/hosting.md).

## Build

Requires Node.js 22.12 or newer for development.

```sh
npm install
npm run build
```

The output contains ES modules, TypeScript declarations and a standalone script. The standalone distribution exposes `UI`. Loading the library does not create an interface.

## Reference

| Area | Documentation |
| --- | --- |
| Core | [Elements and roots](docs/core.md) |
| Appearance | [Fixed design system](docs/theme.md) |
| Layout | [Containers and sizing](docs/layout.md) |
| Components | [Component inventory and API](docs/components.md) |
| Composition | [Ownership and composition](docs/composition.md) |
| Interaction | [Input and focus](docs/interaction.md), [Overlays](docs/overlay.md) |
| Motion | [Transitions](docs/motion.md) |
| Integration | [Hosted distribution](docs/hosting.md), [Distribution and mounting](docs/integration.md), [Runtime requirements](docs/runtime.md) |
| Development | [Builds and validation](docs/development.md) |

## Release status

The current development pre-release is `0.1.0-alpha.14`. Hosted versions are published after verification. Registry publication remains disabled. The package identifier is provisional. The API may change before a stable release. Current automated coverage spans Chromium, Firefox and WebKit; physical-device and assistive-technology validation is not complete.

Lucide icon assets are bundled with their upstream license.
