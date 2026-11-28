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
  A rebuilt bundle on the feature branch also matched that baseline.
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

## Automated test evidence

The first unsharded Vitest invocation ran all 469 discovered files on
Node 24.22.3. It recorded 3,710 passing, 11 failing and 24 skipped tests
out of 3,746. Four failures came from subprocess checks in the default
sandbox. Three OSS-credit tests reported `spawnSync git EPERM`, and the
plugin-boundary test did not receive subprocess diagnostics. The remainder
involved elapsed-time guards or timeouts in 3MF import, STEP tessellation,
reference/session operations, mesh densification and CAD surface meshing.
The run shared the two-CPU executor with other validation work.

A complete Node 22.23.5 rerun with subprocess access and longer
test/hook deadlines exited successfully. Vitest reported 456 passing files,
13 skipped files, 3,721 passing tests, 24 skips and zero failures.
The command was:

```sh
npm test -- --maxWorkers=2 --testTimeout=120000 --hookTimeout=120000
```

The test changes preserve geometry assertions. The 3MF guard now measures
CPU time for its synchronous parse within the original 1.5-second budget.
The CAD surface tests allow more time to finish their existing computations.
Both affected files passed their 28-test Node 22 rerun. The OSS-credit tests
passed all six cases with working subprocess access. Densification passed
all four cases on a focused run with a 120-second runner timeout.

The initial browser CI run passed 17 scenarios, failed two and skipped the
unavailable scooter patch-network fixture. Targeted repeats passed both
failed paths after the test harness changes. Mesh Edits reads pixels from a
cropped, composited screenshot. Reverse agent tests poll queued work to
completion under the MCP job protocol. That repeat completed all twenty
fillets and verified rollback, drawing and STEP output. Across the CI run
and those repeats, 19 scenarios passed and one was skipped. The separate
visible-browser agent scenario also passed with the real window minimized
for the full 330-second wait after updating its scan query argument.

The initial standalone run executed 48 scripts beyond the curated
browser suite. Of those, 37 passed, 10 failed and the full-size text-import
stress test was interrupted. Another 29 requested uncommitted inputs.
The visible-browser test was run separately. The pick-fit standalone passed
its corrected repeat with the composited screenshot crop. All 47 non-stress
standalone scripts from that run passed across the initial run and
targeted repeats. The fixes exercised the current Move Face controls and
mesh export menu, CAD edge blocks, plane labels and grouped MCP fillet
results. The animation check waits for observable render activity within
a bounded time instead of assuming a headless frame rate. The overlap
check samples clear of the section gizmo and measures variation within
each color channel. The recorded standalone runs use generated or public
files and include the local short-link and explicit URL import paths.

On the generated STEP cube, both scan and reference import passed. The
worker produced 238,510 scan triangles and 624 reference triangles. The
signed deviation map read −0.150 mm and +0.200 mm at the two displaced
faces, with 66.6% of points within ±0.100 mm. The split-view rerun passed
under the Studio theme used by its pixel classifier. The section shadow
rerun exported four lines and four arcs in DXF, and a named STEP solid with
10 faces, four of them cylindrical.

Seven fixture-dependent workflows passed with generated substitutes:
3D measurement smoke, mouse navigation, emulated SpaceMouse, scaling,
project round-trip, sections and the support prompt. Touch and surface
appearance checks remain open. On synthetic input, the touch run missed
the expected pan displacement and subsequent tap-to-pick, and the surface
run did not meet its visual-difference checks. The original fixtures were
unavailable for those comparisons. Twenty other fixture-dependent scripts
were left unexecuted.

The full-size import cases passed when run individually with 560 MiB
targets. All 4,049,858 ASCII STL, 17,275,442 PLY and 15,456,800 OBJ
triangles loaded. The 3MF case correctly rejected its oversized expanded
archive entry. The harness now reads the current status error and exits
with failure on an exception, clearing its memory timer and closing the
browser before cleaning up.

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
page requests with no external origin. These browser paths are verified on Linux. Windows distribution, OS-wide
egress and the remaining lazy asset and plugin paths require separate
evidence.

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
