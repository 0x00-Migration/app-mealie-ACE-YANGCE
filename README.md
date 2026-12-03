# Mealie for Dopame OS

Dopame OS migration of [Mealie](https://github.com/mealie-recipes/mealie) (`v3.32.0`, branch `mealie-next`, commit `7b04be6b885fa11994caed78a732eb3c9c9cff21`), a self-hosted recipe manager and meal planner.

## License & Attribution

- Upstream project: [mealie-recipes/mealie](https://github.com/mealie-recipes/mealie) by Hayden Kotelman and Mealie contributors.
- License: **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** — see [LICENSE](./LICENSE).

## Migration Status (Phase 0 Bootstrap)

- Official repository bootstrapped with `acdev 1.2.3` SDK and GitHub Actions CI (`check.yml`).
- Upstream minimal patches and full Python 3.14 / Nuxt 4 bundle integration are tracked in `patches/` and upcoming phases.

## Local Development

```bash
bun install --frozen-lockfile
acdev check --platform linux
acdev build
```
