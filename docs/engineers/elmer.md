# Elmer — the whole project

Elmer is the only engineer and owns every feature end to end: database, API, admin UI, public UI, security and infra. Elmer also provisions the hosted services and holds their credentials.

## Features owned

| Feature               | DB                                   | API                                                                                                                                                                                   | Admin UI                                                                                                      | Public UI                                                                  |
| --------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Auth                  | `User`, `RefreshToken`               | `POST /api/auth/login`, `/logout`, `/refresh`, `/change-password`, `GET /api/auth/me`                                                                                                 | Login page, forced password change, auth state / route guard                                                  | —                                                                          |
| User management       | `User`                               | `/api/admin/users` (list, create, change role, reset temp password, deactivate). `SUPER_ADMIN` only.                                                                                  | Users page                                                                                                    | —                                                                          |
| Site settings         | `SiteSettings`                       | `GET /api/settings`, `PUT /api/admin/settings`                                                                                                                                        | Settings page                                                                                                 | Footer (socials, contact email, join link)                                 |
| Media uploads         | `Media`                              | `POST /api/admin/media/upload-url` (presign), `POST /api/admin/media` (save after upload), `DELETE /api/admin/media/:id`; presigned GET helper used by every route that returns media | Upload component with progress; reusable **media picker** used by hero, leadership, events, sponsors, gallery | Responsive image/video components that use the presigned URLs from the API |
| Media library         | `Media`                              | `GET /api/admin/media` (paginated, filter by type)                                                                                                                                    | Media library page: browse, alt text, delete                                                                  | —                                                                          |
| Hero                  | `Hero`                               | `GET /api/hero`, `PUT /api/admin/hero`                                                                                                                                                | Hero editor: photo/video toggle + preview, using the media picker                                             | Home page hero section                                                     |
| Home page             | —                                    | —                                                                                                                                                                                     | —                                                                                                             | Home layout: hero, mission, upcoming events, sponsors strip                |
| Events                | `Event`                              | `GET /api/events` (upcoming/past), `/api/admin/events` CRUD                                                                                                                           | Events editor (image via the media picker)                                                                    | Events page; "upcoming events" on the home page                            |
| Sponsors              | `Sponsor`                            | `GET /api/sponsors`, `/api/admin/sponsors` CRUD                                                                                                                                       | Sponsors editor (logo via the media picker, tier)                                                             | Sponsors/Partners page; sponsors strip on the home page                    |
| Gallery               | `GalleryItem`                        | `GET /api/gallery`, `/api/admin/gallery` CRUD + reorder                                                                                                                               | Gallery editor                                                                                                | Gallery page                                                               |
| Leadership            | `LeadershipMember`                   | `GET /api/leadership`, `/api/admin/leadership` CRUD + reorder                                                                                                                         | Leadership editor with drag-to-reorder (photo via the media picker)                                           | Leadership page (e-board, chairs)                                          |
| About                 | — (static, or `SiteSettings` fields) | —                                                                                                                                                                                     | —                                                                                                             | About page                                                                 |
| Join / Contact        | — (uses `SiteSettings`)              | —                                                                                                                                                                                     | —                                                                                                             | Join/Contact page                                                          |
| Programs / Committees | — (static to start)                  | —                                                                                                                                                                                     | —                                                                                                             | Programs page                                                              |

Plus the seed script: `pnpm --filter api seed:admin`.

## Security responsibilities

- argon2id password hashing and verification.
- Access JWT (about 15 min) and refresh token (about 7 days) in httpOnly, Secure, SameSite=Strict cookies.
- Refresh tokens stored hashed and rotated on every use; revoked on logout, deactivation and password reset.
- `requireAuth` and `requireRole` hooks; block other admin routes while `must_change_password` is true.
- Role safeguards: there is always at least one `SUPER_ADMIN`, and nobody can delete or demote themselves.
- `@fastify/cors`: allow only `WEB_ORIGIN` and `ADMIN_ORIGIN`, with credentials for the admin origin.
- `@fastify/rate-limit`: strict limit on `POST /api/auth/login` (and `/refresh`, `/change-password`), a sensible global limit elsewhere.
- `@fastify/helmet`: security headers.
- Input validation on every route via the shared zod schemas.
- Media: an allow-list of MIME types (e.g. `image/jpeg`, `image/png`, `image/webp`, `video/mp4`) and size limits per type, checked **before** issuing a presigned URL.
- Presigned upload URLs are short-lived (a few minutes) and tied to one generated object key. The client never chooses the key.
- The bucket stays **private**. Reads go through presigned GET URLs (max 7 days) that the API signs; never make objects public. The access key and secret key stay out of git and out of the browser.
- Bucket CORS (set through Filebase's S3 API, e.g. `aws s3api put-bucket-cors --endpoint-url https://s3.filebase.io`): allow PUT only from the admin origin(s), and GET from the web and admin origins.

## Infra responsibilities

- Neon (`main` = production, `dev-elmer` for development) and the Filebase bucket (one private bucket, shared by dev and prod) + its access key and secret key.
- API deployment on Render (Dockerfile + service config).
- Migration-on-deploy: run `prisma migrate deploy` against production as part of the API release.
- Cloudflare Pages projects for `apps/web` and `apps/admin`: build settings, env vars, PR previews.
- Domain/DNS on Cloudflare: `nsbe.<domain>`, `admin.`, `api.`; check cookies work across the subdomains.
- GitHub Actions CI and branch protection on `main`.

## Hand-written tasks

Write these yourself. Your agent will explain and review, but won't write them.

Media uploads are **not** hand-written (presign route, MIME/size validation and upload component included), so the agent may write them.

| Layer    | Task                                                                                                           | What you'll learn                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| DB       | `User` model in `schema.prisma` + the first migration                                                          | Prisma schema syntax, enums, unique constraints, `@@map`, how migrations are generated and applied               |
| API      | `POST /api/auth/login` route                                                                                   | Fastify routing, zod request validation, setting cookies, returning proper status codes                          |
| API      | Admin events CRUD routes (`/api/admin/events`) with zod validation                                             | REST design (verbs, status codes, 404 vs 400), Fastify + zod type provider, service/route separation             |
| Security | argon2 hash/verify helpers + the `requireAuth` preHandler hook                                                 | Why passwords are hashed rather than encrypted, timing-safe comparison, verifying JWTs, Fastify hooks            |
| Security | `@fastify/rate-limit` on the auth routes + CORS configuration                                                  | What CORS protects against (and what it doesn't), credentials + origins, brute-force mitigation                  |
| Frontend | Admin login form + auth state (the current-user query and a protected-route wrapper)                           | react-hook-form + zod, TanStack Query, cookie-based auth from the browser's side, redirecting                    |
| Frontend | Login form extras: show/hide password + Caps Lock warning                                                      | `useState`, event handlers, controlled UI state                                                                  |
| Frontend | Home page hero video: play/pause button, honours `prefers-reduced-motion` via a `usePrefersReducedMotion` hook | `useState`, `useRef` (DOM access), `useEffect` with cleanup (subscribing to `matchMedia`), writing a custom hook |
| Frontend | Public Events page with TanStack Query                                                                         | Data fetching, loading/error states, caching, splitting upcoming vs past events, date formatting                 |
| Infra    | `.github/workflows/ci.yml`                                                                                     | GitHub Actions syntax, caching pnpm, running lint/typecheck/test on PRs                                          |
| Infra    | `prisma migrate deploy` step in the API release                                                                | Why dev and prod migrations differ, safe production schema changes                                               |
| Infra    | Cloudflare Pages deploy config for web + admin                                                                 | Static hosting, build commands in a monorepo, environment variables at build time, preview deploys               |

## Order of work

Done: scaffold, CI, auth, user management, site settings, public site shell (see Progress below). Remaining, in order:

1. **Media:** presign + validation → upload component → save/delete endpoints → presigned GET helper → media picker → public image/video components → media library page.
2. **Hero + home page:** hero API + editor + home section; home layout.
3. **Events → sponsors → gallery:** each model → API → admin editor → public page. Then the home page's upcoming events and sponsors strip.
4. **Leadership → about, programs, join/contact pages.**
5. **API security:** CORS, rate limiting, helmet; bucket CORS.
6. **Launch:** Render deploy, Cloudflare Pages, migrate-on-deploy, DNS, cookies across subdomains, real content.

## Progress

A handoff log for whichever agent picks up next, on any machine or tool. Update it at the end of each session, then check `git status` / `git log` in case it's out of date.

**Last updated:** 2026-12-16 (Elmer is now the only engineer)

| Item                                                                                                                                      | Status                                                                                        | Written by                         |
| ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------- |
| `User` model + migration                                                                                                                  | Done, applied to `dev-elmer`                                                                  | Elmer (hand-written)               |
| `RefreshToken` model + migration                                                                                                          | Done, applied to `dev-elmer`                                                                  | —                                  |
| CI workflow                                                                                                                               | Done, merged                                                                                  | Elmer (hand-written)               |
| `apps/api/src/modules/auth/password.ts` (`hashPassword`, `verifyPassword`)                                                                | Done, merged (PR #7)                                                                          | Elmer (hand-written)               |
| `apps/api/src/modules/auth/password.test.ts`                                                                                              | Done (6 tests), merged (PR #7)                                                                | Agent, from Elmer's draft          |
| `POST /api/auth/login` (`modules/auth/routes.ts` + `service.ts`)                                                                          | Done, merged (PR #8)                                                                          | Elmer (hand-written)               |
| `modules/auth/routes.test.ts` (9 tests, mocked `findUnique`)                                                                              | Done, merged (PR #8)                                                                          | Agent                              |
| Seed script `seed:admin` (`src/scripts/`) + tests                                                                                         | Done, run on `dev-elmer`; login verified                                                      | Agent                              |
| `requireAuth` (`modules/auth/require-auth.ts`)                                                                                            | Done, merged (PR #11)                                                                         | Elmer (hand-written)               |
| `request.user` typing (`jwt.ts`), `GET /api/auth/me`, admin plugin (`modules/admin/routes.ts`) + tests                                    | Done, merged (PR #11)                                                                         | Agent                              |
| Refresh rotation, logout, change-password, `checkAccount`, `requireRole` + tests                                                          | Done, merged (PR #12)                                                                         | Agent                              |
| Login rate limiting                                                                                                                       | Not started; Elmer's hand-written task (with CORS)                                            | —                                  |
| Admin `lib/api.ts` (`apiFetch`, 401 → one shared refresh → retry) + tests, `query-client.ts`, login/dashboard page shells                 | Done, merged (PR #13)                                                                         | Agent                              |
| Login form wired to the API (`LoginForm.tsx`, `useLogin.ts`)                                                                              | Done, merged (PR #13); browser-tested                                                         | Elmer (hand-written)               |
| Current-user query (`useCurrentUser.ts`, `query-keys.ts`)                                                                                 | Done, merged (PR #14); browser-tested                                                         | Elmer (hand-written)               |
| Protected-route wrapper (`RequireAuth.tsx`) + layout route in `router.tsx`                                                                | Done, merged (PR #14); browser-tested                                                         | Elmer (hand-written)               |
| Login form extras: show/hide password + Caps Lock warning                                                                                 | Done, merged (PR #19)                                                                         | Elmer (hand-written)               |
| Change-password form (`ChangePasswordForm.tsx`, `useChangePassword.ts`, `ChangePasswordFormSchema` in shared)                             | Done, merged (PR #15); browser-tested                                                         | Agent                              |
| Logout (`useLogout.ts`), admin header (`features/layout/AdminLayout.tsx`), expired-session handling in `query-client.ts` + tests          | Done, merged (PR #15); browser-tested                                                         | Agent                              |
| User management API (`modules/users/`, `packages/shared/src/users.ts`) + 31 route tests                                                   | Done, merged (PR #16); manually tested                                                        | Agent                              |
| Admin sidebar layout (`features/layout/AppSidebar.tsx`, `NavUser.tsx`, `nav-items.ts` + tests); replaces the top header                   | Done, merged (PR #17); browser-tested                                                         | Agent                              |
| Users page (`features/users/`: table, add / change role / reset / deactivate / reactivate dialogs, temporary-password dialog) + tests     | Done, merged (PR #18); browser-tested                                                         | Agent                              |
| `SiteSettings` model + migration (singleton, `CHECK (id = 1)` added by hand), `GET /api/settings`, `PUT /api/admin/settings` + tests      | Done, merged (PR #20); migration applied to `dev-elmer`                                       | Agent                              |
| Admin Settings page (`features/settings/`: one form, Contact + Social links, unsaved-changes hint)                                        | Done, merged (PR #20); tested end to end: saved values show in the public footer              | Agent                              |
| Public site shell (`apps/web`: router, header with About ▾ menu + mobile sheet, 3-column footer from settings, Coming soon pages) + tests | Done, merged (PR #21); browser-tested on desktop and phone                                    | Agent                              |
| Presign route `POST /api/admin/media/upload-url` (`modules/media/`, `lib/s3.ts`, `MEDIA_RULES` allow-list in shared, S3 config) + tests   | Built on `elmer/presign-upload`; verified against Filebase (upload, wrong type/size rejected) | Agent                              |
| Save + delete: `POST /api/admin/media`, `DELETE /api/admin/media/:id` (`modules/media/`) + tests                                          | Built on `elmer/media-save-delete`; tested end to end against `dev-elmer` + Filebase          | Agent                              |
| Media uploads, rest (GET helper, bucket CORS, upload component, media picker, public image/video components)                              | Not started                                                                                   | Agent may write (not hand-written) |

**Decisions worth knowing:**

- `hashPassword` sets `type: argon2.argon2id` explicitly, and a test checks the `$argon2id$` prefix.
- `verifyPassword(hash, password)` deliberately has no `try/catch`. A malformed stored hash throws, so the global error handler logs it and returns a 500, rather than it looking like a wrong password. A test covers this.
- Login returns the same `401 INVALID_CREDENTIALS` for unknown email, wrong password and inactive user. Not yet done: a dummy-hash verify when the user is missing, to equalise timing.
- The access JWT payload is `{ sub: String(user.id), role }`, 15 min. `sub` is a string, so `requireAuth` must convert it back to a number for Prisma.
- `authRoutes` is a callback-style plugin (`FastifyPluginCallbackZod` + `done()`), because the `require-await` lint rule rejects an async plugin with no `await`.
- `authRoutes` must be registered **after** `setErrorHandler` in `buildApp`: plugins registered earlier don't get the custom error handler. The route tests fail if this order breaks.
- `requireAuth` runs as an `onRequest` hook (before body parsing), so logged-out callers get 401 before any validation error. `formatUser` turns the token into `request.user = { id: number, role }`.
- All `/api/admin` routes go in `ADMIN_PLUGINS` (`modules/admin/routes.ts`), which applies `requireAuth` to everything inside it.
- Refresh tokens: SHA-256 hashed, cookie path `/api/auth`. Rotation sets `revokedAt`; logout/password change **delete** rows, so a reused token with `revokedAt` set means theft → all of that user's sessions are deleted. Rotated rows are never cleaned up yet.
- Login's token/cookie lines moved into `setSessionCookies` (`session.ts`), shared with refresh and change-password.
- Wrong current password on change-password is **400** `INVALID_CURRENT_PASSWORD`, not 401, because the admin app treats 401 as logged out.
- `ACCESS_TOKEN_COOKIE` lives in `modules/auth/cookies.ts`, not `app.ts`, to avoid a circular import.
- Route tests mock `app.prisma.user.findUnique` because CI has no database.
- Admin app: the cached current user lives under `CURRENT_USER_QUERY_KEY` (`['auth', 'me']`, in `features/auth/query-keys.ts`) and holds the `AuthUser` itself, not `{ user }`. `useLogin` writes it with `setQueryData` on success; `useCurrentUser` reads `GET /api/auth/me` and returns `.user`. Both must keep that shape.
- `RequireAuth` is a pathless layout route in `router.tsx`. Every admin page goes in its `children`; `/login` and `/change-password` stay outside. It checks pending → error (any error → `/login`) → `mustChangePassword` → `<Outlet />`. It only checks "logged in"; both roles may use the admin app. `SUPER_ADMIN`-only UI (user management) needs its own check.
- `ChangePasswordPage` is outside `RequireAuth` (which redirects there) and does its own logged-in check. Wrong current password shows on the current-password field. The form's "confirm new password" lives only in `ChangePasswordFormSchema`; the API body is still `ChangePasswordRequestSchema`.
- Logout only leaves the app once `POST /api/auth/logout` succeeds (on failure it shows an error, so the user never looks logged out while the session still works). It then goes to `/login` and calls `queryClient.clear()`.
- Expired session: a 401 that reaches TanStack (after `apiFetch`'s refresh failed) invalidates `CURRENT_USER_QUERY_KEY`, so `/me` fails and `RequireAuth` redirects. The current-user query's own 401 is skipped to avoid a loop.
- User management (`/api/admin/users`): the plugin adds `requireRole('SUPER_ADMIN')` as a hook, so every route in it is super-admin only. Nobody can change their own role, reset their own password or deactivate themselves (403 `CANNOT_MODIFY_SELF`); that alone keeps a super admin, and a count check (409 `LAST_SUPER_ADMIN`) backs it up. Duplicate email is 409 `EMAIL_TAKEN`, including deactivated users. Reset and deactivate delete the target's refresh tokens. `POST /api/admin/users/:id/reactivate` (body `{ role }`) brings a deactivated user back with a new temporary password and a freshly chosen role; on an active user it's 409 `USER_ALREADY_ACTIVE`.
- Admin navigation is a shadcn sidebar (`collapsible="icon"`; a sheet on phones, opened from the slim top bar). The signed-in user sits at the bottom with an initial avatar; its menu holds Change password and Sign out. Every admin page adds an entry to `NAV_ITEMS` in `features/layout/nav-items.ts`; `roles` hides a link from other roles, but pages must still check the role themselves.
- `use-mobile.ts` in `packages/ui` is edited from shadcn's version to use `useSyncExternalStore` (the lint rule rejects setState in an effect). Re-running `shadcn add` must not overwrite it.
- Users page: `USER` is labelled "Admin". Your own row has no ⋯ menu; a deactivated user's menu only offers Reactivate. Each action dialog is mounted fresh (keyed), so no mutation error carries over. Every user mutation invalidates the list on success **and** error, because a 404/409 usually means the list is stale. The row's dropdown is `modal={false}` so opening a dialog from it doesn't leave `pointer-events: none` on the body. The temporary-password dialog can only be closed with Done.
- Site settings: one row, id 1, created on first save (`upsert`); `GET` returns all-null until then, so no seeding. `PUT` replaces all six fields; any admin may use it. `UpdateSiteSettingsRequestSchema` trims, turns `''` into null, allows only `https` links, and checks each social link's hostname (`(www.)?instagram.com` etc.). The admin form uses the same schema.
- Public site: every page is listed once in `PAGES` (`apps/web/src/features/layout/site.ts`); the header, footer and `routes.tsx` all use it, and a test checks every page has a route. Unbuilt pages render `ComingSoonPage`; whoever builds one swaps in their component. The header's Join button and the footer's "Join NSBE" both go to the join link from Settings and hide when it's unset; the Contact page is separate. Brand icons are inline SVG paths from Simple Icons (CC0) in `SocialIcon.tsx`, because lucide-react v1 has no brand icons.
- `generateTemporaryPassword` lives in `modules/users/temporary-password.ts`, shared by the seed script and user management.
- Media presign: the allow-list is `MEDIA_RULES` in `packages/shared/src/media.ts` (jpeg/png/webp up to 10 MB, mp4 up to 100 MB), so the admin app can check a file before asking. Unknown type is 400 `UNSUPPORTED_MEDIA_TYPE`, too big is 400 `FILE_TOO_LARGE`. The key is `media/<uuid>.<ext>`, chosen by the server; the URL lasts 5 minutes and signs `Content-Type` and `Content-Length`, so the browser's PUT must send exactly the type and size it asked for. The S3 client is `app.s3` (`{ client, bucket }`); all five `S3_*` vars are now required at startup (including for `seed:admin`).
- Media save: the body is only `{ s3Key, width?, height?, alt? }` (strict). The API checks the key is one the upload route makes (`media/<uuid>.<ext>`, else 400 `INVALID_MEDIA_KEY`), asks Filebase for the file (`HeadObject`; missing is 400 `UPLOAD_NOT_FOUND`) and takes type and mime from it, never from the browser. Saving a key twice is 409 `MEDIA_ALREADY_SAVED`. Width and height come from the browser. Returns 201 `{ media }`.
- Media delete: 404 `MEDIA_NOT_FOUND`; 409 `MEDIA_IN_USE` if anything references it (the `_count` in `deleteMedia` — **add each new relation to Media there**: hero, events, sponsors, gallery). It deletes the row first, then the file; if Filebase fails, it logs a warning and still returns 204 (an unused file is harmless; a row pointing at nothing isn't).
- `seed:admin` generates a random temporary password, prints it once, and sets `mustChangePassword: true`. It refuses an email that already exists. It isn't part of the `tsup` build yet (production use is a launch deploy question).

**Next steps:**

1. Media uploads: ~~presign route + MIME/size validation~~ → ~~save/delete endpoints~~ → presigned GET helper → bucket CORS → upload component → media picker → public image/video components. Needs the Filebase env vars in `.env`.
2. Hero: API, editor (uses the media picker), home section (the hero video play/pause + `usePrefersReducedMotion` is hand-written).
3. Replace the placeholder mission (`SITE_MISSION` in `apps/web/src/features/layout/site.ts`) once the chapter has one.
4. Login rate limiting + CORS (hand-written): cover `/api/auth/login`, `/api/auth/change-password` and `/api/auth/refresh`.
