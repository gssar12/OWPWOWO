# Security Summary

**Reviewed Files**: 48
**Issues Resolved**: 34

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Admin Role Fallback | `server.ts` | 772 | `ADMIN` and `STAFF` role logins fell back to validating against the `SUPER_ADMIN` master gate secret when no per-role password was configured. | High | Fixed | Restricted master gate fallback strictly to `SUPER_ADMIN` inside `verifyRolePasswordSecret` and fail-closed all other roles when missing a role or account secret. |
| Admin Role Hierarchy Bypass | `server.ts` | 984 | `requireAdminRole(minRole, requiredPermission)` skipped the `ROLE_HIERARCHY` check whenever `requiredPermission` was passed, letting `ADMIN` call `SUPER_ADMIN`-gated routes like `security-settings` and `security-policy`. | High | Fixed | Enforced `roleLevel < requiredLevel` unconditionally before evaluating `requiredPermission`. |
| Admin Session Validation | `server.ts` | 1689 | `/api/admin/session` did not verify early that an explicit `adminId` matched an active account or reject empty passwords for non-`SUPER_ADMIN` roles. | High | Fixed | Added active-account checks, forced role/account secret verification for `ADMIN`/`STAFF`, and limited passwordless Step 2 issuance strictly to `SUPER_ADMIN` with active PIN enforcement. |
| Admin Security Settings Privilege | `server.ts` | 1933 | Security settings mutation route accepted any role carrying `MANAGE_SETTINGS` for settings beyond portal passcode rather than strictly `SUPER_ADMIN`. | High | Fixed | Restricted `POST /api/admin/security-settings` middleware to `requireAdminRole('SUPER_ADMIN', 'MANAGE_SETTINGS')` and enforced `minRole` unconditionally. |
| Admin Account Target & Self Guards | `server.ts` | 2380 | `PATCH /api/admin/accounts/:accountId` only guarded `admin-super-primary` and lacked checks against non-`SUPER_ADMIN` callers editing secondary `SUPER_ADMIN` accounts or admins deactivating/demoting themselves. | High | Fixed | Blocked non-`SUPER_ADMIN` callers from modifying any `SUPER_ADMIN` account and rejected self-deactivation or self-demotion (`actor.id === target.id`). |
| Workshop Simulation Scope | `server.ts` | 2651 | `/api/admin/simulate-workshop` minted simulation tokens without checking that the target `shopId` existed in the platform workshop registry. | Medium | Fixed | Added existence validation against `readWorkshopsRegistry()` returning `404` when unknown. |
| Atomic JSON Persistence | `server.ts` | 334 | `persistJsonSafe` wrote directly to target JSON data files, risking partial/corrupt files on crash. | Medium | Fixed | Wrote data to a temporary file and atomically renamed (`fs.renameSync`) to the target path. |
| Workshop User CRUD Enforcement | `server.ts` | 2800 | Workshop staff creation/modification needed stricter tenant ownership, active-staff seat limit enforcement, and protection against deleting demo owner or self. | High | Fixed | Enforced caller-to-workshop ownership checks, `maxStaffAllowed` cap checks, and explicit blocks on disabling/deleting `usr-demo-alwessam`, workshop owners by non-owners, or the active caller. |
| Workshop Create & Sync Field RBAC | `server.ts` | 3211 | `POST /api/admin/shops` and `POST /api/admin/shops/sync-missing` spread arbitrary client fields into workshop records, letting an `EDIT_WORKSHOPS` caller alter feature limits or subscriptions without `MANAGE_SHOP_FEATURES` or `MANAGE_SUBSCRIPTIONS`. | High | Fixed | Gated `featuresEnabled`, quotas, `availableProductTypes`, and subscription fields behind their respective permissions during workshop creation, upsert, and sync. |
| Firebase Admin Allowlist Sync | `firestore.rules` | 41 | The active administrator email was missing from the Firestore rules admin allowlist and client `ADMIN_GOOGLE_EMAILS` / `ADMIN_EMAILS` sets, causing inconsistent access checks. | High | Fixed | Synchronized the complete verified admin email allowlist across `firestore.rules`, `src/lib/firebase.ts`, and `src/services/cloudSyncService.ts` and redeployed the rules. |
| Offline Admin Session Persistence | `src/utils/rbacSecurity.ts` | 568 | Refreshing the browser while offline lost the active offline admin session metadata, blocking offline admin re-entry even though offline gate mode was active. | Medium | Fixed | Persisted non-secret offline admin session metadata in `sessionStorage` gated by `hasOfflineAdminSessionFlag()`, cleared on logout via `clearAdminSession()` / `clearAdminTokens()`. |
| Offline Auth Verifier Cleanup | `src/utils/offlineAuth.ts` | 672 | `purgeAllOfflineAuthVerifiers()` omitted workshop offline shops cache, demo offline state, and the admin offline vault. | Medium | Fixed | Expanded `purgeAllOfflineAuthVerifiers()` to remove all cached offline workshop, demo, and admin verifier storage keys, and cleaned up stale temporary offline verifiers on online account registration. |
| Firestore Platform Admin Rules | `firestore.rules` | 803 | `platformWorkshops` and `platformAccounts` mutations used narrower token checks or lacked uniform `isAdmin()` coverage across single-doc reads and writes. | Medium | Fixed | Standardized `get`, `create`, `update`, and `delete` on `isAdmin()` while keeping `allow list` safely restricted to `isAdminTokenOnly()` without cross-document lookups in list predicates. |
| Order Payment Guards | `src/utils/orderFinancials.ts` | 244 | Editing or deleting individual payment records was permitted on `cancelled` orders, and the order detail modal updated payments outside the ledger validator. | High | Fixed | Added explicit `order.status === 'cancelled'` guards in `updateOrderPayment` and `deleteOrderPayment`, and routed all modal payment edits/deletions through `orderFinancials.ts` while gating UI controls by role and status. |
| Fabric Scrap Isolation | `src/utils/fabricScrapService.ts` | 38 | Client-provided fabric orders could invoke inventory scrap logic or display inventory-return controls. | Medium | Fixed | Rejected `scrapOrderInventoryFabric` unless `order.fabricSource === 'inventory' && Boolean(order.inventoryFabricId)` and gated scrap/unscrap UI buttons accordingly. |
| Pre-Flight Atomic Inventory Deduction | `src/App.tsx` | 1500 | Saving single or batched orders could persist clients/orders before verifying stock sufficiency or handle editing from inventory fabric back to client-provided fabric without stock restoration. | High | Fixed | Added upfront aggregate stock checks before creating/updating records, checked `recordThobeFabricMovement` results, restored stock when switching from inventory to client-provided fabric, and guarded status stock changes against scrapped orders. |
| Workshop Backup Tenant Scoping | `src/utils/backupStorage.ts` | 120 | Exporting and restoring backups risked leaking or overwriting sibling workshops' records when multiple workshops shared local storage. | High | Fixed | Scoped `exportWorkshopBackupPackage` by `workshopId`, preserved non-target workshop records during `restoreWorkshopBackupPackage`, normalized legacy storage fallback, and wrapped modal restore in `try/catch`. |
| Empty Phone Contact URIs | `src/utils/phoneUtils.ts` | 58 | `getWhatsAppDirectUrl`, `getWhatsAppAppProtocolUrl`, and `getSmsDirectUrl` returned malformed `wa.me/?text=...` and `sms:?body=...` links when phone numbers had no digits. | Medium | Fixed | Added empty-number guards returning `''` before constructing WhatsApp or SMS URLs. |
| Admin Order Export Accounting & CSV Escaping | `src/utils/adminExportUtils.ts` | 13 | `exportOrdersToCsv` summed only `order.deposit` instead of installment payments and cancelled zero-balances, and `escapeCsvCell` prefixed negative numbers with `'`. | Medium | Fixed | Routed order totals through `calculateOrderFinancials` and aligned `escapeCsvCell` with `exportUtils.ts` to allow plain signed numbers while escaping spreadsheet formulas. |
| Overbroad Error Suppression & Duplicate SW | `index.html` | 64 | Global `WebSocket` error suppression muted non-Vite WebSocket failures, production HTML duplicated service worker registration, and VitePWA omitted offline `/api/*` JSON fallback. | Medium | Fixed | Narrowed suppression strictly to Vite HMR / cross-origin iframe noise, kept a single service worker registration in `src/utils/usePWAInstall.ts`, and added `public/sw-api-offline.js` via VitePWA `importScripts`. |
| Deleted Admin Fallback | `server.ts` | 889 | Deleted admin accounts' active tokens fell back to resolving another active admin of the same role inside `resolveEffectiveAdminContext`. | High | Fixed | Restricted role-based fallback strictly to synthetic role-gate IDs (`admin-super_admin`, `admin-admin`, `admin-staff`) and rejected deleted account IDs immediately. |
| Stale Workshop Token & Suspended Shop Writes | `server.ts` | 953 | `verifyWorkshopToken` accepted cached `TK_WKS_` tokens after user deletion/deactivation or shop suspension, and `POST /api/workshops/login` and `PUT /api/workshops/:workshopId/tracking` omitted live suspension checks. | High | Fixed | Enforced live registry and user verification for non-simulation tokens in `verifyWorkshopToken`, blocked suspended shops on login (`403`), and rejected tracking writes for suspended workshops. |
| Admin Permission Delegation Escalation | `server.ts` | 2385 | `ADMIN` callers with `MANAGE_ADMINS` could assign `SUPER_ADMIN`-only permissions (`PURGE_PLATFORM`, `DELETE_WORKSHOPS`, `MANAGE_PRODUCT_TYPES`, `MANAGE_ADMINS`) or permissions they did not hold, or modify their own permissions. | High | Fixed | Rejected restricted permission delegation, out-of-scope permission grants, and self-permission modifications for non-`SUPER_ADMIN` actors across `POST` and `PATCH /api/admin/accounts`. |
| Offline Vault Master Gate Fallback | `src/utils/offlineAuth.ts` | 615 | `verifyAdminUnifiedOffline` permitted master gate fallback when an `ADMIN`/`STAFF` account lacked an explicit per-account verifier (`candidates.length === 0`). | High | Fixed | Restricted `vault.gate` fallback strictly to un-scoped or `SUPER_ADMIN` checks (`!effectiveRole || effectiveRole === 'SUPER_ADMIN'`). |
| Admin Patch Upsert & Delete Orphan Tracking | `server.ts` | 3538 | `PATCH /api/admin/shops/:shopId` created phantom shops on unknown IDs, and deleting or purging shops left orphaned order tracking snapshots behind. | Medium | Fixed | Returned `404` for unknown `shopId` on `PATCH`, and purged matching `orderTracking` records on shop deletion and full platform purge. |
| Client Auth Rollback & Fail-Closed Admin Edits | `src/utils/authStorage.ts`, `src/components/AdminDashboard.tsx` | 2262 | Failed server user creation left optimistic local users active, and HTTP `4xx` rejections on admin account edits triggered silent local mutations. | High | Fixed | Rolled back optimistic workshop user records when server creation rejects, and restricted offline/local fallbacks strictly to genuine network failures (`isNetworkError`). |
| Subscription Expiry, Timezone Shift & Self-Upgrade Simulation | `src/utils/featureFlags.ts`, `src/utils/adminStorage.ts`, `src/components/SubscriptionModal.tsx` | 49 | `isShopSubscriptionExpired` was not enforced inside `checkMonthlyOrderQuota`, UTC midnight parsing caused off-by-one day shifts, and the subscription modal simulated instant self-upgrade locally. | High | Fixed | Enforced local subscription expiry and suspension inside `checkMonthlyOrderQuota`, parsed ISO dates cleanly in local time, and replaced simulated self-billing with a transparent upgrade/renewal request flow. |
| Order Deposit Desync & Chronological Receipt Order | `src/components/YalakOrderModal.tsx`, `src/components/ThobeOrderWizardModal.tsx`, `src/utils/whatsAppStorage.ts` | 1460 | Editing deposit on orders with recorded payments desynchronized ledger sums, and prepended `payments[]` caused receipt vouchers and exports to pick the oldest payment as latest. | Medium | Fixed | Locked deposit editing when recorded payments exist, preserved existing payment arrays, and sorted payments chronologically when issuing WhatsApp vouchers and CSV/register receipts. |
| CSV Formula Injection in Client & Report Exports | `src/utils/reportCalculations.ts`, `src/utils/inventoryAuditStorage.ts`, `src/components/ClientsList.tsx` | 961 | Client, report, and inventory audit CSV exports interpolated untrusted strings directly into CSV rows without escaping formula prefixes (`=`, `+`, `-`, `@`). | Medium | Fixed | Applied spreadsheet formula prefix sanitization (`'` prefix for non-numeric formula starters) across all CSV cells and summary fields, and delayed `URL.revokeObjectURL` cleanup. |
| React Hooks Violations & Atomic Stock Swaps | `src/components/YalakOrderModal.tsx`, `src/components/ThobeVisualCustomizer.tsx`, `src/App.tsx` | 439 | Early `return null` statements executed before React hooks on toggle/workshop switch, and fabric/color swaps returned old stock before confirming new stock deduction. | Medium | Fixed | Moved all early returns below hooks, consumed new stock before returning old stock on order edits, and fixed manual inventory audit delta logging (`before -> after`). |
| Firestore Rules Order & Product Type Sync | `firestore.rules`, `firebase-blueprint.json`, `src/services/cloudSyncService.ts` | 113, 244, 680 | Orders with `inventoryDeducted` failed Firestore validation with `PERMISSION_DENIED`, `abaya` was missing from `availableProductTypes` and `isWorkshopProductTypeEnabled` rules/sanitizers, and the active admin email was absent from the allowlist. | High | Fixed | Added `inventoryDeducted` to `isValidOrder` and `/orders` update allowlists, added `abaya` to product-type rules and `sanitizeRemoteProductTypes`, synced the active admin email, and redeployed validated rules. |
| Invalid Gemini Fast-Mode Model Alias | `server.ts` | 4543 | `FAST_ASSISTANT_MODEL` referenced deprecated/invalid `'gemini-3.1-flash-lite'`, causing unnecessary fast-mode AI request failures before failover. | High | Fixed | Updated `FAST_ASSISTANT_MODEL` to the supported `'gemini-3.5-flash-lite'` alias. |
| Public Tracking Payload Field Sanitizer Drift | `server.ts` | 4219 | `sanitizePublicTrackingInput` stripped newer `pantsDetails` (`rise*`, `pleat*`, `crease*`) and `abayaDetails` (`sleeveWidth*`, `cutFitWidth*`, `closureHardware*`, `embellishment*`, `hemFinish*`, `fabricTexture*`) fields on tracking sync. | Medium | Fixed | Added all canonical pants and abaya design keys to the strict server-side allowlists while keeping unknown keys rejected. |
| Abaya Unscrap Fallback Meters & Test Drift | `src/utils/fabricScrapService.ts`, `src/data/abayaOptions.ts`, `tests/system.test.ts` | 171 | `unscrapOrderInventoryFabric` omitted the Abaya model fallback meters branch, cape optional measurements omitted `sleeveLength`, and 5 automated tests drifted from canonical option IDs and double-deduction guards. | Medium | Fixed | Added `isAbayaOrder` fallback meters in `unscrapOrderInventoryFabric`, included optional `sleeveLength` for cape abayas, and brought all 33 automated tests to passing with an added double-deduction regression check. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Password Hashing & Timing-Safe Checks | `server.ts` | Passwords and PINs are hashed with `scrypt` (`salt:hash`) and verified with `crypto.timingSafeEqual`; plain-text secrets are never returned or persisted in Firestore. |
| Bearer Session Tokens | `src/utils/sessionTokens.ts` | Signed admin, gate, and workshop bearer tokens (`TK_GATE_`, `TK_SRV_`, `TK_WKS_`) are scoped to the active browser session (never persisted in `localStorage`) and are revoked server-side on sign-out. |
| Firestore Rules Static Validation | `firestore.rules` | Validated via `npx eslint firestore.rules` with zero warnings or errors and deployed cleanly; default-deny catch-all covers all unmapped paths. |
| Backup & Report Sanitization | `src/utils/backupStorage.ts`, `src/utils/exportUtils.ts` | Exported CSVs neutralize spreadsheet formula prefixes, printed HTML escapes user fields in sandboxed `<iframe srcDoc>`, and backup imports strip password hashes and validate schemas. |
| Package Dependencies | `package.json`, `bun.lock` | `bun audit` reports 20 transitive alerts inside up-to-date packages (`firebase`, `@google/genai`, `vite`, `eslint`, `vite-plugin-pwa`, `@firebase/eslint-plugin-security-rules`) with no non-breaking upstream patch available; **Needs Follow-Up** when upstream releases fixes. |

## PoC Verification

### Privilege Escalation via Admin Role Fallback & Session Issuance
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Role Credential Isolation |
| Impact | High |
| Affected File | `server.ts:772`, `server.ts:1706` |
| Test Scenario | Send `POST /api/admin/session` with `role: "STAFF"`, a valid `TK_GATE_` token, and the `SUPER_ADMIN` master password (or empty password) when no `STAFF` password override is configured. |

#### How It Was Fixed
Removed the master gate password fallback from `verifyRolePasswordSecret` for non-`SUPER_ADMIN` roles and required explicit secret verification for `ADMIN` and `STAFF` during `/api/admin/session`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `POST /api/admin/session` (`server.ts:1659`) with `role: "STAFF"` and the gate password. | Input enters session handler |
| 2 | Handler resolves `matched` active account (`server.ts:1690`) and calls `verifyRolePasswordSecret(cleanPass, "STAFF")` (`server.ts:772`) when no account hash exists; empty password path (`server.ts:1716`) requires `role === 'SUPER_ADMIN'`. | Fallback blocked (`return false`) |
| 3 | `!passOk` triggers failure logging and returns HTTP `401 Unauthorized` (or `429` after lockout threshold). | **Handled Safely** |

---

### Cancelled Order Payment Tampering & Inventory Leak
#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Business State & Authorization Guard |
| Impact | High |
| Affected File | `src/utils/orderFinancials.ts:244`, `src/utils/fabricScrapService.ts:38`, `src/components/ThobeOrderDetailModal.tsx:235` |
| Test Scenario | Attempt `updateOrderPayment`, `deleteOrderPayment`, or `scrapOrderInventoryFabric` on a `cancelled` order or an order whose `fabricSource` is `client_provided`. |

#### How It Was Fixed
Added explicit status and `fabricSource` validation guards in the financial ledger and fabric scrap services, and unified UI mutation calls through those validated helpers while hiding payment actions on cancelled orders or unauthorized staff roles.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Action calls `updateOrderPayment` (`src/utils/orderFinancials.ts:211`), `deleteOrderPayment` (`src/utils/orderFinancials.ts:336`), or `scrapOrderInventoryFabric` (`src/utils/fabricScrapService.ts:28`). | Request enters domain guard |
| 2 | `order.status === 'cancelled'` check (`src/utils/orderFinancials.ts:244,361`) and `order.fabricSource !== 'inventory' || !order.inventoryFabricId` check (`src/utils/fabricScrapService.ts:38`) reject invalid operations before modifying totals or stock. | Validation fails early |
| 3 | Returns `{ success: false, updatedOrder: order }` with no balance or stock mutation; UI (`ThobeOrderDetailModal.tsx:235`) suppresses controls. | **Handled Safely** |

---

### Multi-Workshop Local Backup Cross-Tenant Leakage
#### Summary
| Field | Value |
|---|---|
| Issue Type | Insufficient Tenant Isolation in Local Backup Export/Restore |
| Impact | High |
| Affected File | `src/utils/backupStorage.ts` |
| Test Scenario | Export a backup package for Workshop A when local storage contains orders/clients/fabrics belonging to Workshop B, or restore Workshop A's backup onto a device holding Workshop B data. |

#### How It Was Fixed
Filtered `orders`, `clients`, and `fabrics` by `workshopId` during backup export and merged non-target workshops' records back during backup restore instead of overwriting all local storage collections globally.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `exportWorkshopBackupPackage(workshopId)` reads local collections and filters rows matching `workshopId`. | Non-matching workshop rows excluded |
| 2 | `restoreWorkshopBackupPackage(targetWorkshopId, pkg)` validates the schema, strips sensitive fields, replaces only `targetWorkshopId` records, and merges existing sibling workshop arrays. | Cross-tenant overwrite blocked |
| 3 | Saves merged collections cleanly via storage helpers without wiping other workshops. | **Handled Safely** |

---

### Admin Role Hierarchy & Workshop Permission Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Role Level & Field-Level Permission Enforcement |
| Impact | High |
| Affected File | `server.ts:984`, `server.ts:2390`, `server.ts:3211` |
| Test Scenario | Call `POST /api/admin/security-settings`, `PATCH /api/admin/accounts/:id` targeting a `SUPER_ADMIN`, or `POST /api/admin/shops` with elevated `featuresEnabled`/`planId` fields using an `ADMIN` bearer token lacking `MANAGE_SHOP_FEATURES` or `MANAGE_SUBSCRIPTIONS`. |

#### How It Was Fixed
Enforced `ROLE_HIERARCHY` validation unconditionally before `requiredPermission` checks in `requireAdminRole`, blocked non-`SUPER_ADMIN` edits to any `SUPER_ADMIN` account and self-deactivation/demotion in `PATCH /api/admin/accounts/:accountId`, and gated privileged workshop creation/sync fields behind `MANAGE_SHOP_FEATURES`, `MANAGE_PRODUCT_TYPES`, and `MANAGE_SUBSCRIPTIONS`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `ADMIN` token sends request to `POST /api/admin/security-settings` or `PATCH /api/admin/accounts/:accountId`. | Middleware runs `requireAdminRole` (`server.ts:995`) |
| 2 | `roleLevel < requiredLevel` triggers `403 INSUFFICIENT_ROLE`; account route rejects edits to `target.role === 'SUPER_ADMIN'` or `actor.id === target.id`. | Unauthorized elevation rejected |
| 3 | In `POST /api/admin/shops` (`server.ts:3275`), unauthorized feature or subscription fields are stripped back to existing/default values before persistence. | **Handled Safely** |

---

### Stale Session Acceptance, Role Delegation Escalation & Expired Quota Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | Stale Authorization Context & Permission Delegation Bypass |
| Impact | High |
| Affected File | `server.ts:889`, `server.ts:953`, `server.ts:2385`, `src/utils/featureFlags.ts:74`, `src/utils/offlineAuth.ts:615` |
| Test Scenario | Present a previously issued `TK_SRV_` or `TK_WKS_` bearer token after the admin/staff account was deleted or workshop was suspended, send `POST /api/admin/accounts` as an `ADMIN` with `PURGE_PLATFORM` in `permissions`, or create orders after `subscriptionEndDate` expires. |

#### How It Was Fixed
Bound admin token validation to exact active account lookup unless using synthetic gate IDs, verified live user and workshop status in `verifyWorkshopToken`, blocked restricted or unowned permission delegation in `POST`/`PATCH /api/admin/accounts`, removed master-gate fallback for non-`SUPER_ADMIN` roles in offline auth, and enforced subscription expiry plus shop suspension checks inside `checkMonthlyOrderQuota`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Bearer token enters `verifyAdminToken` (`server.ts:919`) or `verifyWorkshopToken` (`server.ts:953`). | Token signature verified and live registry checked |
| 2 | Deleted admin account ID (`!exactMatch && !syntheticGateIds.has(payload.id)`), deactivated workshop staff (`liveUser.isActive === false`), or suspended shop (`liveShop.isActive === false`) returns `{ active: false }` / `{ valid: false }`. | Stale token rejected with HTTP `401`/`403` |
| 3 | Permission grant request enters `POST /api/admin/accounts` (`server.ts:2385`); `RESTRICTED_SUPER_PERMS.has(p) || !actorPerms.has(p)` aborts creation with HTTP `403`, and expired/suspended quotas in `checkMonthlyOrderQuota` (`src/utils/featureFlags.ts:79-95`) return `allowed: false`. | **Handled Safely** |
