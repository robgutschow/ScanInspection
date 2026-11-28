<!-- SPDX-License-Identifier: AGPL-3.0-only -->
# Development Assignment 001 baseline audit

| Item | Value |
| --- | --- |
| Repository and base | `robgutschow/ScanInspection`, `develop` |
| Baseline commit | `58d6567e6b7a96bf80ef38b6eee591e582df0b62` |
| Baseline tree | `db49e6b4f4d108c055e5daf51a88a09383e6f319` |
| Upstream | `CNCKitchen/ScanRuler`, `main` at the same commit |
| Inherited versions | ScanRuler 0.11.3, scanruler-mcp 0.6.4 |
| Work branch | `feature/baseline-audit` |
| Audit date | 2026-11-28 |

Git resolved the downstream `develop` and upstream `main` to the
same full commit. The independent reviewer also confirmed GitHub's
cross-repository comparison returned identical, zero ahead/behind and no
changed files. This establishes the shared source snapshot and history.
See the [downstream commit](https://github.com/robgutschow/ScanInspection/commit/58d6567e6b7a96bf80ef38b6eee591e582df0b62)
and [upstream commit](https://github.com/CNCKitchen/ScanRuler/commit/58d6567e6b7a96bf80ef38b6eee591e582df0b62).

## Reproduce the build and test run

The primary environment was Debian 13 x86-64 with Node 24.22.3, npm
11.19.1 and Chromium 156.0.8078.79. The inherited engine range is Node
22 or newer and upstream CI selects 22. Use a regular writable npm
cache or supply an explicit cache path to both installs.

```sh
git rev-parse HEAD
node --version
npm --version
npm ci --no-audit --no-fund
npm --prefix mcp ci --no-audit --no-fund
node scripts/check-plugin-boundary.mjs
node scripts/check-units.mjs
npm test -- --maxWorkers=2
npm --prefix mcp test
npm run build
node scripts/check-csp.mjs
npm run build:engine
CI=1 CHROME=/usr/bin/chromium SCANRULER_MCP_NO_UPDATE=1 npm run e2e:ci
```

Use `CHROME` for the executable installed locally. On a headless software
renderer, `CI=1` also enables the runner's SwiftShader flag. Tests using
browser or MCP servers require loopback access. The upstream browser CI
and standalone scripts use different scopes. See
[CI](../.github/workflows/ci.yml),
[license checks](../.github/workflows/license-check.yml) and
[development instructions](development.md).

The initial environment install failed creating the default npm cache and
emitted misleading tarball warnings. A downloaded Vite tarball matched the
lockfile SHA-512. Retrying both installs with a task-local writable
`--cache` succeeded. The registry dependency fix is recorded in the
[security audit](SECURITY_AUDIT.md).

## Build evidence

- The lockfile installs completed for both packages. The production build
  type-checked and bundled with Vite 6.4.5. A second Vite bundle matched
  all 71 files byte for byte under the primary environment and configuration.
  The SHA-256 of the sorted relative-path SHA-256 manifest was
  `907fa8edbcd17d49d8cb742a9a5ca61b1ec783e007b9d94a30ad6048784568b1`.
  `dist/` was approximately 33 MiB, including OCCT and Manifold WASM,
  local fonts and the 3MF sample. Vite reported externalized Node shims for
  browser builds, overlapping static and dynamic imports and a large app
  chunk. These are build warnings with distinct performance and packaging
  implications.
- The plugin boundary and unit-display guards passed. The static CSP check
  passed for all 10 detected workers. The headless engine built and started
  through the actual MCP stdio server, listed its supported tools and
  answered `session_state` without a viewport.
- The inherited MCP suite passed 149 tests on Node 24.22.3. It passed all
  149 again on Node 22.23.5 with the updated lock. Both npm license allowlist
  checks passed, and the updated MCP lock passed its allowlist recheck.
  See the [security audit](SECURITY_AUDIT.md) for dependency findings.

## Linux offline rehearsal

A clean exported tree with the audited MCP lock installed both packages
using `npm ci --offline` and the populated task cache. An isolated POSIX
build with `VITE_FILES_URL=` under Node 22 produced a separate static bundle.
A loopback static server applied a restrictive page CSP and the inherited
worker policy distinctions. Chromium routed external traffic to an
unavailable local proxy.

The production smoke passed local mesh import, project save and reopen, and
lazy STEP, PLY, SVG and DXF exports. A separate check observed the no-store
short-link message, loaded the bundled sample and fonts, and recorded 33
page requests with no external origin. This verifies the tested browser
paths on Linux. It does not qualify a Windows distribution, OS-wide egress
or every lazy asset and plugin workflow.

## Coverage boundaries

- The curated browser runner starts a Vite development server and a separate
  production preview. Its plugin manifests add 10 scenarios to the 9 core
  development scenarios and 1 production smoke. The patch-network scenario
  prints a skip without its local scooter scan. A zero process exit on that
  scenario is a skip.
- Vitest includes the application and both plugins. Optional acceptance
  cases and opt-in benchmarks depend on local scan/project files or
  configuration, including ball-bar, nominal/scan pair and Reverse
  engineer reference projects. Upstream comparison figures in the README
  and manual are historical.
- Browser fixtures were generated or publicly committed. The bundled
  sample 3MF is separate from the absent local fridge bracket PLY. A
  synthetic STL can exercise general linked import without substituting
  for real-scan dimensional acceptance.
- The audit checks the implemented workflows described in
  [architecture](ARCHITECTURE.md) through their available tests. Coverage
  of a component or test family does not establish every operator action
  or scanner uncertainty. See [proposed acceptance](VALIDATION_PLAN.md).
