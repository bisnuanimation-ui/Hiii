# Security Spec — KomaFlow Studio Live Updates (Firestore)

## Data Invariants
1. Only `/app_updates/latest` is readable by clients (`get` only, no `list`) and contains zero PII (no emails, tokens, or private user fields).
2. Only a verified admin (`request.auth.token.email_verified == true` and either matching the bootstrapped admin email `bisnuroy283@gmail.com` or possessing a server-provisioned `/admins/{uid}` document) may create, update, or delete `/app_updates/latest`.
3. Every write must satisfy strict schema keys (`hasAll` + `hasOnly`), type safety, verbatim `maxLength` & regex `pattern` checks from `firebase-blueprint.json`, `publishedBy == request.auth.uid`, and server timestamp integrity (`updatedAt == request.time`).
4. `/admins/{userId}` is strictly read-only for the matching user (`request.auth.uid == userId`) with all client writes denied.

## Dirty Dozen Payloads (Must Return `PERMISSION_DENIED`)
1. Unauthenticated write to `/app_updates/latest` (`request.auth == null`).
2. Non-admin authenticated user writing to `/app_updates/latest`.
3. Spoofed admin email with `email_verified: false`.
4. Shadow/ghost field injection (`{ ..., "isOfficial": true }`).
5. Identity spoofing (`publishedBy` set to another UID).
6. Oversized `notes` string (`length > 400`).
7. Invalid `apkUrl` protocol (`javascript:alert(1)` or `http://example.com/a.apk`).
8. Invalid `version` format (`"v1.2"` or `"latest"`).
9. Invalid `buildNumber` (`0`, `-5`, or string `"121"`).
10. Client-forged `updatedAt` timestamp (`updatedAt != request.time`).
11. Collection scraping (`list` query on `/app_updates` or `/admins`).
12. Self-elevation write to `/admins/{myUid}` (`{ "role": "admin" }`).
