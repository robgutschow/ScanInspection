<!-- SPDX-License-Identifier: AGPL-3.0-only -->
# Security and offline deployment audit

Scope is the ScanRuler 0.11.3 code inherited by ScanInspection on `develop`.
This review covers repository-defined network paths, dependencies and
deployment controls. Validation status is in the [baseline audit](BASELINE_AUDIT.md).

## Network inventory

| Trigger | Destination and behavior | Offline treatment |
| --- | --- | --- |
| Load the application | Hosting origin serves scripts, workers, lazy JS/WASM, icons, theme and font files. Load sample fetches `samples/fridgeBracket_01-reduced.3mf` from the same origin. | Serve the complete build from loopback. No runtime font or package CDN is referenced by the reviewed app source. |
| Open `/s/<name>` | Tracked `.env` supplies `https://files.scanruler.com/` (upstream public R2 file store). The Docker build strips that default unless a build argument supplies a store. | Set `VITE_FILES_URL` to empty at build time and confirm a short link shows the no-store error without attempting a request. |
| Open `?open=<url>` | Browser issues an HTTP(S) GET subject to CORS and CSP. Relative URLs resolve against the app. Opening a crafted page URL can trigger the fetch. A streamed response size limit also applies. | Omit external links from offline workflows and enforce the policy at the host/browser network boundary. For a packaged offline profile, constrain CSP `connect-src` to the needed local schemes and origins. |
| Pair with an agent | Loopback probe and authenticated WebSocket to the MCP helper, normally `127.0.0.1:7317`. The MCP client's model provider can receive files, geometry, results, pictures, notes or filenames retrieved by the agent. | Leave the helper out of the core package. For optional local automation use an explicitly local client/model, restrict allowed origins, retain loopback binding and disable update checks. |
| MCP opens a browser | Pairing uses `https://scanruler.com/` by default, or the local origin when `--serve` is specified. | Supply a local app URL or serve locally. |
| Eligible MCP package starts | Background npm registry query for `scanruler-mcp/latest`, with optional prefetch and activation on a later start. Pinned releases and Git checkouts have different updater behavior. | Use `--no-update` or `SCANRULER_MCP_NO_UPDATE=1` with a staged local copy. Avoid `npx …@latest` on the disconnected system. |
| User follows links | GitHub upstream/source and third-party notices, CNC Kitchen, PayPal, Ko-fi, geni.us, Cloudflare privacy and EC imprint links navigate externally. | Preserve attribution links and keep them outside the disconnected acceptance workflow. OS egress controls still apply to navigation. |
| Install, CI, publish | npm registry for both locks, audit requests and license checker, GitHub Actions and runner browser, container base image registry, Cloudflare Wrangler and optional R2 publication. | Build on a connected staging host. Pin tools, stage a validated archive, verify transfer hashes, and avoid contacting deployment services from the target. |

No analytics SDK, beacon, hosted font loader, application telemetry endpoint
or mandatory external runtime API was found in the reviewed source. Hosting
and browser/OS activity are separate from the application audit. Clipboard,
IndexedDB, localStorage and the Gamepad API for SpaceMouse are browser APIs. XML/SVG
namespace literals are identifiers. See [address import](../src/app/addressOpen.ts),
[sample loader](../src/app/sampleScan.ts), [bridge](../src/commands/bridge.ts),
[MCP launcher](../mcp/src/main.js) and [updater](../mcp/src/update.js).

## Exposure and controls

- Local source files can remain in project archives, browser recovery and
  exported artifacts. Recovery prunes by age and count (14 days and 10
  checkpoints). Browser profiles, artifact cleanup and test logs need the
  same data handling as inputs. MCP argument tracing can retain portions of
  tool calls and results on disk. See [recovery](../src/app/recoveryStorage.ts)
  and [MCP trace](../mcp/src/trace.js).
- The upstream browser warns before enabling the agent connection. MCP uses
  origin and token checks. Its normal bind is loopback and the host can be
  changed by configuration. The nginx Compose app port is published on all
  interfaces by default, while Compose maps the MCP port to loopback.
  See [MCP link](../mcp/src/link.js), [relay](../mcp/src/relay.js) and
  [Compose](../docker-compose.yml).
- Cloudflare and nginx specify CSP, framing, referrer and MIME protections.
  Three worker routes allow `unsafe-eval` for Emscripten bindings while
  the page has an independent CSP. Vite preview and MCP's static server
  serve the app for local checks with their own header behavior. Inspect
  actual HTML and worker response headers on the release server.
  See [Cloudflare headers](../public/_headers), [nginx](../docker/nginx.conf)
  and [CSP check](../scripts/check-csp.mjs).
- Files and archives reach parsers and WASM through user-controlled imports.
  Project format/version checks and the address download limit are existing
  controls. Run bounded malformed-file, import rollback and memory-limit
  tests with synthetic fixtures before shipping. A dependency audit covers
  published advisories available to the registry at the time of the run.

## Windows 11 offline deployment

Proposed V0.1.0 distribution is the static build plus a pinned HTTP server
binding to `127.0.0.1`, with Edge or Chrome and WebGL2. Start with the
browser-only package. Serve from the origin root with correct JS, WASM
(`application/wasm`), WOFF2 and image MIME types, and test lazy chunks and
worker-specific CSP after restart. Preserve one loopback origin and port for
recovery, and grant access only to the intended Windows user. A local Node
helper with `--serve <dist> --no-update` is available for evaluation, with
the MCP bridge and header behavior considered separately. The inherited
Linux Docker stack would require staged images and a Windows container-host
solution such as WSL2; it is an alternative deployment to qualify separately.

Build with locked dependencies and a recorded Node/npm pair; retain the full
`dist/` tree, checksums, a dependency manifest, license notices, and matching
corresponding source. If disconnected rebuilding is required, stage the exact
Windows toolchain and platform-specific npm packages and prove `npm ci
--offline` from an empty checkout with the staged cache, followed by build
and tests. Verify cold-start and all local workflows on clean Windows 11
with external egress denied. Capture browser requests, worker responses and
OS network observations. The [validation plan](VALIDATION_PLAN.md) defines
the acceptance evidence.

## Dependency findings and remediation

The npm registry audit on 2026-11-28 reported zero findings in the browser
lockfile. The inherited MCP lockfile had two moderate package findings
covering seven advisories: `@hono/node-server` 2.1.4 and `hono` 4.13.13.
Both come from the MCP SDK. ScanRuler's helper uses stdio, Node HTTP and
`ws` for its normal transport. The dependency update addresses the audit
findings without changing the helper's direct dependency declarations.
An audit of the updated lockfile, with versions 2.1.11 and 4.13.23, reported
zero findings. The results are a dated registry snapshot. Relevant upstream
notices include [node-server](https://github.com/advisories/GHSA-qv5m-9pm6-hqp3)
and [Hono](https://github.com/advisories/GHSA-4m76-xfj5-7975).
