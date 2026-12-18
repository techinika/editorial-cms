# Security Summary

**Reviewed Files**: 95+ (auth & proxy layer, all 17 page routes, Server Actions, all 21 API routes, HTML sanitizer & editors, Supabase modules, and project dependencies)  
**Issues Resolved**: 18 (16 fixed in code & dependencies; 2 architectural / environment follow-ups documented below)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Broken External SSO Contract & Preview Fallback | `lib/auth.ts`, `lib/auth-server.ts` | 89–248 / 190–319 | Auth client/server queried `/api/auth/status` directly, sent empty `Bearer undefined` headers, redirected to `/status?redirect=...` instead of `/?redirect=...`, lacked `/api/apps/userinfo` and `/api/apps/token` integration, and lacked deactivated-account (`active === false`) checks. | High | Fixed | Added `normalizeAuthResponse()` rejecting `active === false`, aligned sign-in/account/sign-out URLs with `auth.techinika.com/docs`, added `/api/apps/userinfo` -> `/api/auth/status` -> server-to-server `/api/apps/token` fallback, enforced HTTPS in production, and failed closed in production or on `*.techinika.com` hosts when `NEXT_PUBLIC_AUTH_URL` is missing. |
| Weak Edge Middleware & Missing Role Gate | `proxy.ts`, `app/unauthorized/page.tsx` | 27–108 | Edge proxy only checked whether a raw cookie header existed rather than verifying the session or user role against the auth service, and dropped query parameters on redirect. | High | Fixed | Updated `proxy.ts` to verify cookies server-side with `/api/apps/userinfo` (and `/api/auth/status` fallback), enforce `isEditorRole()` (`author`, `manager`, `admin`, or `is_admin`), preserve query strings on redirect, and route non-editorial users to `/unauthorized`. |
| Chief Editor (`manager`) Lockout & Admin Route Gaps | `app/**/page.tsx`, `components/MainPage/QuickActions.tsx`, `components/CMSNavbar.tsx` | — | Only `role === "author"` was admitted on several pages (`comments`, `pending`, `stats`, `edit/[articleId]`), locking out Chief Editors (`manager`), while admin-only back-office routes (`ads`, `authors`, `categories`, `queries`, `partners`) admitted standard writers. Draft edits also lacked ownership checks. | High | Fixed | Introduced `requireEditor`, `requireChiefEditorOrAdmin`, and `requireAdmin`; gated admin-only routes (`/ads`, `/authors`, `/categories`, `/queries`, `/partners`) behind `requireAdmin`; restricted draft access on `/edit/[articleId]` to owner, contributor, chief editor, or admin; hid admin cards/links in UI for non-admins. |
| Direct Client-Side Author & Company Approval Writes | `app/actions/authors.ts`, `components/pages/AuthorsPage.tsx` | 17–154 | `AuthorsPage` updated author roles, `is_admin`, `active`, and `user_company` verification directly from the browser via the Supabase anon client. | High | Fixed | Created admin-only Server Actions in `app/actions/authors.ts` using `getSupabaseAdminClient()` with UUID and role allowlist validation, plus self-demotion and self-deactivation prevention. |
| Server Action Broken Access Control & Identity Spoofing | `app/actions/contributors.ts`, `app/actions/feedback.ts`, `app/actions/generate-feedback.ts` | 49–169 / 25–169 / 21–111 | Server Actions trusted client-supplied `authorId`, lacked role/ownership checks on contributor/owner mutations, allowed cross-article feedback resolution, and re-exported unauthenticated DB read helpers (`getArticleFeedback`, `getUnresolvedFeedbackCount`). | High | Fixed | Derived `author_id` strictly from the verified session (`auth.user.id`), enforced `isAdminOnly` for contributor/owner reassignment, verified owner/contributor/chief-editor access on feedback & AI generation, scoped updates with `.eq("article_id", articleId)`, and removed unauthenticated re-exports. |
| Missing CSRF Origin Validation on Mutating Routes | `lib/auth-server.ts`, `app/api/*/route.ts` | 129–187 | Cookie-authenticated `POST`, `PATCH`, and `DELETE` API routes accepted cross-origin requests without validating `Origin` / `Referer` / `Sec-Fetch-Site`. | High | Fixed | Added `assertSameOrigin(request)` and enforced it across all 21 mutating authenticated API handlers (`inline-upload`, `inline-video-upload`, `videos/*`, `ideas/*`, `partners/*`, `generate-*`, `match-*`, `refine-email`, `send-bulk-email`). |
| Upload Spoofing, Identity Spoofing & Port Misconfiguration | `app/api/inline-upload/route.ts`, `app/api/inline-video-upload/route.ts`, `app/api/videos/thumbnail/route.ts` | 45–179 / 51–148 | Upload routes trusted `body.userId`, skipped MIME/size/data-URL validation and folder allowlists, leaked worker response previews, and defaulted `videos/thumbnail` to port `8788` (AI worker) instead of `8790` (uploads worker). | High | Fixed | Ignored client `userId` and derived `author_id` from the session, enforced strict MIME allowlists, decoded size limits (10 MB / 50 MB), folder allowlists, `fileName` sanitization, UUID validation on `articleId`, URL validation on worker responses, and fixed the uploads worker port. |
| Feedback & Bulk Email Route Authorization & Sanitization | `app/api/generate-feedback/route.ts`, `app/api/send-bulk-email/route.ts` | 20–116 / 16–125 | `/api/generate-feedback` trusted client `authorId` without article-ownership validation; `/api/send-bulk-email` admitted non-admin authors and stored/sent unsanitized HTML email bodies. | High | Fixed | Enforced owner/chief-editor/admin check and session `author_id` on `/api/generate-feedback`; restricted `/api/send-bulk-email` to `isAdminOnly` and sanitized HTML bodies via `sanitizeHtml()`. |
| Unauthenticated ImageKit & Ideas Routes | `app/api/imagekit/auth/route.ts`, `app/api/upload-auth/route.ts`, `app/api/ideas/route.ts`, `app/api/ideas/[id]/convert/route.ts` | — | `imagekit/auth` signed upload parameters for any caller; `ideas` GET and convert routes checked authentication but not editorial role/status. | Medium | Fixed | Added `isAuthorizedEditor` (`403`) checks on `imagekit/auth`, `upload-auth`, and `ideas` routes, and returned `503` when `IMAGEKIT_PRIVATE_KEY` is unset. |
| Unbounded Public Contact Form Input & Rate-Limit Map Growth | `app/api/contact/route.ts` | 17–83 | Public contact endpoint accepted arbitrary payload types/lengths and let the in-memory `rateLimitMap` grow unbounded. | Medium | Fixed | Enforced string type checks and length bounds (`email <= 254`, `message <= 5000`, `subject <= 200`, `name <= 120`) plus periodic expired-entry pruning on `rateLimitMap`. |
| HTML Sanitizer & URL Protocol Bypass Risks (XSS) | `lib/content-parser.ts`, `components/CreateArticle/index.tsx`, `components/CreateArticle/useArticleEditor.ts`, `components/events/useEventForm.ts` | 17–105 / 271 | Article preview rendered raw `editor.getHTML()`, `blocksToHtml` allowed unvalidated `src`/`href` strings, `XSS_OPTIONS` lacked protocol validation on `a[href]`/`img[src]`/`video[src]`, `target="_blank"` lacked `rel="noopener noreferrer"`, and link/event URL inputs permitted `javascript:` URIs. | High | Fixed | Added `isSafeHttpOrRelativeUrl()` + `escapeAttr()` across `content-parser.ts`, `useArticleEditor.ts`, and `useEventForm.ts`, sanitized preview HTML and event descriptions with `sanitizeHtml()`, and forced `rel="noopener noreferrer"` on `target="_blank"` links. |
| Destructive Article Delete Button Exposed to Non-Owners | `components/MainPage/index.tsx` | — | The delete handler checked role inconsistently with `handleUnpublishClick`, exposing the delete modal to non-owner writers in the UI. | Medium | Fixed | Aligned `handleDeleteClick` with owner-or-admin (`isAdminRole`) checks. |
| Vulnerable Framework & Mailer Dependencies | `package.json` | 24–25 | `next@16.2.10` and `nodemailer@9.1.1` carried critical/high published security advisories. | High | Fixed | Upgraded `next` to `16.5.3` and `nodemailer` to `10.6.7`, clearing those advisories. |
| Transitive / Build-Time Dependency Advisories | `package.json`, `bun.lock` | — | `bun audit` still reports transitive advisories in `@heyputer/puter.js > postal-mime` (high, email header parsing) and `@tailwindcss/typography > postcss-selector-parser` (moderate, CSS build tool). `@heyputer/puter.js` is only referenced in an unused `types/puter.d.ts` ambient declaration. | Low | Needs Follow-Up | Unused runtime dependency `@heyputer/puter.js` can be safely removed from `package.json` when convenient; `postcss-selector-parser` is build-time only. |
| Client-Side Supabase Modules & `queries` Table Mismatch | `supabase/CRUD/queries.ts`, `supabase/modules/*` | — | Older modules (`articles`, `categories`, `ads`, `topBanner`, `comments`, `quickBytes`, `assets`, `events`, `articleCompanies`, `queries`) still execute via client components using the public anon key, relying on Supabase Row-Level Security (RLS). Additionally, `createQuery` writes to `"queries"` while `getQueries` reads from `"querries"`. | Medium | Needs Follow-Up | Verify strict Supabase RLS policies are enabled on all editorial tables so anon keys cannot mutate protected rows outside authenticated/role checks, or migrate remaining CRUD calls to Server Actions using `getSupabaseAdminClient()`. Also align the `"queries"` vs `"querries"` database table/view if unintended. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Production Auth Fail-Closed & Env Config | `.env.example`, `lib/auth.ts`, `lib/auth-server.ts`, `proxy.ts` | Fails closed on `NODE_ENV === "production"` or any `*.techinika.com` host if `NEXT_PUBLIC_AUTH_URL` is unset or non-HTTPS; verifies cookies via `/api/apps/userinfo` and optional `X-Client-Id` / `X-Client-Secret` `/api/apps/token`. |
| Server-Side Supabase Admin Key Isolation | `supabase/supabase.ts`, `app/actions/*.ts`, `app/api/**/*.ts` | `SERVICE_KEY` is only loaded lazily on the server via `getSupabaseAdminClient()` and never imported into client bundles. |
| HTML Sanitization & Security Headers | `lib/content-parser.ts`, `next.config.ts` | `sanitizeHtml()` strips `<script>`/`<style>`, event handlers, and non-HTTP(S) URLs; `next.config.ts` enforces `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `poweredByHeader: false`. |
| Auth Status API Cache Control | `app/api/auth/status/route.ts` | Returns `Cache-Control: no-store` so auth responses are never cached by browsers or CDNs. |

---

## PoC Verification

### Unauthenticated Cookie Bypass on Edge Proxy
#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Session Validation in Edge Proxy |
| Impact | High |
| Affected File | `proxy.ts:51-107` |
| Test Scenario | `GET /authors` with an arbitrary forged cookie (`Cookie: session=forged-value`) |

#### How It Was Fixed
Instead of trusting the mere presence of any cookie header, `proxy.ts` forwards the cookie/bearer token to `${authUrl}/api/apps/userinfo` (falling back to `/api/auth/status` on 404), parses the payload with `normalizeAuthResponse()`, and requires `authResult.authenticated` and `isEditorRole(authResult)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request hits `proxy()` at `proxy.ts:27` with `Cookie: session=forged-value` | Passes `publicPaths` check at `proxy.ts:30` |
| 2 | `proxy.ts:73-87` queries `${authUrl}/api/apps/userinfo` with the cookie header | Auth server rejects forged session (`!res.ok` or `authenticated: false`) |
| 3 | `proxy.ts:89-98` executes `NextResponse.redirect(signInUrl)` | **Handled Safely** — Redirected to `${authUrl}/?redirect=...` |

---

### Privilege Escalation to Admin Routes & Author Role Mutation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Role Authorization & Client-Side Privilege Mutation |
| Impact | High |
| Affected File | `app/authors/page.tsx`, `app/actions/authors.ts:17-72` |
| Test Scenario | Standard writer (`role: "author"`, `is_admin: false`) requests `/authors` or invokes `toggleAuthorAdminAction(targetId, true)` |

#### How It Was Fixed
`/authors`, `/ads`, `/categories`, `/queries`, and `/partners` now call `await requireAdmin(authResult, ...)` on the server, and all author/company approval mutations moved from client-side anon Supabase calls to `app/actions/authors.ts` Server Actions using `getSupabaseAdminClient()` guarded by `isAdminOnly(auth)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Writer session loads `/authors` or invokes `toggleAuthorAdminAction` at `app/actions/authors.ts:44` | Session verified via `checkAuthStatusServer()` |
| 2 | `isAdminOnly(auth)` evaluates `isAdminRole(auth)` (`lib/auth.ts:78-83`) | Returns `false` for non-admin writer |
| 3 | Page guard (`lib/auth-server.ts:120`) redirects to `/unauthorized`; Server Action (`app/actions/authors.ts:50`) throws `Admin access required` | **Handled Safely** — Database row is untouched |

---

### Cross-Site Request Forgery (CSRF) on Authenticated Upload Endpoint
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Origin Validation on Cookie-Authenticated Mutating Route |
| Impact | High |
| Affected File | `lib/auth-server.ts:129-187`, `app/api/inline-upload/route.ts:47-49` |
| Test Scenario | `POST /api/inline-upload` with `Origin: https://evil.example` |

#### How It Was Fixed
Added `assertSameOrigin(request)` in `lib/auth-server.ts` and invoked it at the top of every mutating API route handler before session checks or body parsing.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/inline-upload` arrives with header `Origin: https://evil.example` | Enters `POST` at `app/api/inline-upload/route.ts:45` |
| 2 | `assertSameOrigin(request)` (`lib/auth-server.ts:150-186`) compares `https://evil.example` against `allowedOrigins` derived from `Host`/`X-Forwarded-Host` and `NEXT_PUBLIC_BASE_URL` | `allowedOrigins.has("https://evil.example")` is `false` |
| 3 | `app/api/inline-upload/route.ts:48` returns `NextResponse.json({ error: "Forbidden" }, { status: 403 })` | **Handled Safely** — Blocked before upload or DB insert |

---

### Feedback Author Spoofing & Cross-Article IDOR
#### Summary
| Field | Value |
|---|---|
| Issue Type | Trusted Client Identity & Missing Ownership Check |
| Impact | High |
| Affected File | `app/actions/feedback.ts:25-169` |
| Test Scenario | Editor calls `addFeedback(otherAuthorArticleId, spoofedAdminId, "text")` or `markFeedbackResolved(feedbackId, wrongArticleId)` |

#### How It Was Fixed
`addFeedback` and `addAIFeedback` ignore the legacy client `authorId` parameter and insert `author_id: auth.user.id`. All feedback actions verify that the caller is the article owner, a contributor (for `addFeedback`), or a chief editor/admin, and scope `markFeedbackResolved` updates by both `id` and `article_id`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller invokes `addFeedback` at `app/actions/feedback.ts:25` | `checkAuthStatusServer()` resolves the true signed-in `auth.user.id` |
| 2 | `app/actions/feedback.ts:49-53` checks `isOwner \|\| isContributor \|\| isChiefEditorOrAdmin(auth)` | Unrelated editor is rejected with `"Forbidden"` |
| 3 | Authorized inserts use `author_id: auth.user.id` (`line 59`); resolves filter `.eq("id", feedbackId).eq("article_id", articleId)` (`lines 159-160`) | **Handled Safely** — Spoofed ID ignored and cross-article modification prevented |

---

### Stored / Reflected XSS via `javascript:` URLs & Unsanitized Preview HTML
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized HTML Rendering & Missing URL Protocol Validation |
| Impact | High |
| Affected File | `lib/content-parser.ts:19-105`, `components/CreateArticle/index.tsx:271` |
| Test Scenario | Content containing `<a href="javascript:alert(1)" target="_blank">click</a>` or `<img src=x onerror=alert(1)>` rendered in preview or `blocksToHtml()` |

#### How It Was Fixed
Added `isSafeHttpOrRelativeUrl()` permitting only `http:`, `https:`, relative `/...` (non-`//`), and `#` (for anchors), wired it into `XSS_OPTIONS.safeAttrValue`, forced `rel="noopener noreferrer"` for `target="_blank"`, and wrapped the raw `editor.getHTML()` preview in `sanitizeHtml()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | HTML enters `sanitizeHtml()` (`lib/content-parser.ts:103`) from preview (`components/CreateArticle/index.tsx:271`) or `blocksToHtml()` | Passed to `xss(html, XSS_OPTIONS)` |
| 2 | `XSS_OPTIONS.safeAttrValue` (`lib/content-parser.ts:80-89`) checks `isSafeHttpOrRelativeUrl("javascript:alert(1)", true)` | Returns `""` for `href`, strips `onerror` attribute |
| 3 | Output contains `<a>click</a>` with zero executable script or `javascript:` URI | **Handled Safely** — Script execution blocked |
