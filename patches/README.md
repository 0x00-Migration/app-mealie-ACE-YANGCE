# Upstream Patches for Mealie

Minimal, reproducible unified-diff patches applied on top of upstream Mealie (`mealie-recipes/mealie`, branch `mealie-next`, commit `7b04be6b885fa11994caed78a732eb3c9c9cff21`, version `3.32.0`, `AGPL-3.0-only`) for Dopame OS runtime compatibility.

## Patch Index

1. **`0001-lazy-import-ldap.patch`**
   - **Target**: `mealie/core/security/security.py`
   - **Purpose**: Moves `from mealie.core.security.providers.ldap_provider import LDAPProvider` from module top-level into `if settings.LDAP_ENABLED:` inside `get_auth_provider()`.
   - **Why**: Upstream imports `python-ldap` unconditionally at startup, which requires native `libldap2` / `libsasl2` shared libraries. Lazy-importing allows Mealie FastAPI (`mealie.app:app`) to start and run cleanly on Python 3.14 without installing `python-ldap` or `libldap2`.

2. **`0002-disable-pwa-sw.patch`**
   - **Target**: `frontend/nuxt.config.ts`
   - **Purpose**: Removes `@vite-pwa/nuxt` from `modules`, removes the `<link rel="manifest" href="/manifest.webmanifest">` head tag, and removes the `pwa: { ... }` Workbox configuration block.
   - **Why**: Dopame OS disallows Service Workers in packaged apps. Keeping `ssr: false` static SPA generation intact produces a clean static `dist/` bundle with zero Service Workers (`sw.js` / `workbox-*.js`), zero manifest links, and unchanged same-origin `/api/*` routing.

## Applying Patches

From inside `upstream/`:

```bash
patch -p1 --batch --forward < ../patches/0001-lazy-import-ldap.patch
patch -p1 --batch --forward < ../patches/0002-disable-pwa-sw.patch
```
