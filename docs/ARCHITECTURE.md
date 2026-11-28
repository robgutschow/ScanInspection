<!-- SPDX-License-Identifier: AGPL-3.0-only -->
# ScanInspection architecture

The V0.1.0 development baseline is CNC Kitchen ScanRuler 0.11.3. The starting
`develop` and upstream `main` refs resolved to the same commit, so the
following inventory describes inherited implementation. See the
[baseline audit](BASELINE_AUDIT.md) for execution evidence.

## Application boundaries

| Layer | Responsibility |
| --- | --- |
| [Browser entry](../src/main.tsx), [UI](../src/ui), [viewer](../src/viewer) | Vite serves a React 19 and TypeScript application. Three.js renders the scan, reference, sections, findings and sketch geometry. The viewer owns navigation, camera and picking. |
| [Application workflows](../src/app), [state](../src/state) | Coordinate sources and workspaces, stage imports, route view and worker updates, manage Zustand stores, and record undo, project and recovery state. |
| [Core](../src/core) | Typed geometry, parsers, fitting, dimensions, GD&T, alignment, fields, thickness, 2D extraction, and export. Numerical routines are usable from tests without the browser scene. |
| [Worker client](../src/core/workerClient.ts), [worker RPC](../src/core/workerRpc.ts) | Module workers handle costly work and transfer typed buffers. Separate workers cover tasks such as mesh processing, alignment pools, 2D edges, project archives and CAD. Runtime assets include local WebAssembly. |
| [Plugin API](../src/plugins/api.ts), [registry](../src/plugins/registry.ts), [worker registry](../src/core/workerPlugins.ts) | Vite discovers plugin modules by glob. Plugins register workspaces, overlays, commands, state, undo and project extensions, and optional worker operations. Core callers use the registered interfaces. |
| [Commands](../src/commands), [headless engine](../src/headless), [MCP](../mcp) | A typed command registry shares operations with the UI. The separate Node helper carries MCP over stdio and pairs with the browser over loopback HTTP/WebSocket. The optional Node engine runs supported session, file and modeling commands without a browser. Scan opening and rendering require the browser mode. |

## Data flow and persistence

Local file selection or drag-and-drop reaches the import queue and parsers.
Supported 3D files become normalized meshes with internal lengths in
millimetres. Worker-backed geometry operations generate fits, transformed
meshes, or fields for application stores and rendering. Presentation converts
lengths to the user's selected units. UI, saved project and command API
conventions are documented in the [manual](manual.md) and [development guide](development.md).

`.scanruler` is a ZIP archive with the original input members and a
`project.json` manifest (current schema 2). Registered plugins can add
sections and files. Recovery checkpoints use IndexedDB and preferences use
localStorage. The portable project, browser recovery and in-session undo each
have separate lifecycles. File exports and clipboard reports originate in the
browser. See the [project code](../src/core/project) and
[recovery storage](../src/app/recoveryStorage.ts).

## Existing capabilities

| Area | Inherited implementation |
| --- | --- |
| Inputs and outputs | Scan/reference STL, PLY, OBJ, 3MF, GLB, STEP. Supported color and texture paths include OBJ sidecars, 3MF and GLB. PNG/JPEG flatbed images, project archives, linked imports and bundled sample. Outputs include analytic element and section STEP, STEP solid CAD, STL/3MF mesh, PLY/XYZ point cloud, full-scale SVG/DXF, CSV and clipboard reports. |
| 3D metrology | Automatic surface growth and picked/window/lasso/brush selection. Best-fit sphere, cylinder, cone, torus, plane and circle, with residuals, sigma and form metrics. Supports 3D points, lines, datum planes and constructed elements. Distance, angle, nominal tolerance and form/orientation/location GD&T checks. Guided 3-2-1 datums, automatic or symmetry alignment, scale, section and projected shadow geometry. |
| Comparison and inspection | STEP or mesh nominal, picked-point registration, automatic best fit and marked local refinement. Signed scan-to-reference or scan-to-fitted-element maps, range, statistics, probes/pins, volume errors and exaggerated deformation. Ray and sphere wall-thickness methods, histogram, range, probes and maps. |
| 2D measurement | Flatbed edge extraction with subpixel output, calibration/scanner profiles and uncalibrated state. Mesh sections, projected outlines and section contours. Fits for points, lines, circles, arcs and splines, construction and datum alignment, dimensions, curvature and sheet exports. |
| Visualization | Orthographic/standard and linked split views, orbit/pan/zoom with configurable mouse schemes, touch and supported SpaceMouse integration, clipping and cutaways, visibility, opacity, shading/mesh overlays, textures, picks, labels and map overlays. |
| Mesh Tools | Edited copies and scan comparison, island removal, marked deletion, normal flip, planar cut, mirror, stretch, hole fill, smoothing/densification, shrink/expand, Boolean, hollow/shell, wrap, trim to scan and tolerance-driven reduction. Uses meshoptimizer and Manifold WASM. |
| Reverse engineer | Blank-stage or scan-backed parametric models using section-derived sketches, fitted chains, dimensions and constraints. Extrusion/revolution, holes/threads, fillet/chamfer, shell/draft, mirror/pattern, loft/sweep, body operations, fitted surfaces and B-spline patch networks. STEP solid export and mesh comparison. Uses the OCCT WASM kernel and retains feature history. |
| Shared workflow | Transactional imports, editing and undo/redo, guided hints, activity reporting, project/recovery state, optional agent commands and headless subset. |

Detailed behavior and limitations are in the [main manual](manual.md),
[Reverse engineer manual](../plugins/reverse/README.md),
[Mesh Tools manual](../plugins/mesh-tools/README.md) and
[MCP documentation](../mcp/README.md).

## Deployment boundary

The primary build is `dist/`, a static, HTTP-served app with lazy JS and
WASM, worker scripts and local assets. Cloudflare Workers Assets and a Linux
nginx container are inherited hosting options. The optional MCP package has
its own dependencies and runtime. Build and hosting risks, browser storage,
and the proposed Windows package are covered in the [security audit](SECURITY_AUDIT.md).

GLB geometry must be self-contained and uncompressed by Draco. Cloud-only PLY
without faces is outside the mesh measurement path. GD&T support covers the
listed characteristics in the [manual](manual.md#gdt-form-orientation-and-location)
and includes Gaussian-fit form values. Use the test evidence for individual
numerical claims.
