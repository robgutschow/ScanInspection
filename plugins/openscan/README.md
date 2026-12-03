<!-- SPDX-License-Identifier: AGPL-3.0-only -->
# OpenScan acquisition (experimental)

This optional workspace integrates the OpenScan3 firmware via its documented HTTP API, not by importing GPL firmware code. Enable Acquire in Settings, run the inspection app locally, and enter the scanner's v0.9 API root (for example http://openscan.local/api/v0.9, or the direct server /v0.9). Browser mixed-content, local-network and CORS policies may require local HTTP serving or a trusted local proxy. Do not disable browser security.

The preview lists scanner projects and links to the photo or existing model ZIP endpoints. Capture using the firmware's native interface, reconstruct photos offline with a separately installed tool, and import the resulting supported mesh. Model ZIP availability depends on the scanner project. Import prompts for confirmation; confirm scale against a reference artifact and select the correct units.

Upstream: https://github.com/OpenScan-org/OpenScan3 (GPL-3.0); API reviewed in openscan_firmware/routers/v0_9/projects.py. No new dependencies. No cloud upload, motion commands, automated reconstruction, or qualified measurements are implemented. Keep the scanner on a trusted isolated network; local host validation is not a security boundary, and the firmware's own cloud settings must be disabled independently. Do not commit inspection data to source control.

Verification: run npm test, npm run build, the repository boundary and units checks, and npm run e2e:ci before merging. Validate the new tab and real scanner connection on the target workstation. Hardware integration remains gated on physical safety checks and calibration.
