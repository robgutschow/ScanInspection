<!-- SPDX-License-Identifier: AGPL-3.0-only -->
# V0.1.0 validation plan

For results already obtained and the exact starting revision, see the
[baseline audit](BASELINE_AUDIT.md). The acceptance work below is proposed
for the ScanInspection release candidate.

## Execution and evidence

1. Use a clean checkout of the named commit and record the Node, npm, OS,
   architecture, browser and GPU versions and any runtime overrides.
2. Run lockfile installs, the Vitest and MCP suites, the plugin boundary
   and display-unit guards, the production and headless builds, the CSP
   check and browser CI. Run both dependency license checks. Record
   command, exit code, pass/fail/skip counts and reasons. Retain failure
   logs and browser artifacts with the test record.
3. Use generated geometry and images, or public artifacts with documented
   provenance and permission. Record fixture hash, units, generation
   parameters and seed. Exclude proprietary, CUI and ITAR-controlled inputs
   and outputs from workstations, agents, logs and CI.
4. For algorithm changes, compare base and candidate on the same fixtures.
   Record raw errors, sample counts, geometry scale, coordinate frame and
   distributions as well as pass/fail. Use analytic or independently
   computed references. Approve thresholds before running acceptance.
   Include degeneracy and units cases, and keep existing numerical
   tolerances unless the change has an independently reviewed justification.

## Proposed release cases

Thresholds here are candidate criteria for generated geometry. They do
not establish scanner or instrument accuracy. If tessellation, rasterization
or solver error materially affects a case, record its modeled error budget
before freezing the fixture and its threshold.

| Workflow | Fixture and acceptance evidence |
| --- | --- |
| Import and units | Same known 25.4 mm edge in millimetre, inch and metre fixtures. Check format-specific defaults, display conversion, and internal/API millimetres. Check multi-file OBJ/texture and GLB axis conversion. Compare expected bounding boxes within 0.001 mm on exact vertices. A rejected file leaves the preceding project usable. |
| 3D fits and dimensions | Seeded spheres, cylinders, planes, cones, tori and planar circles with exact ideal points plus controlled noise and partial coverage. Check center, radius and separation within 0.01 mm and directions within 0.1° for clean nondegenerate fixtures. Check sampling, residual signs and distributions, small/degenerate selections, and stable reporting in inches. |
| Datums and GD&T | Known form offsets and datum rotations, with cases on both sides of the specified tolerance. Confirm sign, zone calculation, datum order and pass/fail against independently calculated results. Include a translated and rotated exact part with asymmetric features. |
| Alignment and signed deviation | Known rigid transform of an asymmetric block/plate and a STEP cube with +0.20 mm and −0.15 mm face offsets. Check signed interior samples within 0.01 mm and recover a known pose within 0.01 mm/0.1° on clean input. Exercise symmetry, manual pick, local fit, thin faces and outliers. |
| Wall thickness and volume | Closed plates/shells of known thickness, open shell, and a Boolean boss and pocket. Check interior thickness within 0.01 mm on planar fixtures, meaningful invalid-sample reporting, volume sign and comparison against analytic volume with a declared mesh-discretization budget. |
| 2D and sections | Render a calibrated grid with known pixel pitch and a known section normal through a sphere. Compare dimensions to the grid or analytic section with a predeclared pixel/mesh error budget. Verify uncalibrated warning, SVG/DXF 1:1 geometry and CSV values. |
| Visualization and recovery | Verify clipping, color scales, pins, split-view synchronization, undo/redo, camera interaction and local recovery. Round-trip a schema-2 project and an older supported fixture, including plugin data and related inputs. Check user-facing behavior on malformed or newer archives. |
| Mesh tools | Use a watertight cube, a holed mesh and a known displaced region. Check topology and bounds before/after edits, watertight outputs where specified, reduction distance against declared tolerance, and preservation of the original through reset and undo. |
| Reverse engineering | Create a constrained parametric bracket with a through-hole from an analytic section. Export and reimport STEP. Assert valid closed solid, expected dimensions, body count and volume within 0.1% on the analytic fixture. Exercise replay, CAD operations and comparison. Use a public or analytic freeform fixture for the patch-network workflow. |
| Optional automation | Exercise permitted and denied pairing, disabled updates, local paths and data boundary. Compare browser and headless commands where both support the same operation. |
| Windows 11 offline | Cold-start a fresh machine/profile with non-loopback egress denied. Verify WebGL2, local fonts and WASM, import both mesh and STEP, fit and compare, measure thickness, open 2D, edit mesh, build/export STEP, and save, reopen and recover a project. Restart and repeat from the final package. Capture request origins, MIME/CSP headers, OS egress observations and hashes. |

## Approval

The independent reviewer checks the fixture assumptions, reproducibility,
changed files and limitations, and identifies any tests that need rerunning.
The release owner verifies the exact package, license and attribution
contents, records accepted residual gaps, and signs off on the Windows
evidence before publishing. See [release report](RELEASE_REPORT.md).
