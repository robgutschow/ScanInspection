<!-- SPDX-License-Identifier: AGPL-3.0-only -->
# ScanInspection development roadmap

V0.1.0 starts from the inherited ScanRuler 0.11.3 implementation. The
[architecture inventory](ARCHITECTURE.md) identifies the available
workspaces. The items below are proposed engineering work.

| Order | Work | Exit evidence |
| --- | --- | --- |
| 1. Baseline and independent review | Land the audit and narrowly scoped fixes through `develop`. Preserve the upstream source, notices, format behavior and numerical results. | Reproducible build, test counts and skip reasons, dependency and network inventory, and reviewed PR. |
| 2. Reproducible Windows packaging | Pin staging toolchain and static server, serve the complete build on loopback, set a no-store build configuration, constrain network policy, and test the optional MCP package separately. Capture artifact hashes and a dependency inventory. | Fresh Windows 11 test record, disconnected workflow and egress verification, and a reinstall/recovery run. |
| 3. Inspection confidence | Add redistributable fixtures for tests that depend on uncommitted scans. Establish numerical error budgets for fitted dimensions, datums, thickness, signed deviation, mesh reduction and STEP round-trips. | Independent expected values and reproducible pass/fail records. Classify remaining acceptance gaps. |
| 4. Distribution readiness | Resolve downstream naming and branding, review license and fixture redistributability, and package attribution and corresponding source. Decide downstream contribution and publishing rules independently of upstream's guarded jobs. | License/asset inventory, verified package and source manifests, and an approved release report. |
| 5. Interface work after baseline review | Scope operator-facing changes with validated workflows in hand. Preserve project and command compatibility and reuse existing geometry and workers. | Specific workflow and regression evidence for each proposed change. |

The milestone version is for ScanInspection. The inherited application and
MCP metadata remain the provenance for the baseline. Keep regulatory,
calibration and production acceptance claims outside release messaging
until separate evidence supports them.
