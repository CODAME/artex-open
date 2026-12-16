# Contributing to ARTEX

ARTEX is currently in an invited-core-dev collaboration stage.

## Principles

- Open the edges, protect the core.
- Everything should serve living art.
- If a refactor does not improve artist capability, reliability, or velocity, it should be questioned.

## Repository Boundaries

- `apps/creator`: the product-facing creator application.
- `packages/artex-contract`: shared package/runtime contract. This is the first stable public seam.
- `packages/artex-shaders`: shared shader templates, examples, and reusable shader metadata.
- `packages/artex-extensions`: capability-scoped extension registration surfaces.
- `packages/artex-experiments`: sandbox tracks for unstable R&D.
- `packages/artex-core`: private core surface. Treat it as internal-only.
- `.services/`: server-side platform/admin systems. Treat them as internal-only.

Do not bypass package boundaries by importing source files across package roots. Run `npm run check:boundaries` before opening a PR.

## Local development

Run `./scripts/dev.sh` from any worktree to start `apps/creator` on a stable `http://localhost:5173/` (it stops any previous server first). Pass `runtime` to start `apps/runtime` on `:5174` instead.

## Contribution Model

- Shared layers are licensed under Apache 2.0.
- Contributors keep rights to their work and contribute it under Apache 2.0 or MIT, their choice. An MIT file carries `SPDX-License-Identifier: MIT` and the contributor's copyright line at its top; a file without one is Apache 2.0. Any other licence (GPL, non-commercial, all rights reserved) stays in the contributor's own repository, not here (owner decision, Bruno, 2026-12-15).
- ARTEX can use, modify, and evolve accepted contributions within the shared layers.
- Normal shared-layer work does not require a CLA or NDA.

## DCO Sign-off

If you contribute from outside ARTEX to the open packages (`artex-contract`, `artex-shaders`, `artex-extensions`, `artex-experiments`), sign off every commit you put up for review with the Developer Certificate of Origin:

```bash
git commit -s
```

The sign-off certifies that you have the right to submit the change under the applicable project license. Work by the ARTEX team itself (codame.com, and the agents working for it) is the company's own and carries no sign-off (owner decision, Bruno, 2026-12-12).
