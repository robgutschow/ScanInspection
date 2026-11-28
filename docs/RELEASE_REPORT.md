<!-- SPDX-License-Identifier: AGPL-3.0-only -->
# ScanInspection V0.1.0 release report

Development Assignment 001 is a baseline review for
`develop`. V0.1.0 release acceptance remains open. The source baseline is
ScanRuler 0.11.3 at `58d6567e6b7a96bf80ef38b6eee591e582df0b62`.

## Review package

- [Architecture](ARCHITECTURE.md) records the upstream application, data
  flow, extension points and inherited operator capabilities.
- [Baseline audit](BASELINE_AUDIT.md) identifies the revision, reproducible
  commands and available evidence.
- [Security audit](SECURITY_AUDIT.md) records runtime and build-time network
  paths, the MCP dependency remediation and the Windows deployment design.
- [Roadmap](DEVELOPMENT_ROADMAP.md), [validation plan](VALIDATION_PLAN.md)
  and [agent standards](../AGENTS.md) define development ownership and release
  gates. The branch changes documentation, test harnesses and the MCP lockfile.

## License, attribution and distribution

The upstream AGPL-3.0-only license, copyright and SPDX notices, README,
commercial terms, CLA, logos and attribution remain in the repository.
Keep corresponding source, build instructions, and third-party notices
available with the distributed application. Preserve SIL OFL 1.1 font
notices, upstream meshStep attribution and AGPL terms, and the Open
CASCADE LGPL-2.1 exception, source pointer and replaceable WASM asset.
The upstream npm allowlist exempts the exact `meshstep@0.1.1` version.
The Open CASCADE kernel terms are documented separately from its JS wrapper.
See [license](../LICENSE), [upstream terms](../COMMERCIAL.md),
[contribution policy](../CONTRIBUTING.md) and
[reverse plugin notices](../plugins/reverse/README.md#licences-open-cascade).

Before distribution, review inherited trademarked branding and the
redistribution terms for bundled sample assets. Confirm that the downstream
release and contribution workflow has its own policy and permissions.
The inherited CLA and release jobs are scoped to the upstream repository.
See [CLA workflow](../.github/workflows/cla.yml) and
[release workflow](../.github/workflows/release.yml).

## Independent review

An independent reviewer verified upstream provenance, reviewed the six
audit documents and agent standards, and reviewed the dependency and test
harness changes. The release owner still needs to approve the exact Windows
package and its evidence.

## Release gates

| Gate | Disposition |
| --- | --- |
| Baseline change review | Ready for review against `develop`. The audit records the passing Linux build, Node and MCP suites, curated browser results and full-size import cases. |
| Windows 11 deployment | Open. Build and test the local distribution on clean Windows with non-loopback egress denied. Record hashes, runtime requirements and request evidence. |
| Numerical acceptance | Open. Complete release-case coverage and resolve unavailable real-scan fixtures and the standalone touch and surface checks. |
| Distribution | Open. Confirm identity, asset rights, licensing package and matching source. Approve the final artifacts and release report before tagging. |

The inherited app and MCP versions identify the audited build. Tagging and
publishing require approval of the V0.1.0 release evidence.
