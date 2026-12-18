# Solace Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, updated, or deleted by the verified authenticated user matching `userId`.
2. Users cannot self-upgrade `plan` from `"free"` to `"plus"` via client writes (only admin or initial `"free"` state is permitted).
3. Every document under `/users/{userId}/savedWallpapers`, `/users/{userId}/collections`, and `/users/{userId}/downloads` must have `ownerId == request.auth.uid == userId` and an existing parent path.
4. `DownloadEntry` documents are append-only/deletable history records (no client mutation of past download metadata).
5. `CatalogWallpaper` entries are readable by anyone only when `status == 'published'` (or by an admin); only verified admins (`email_verified == true` + admin email OR `/admins/{uid}` doc) can create, update, or delete catalog documents.
6. All `createdAt` values must equal `request.time` on creation and remain immutable on update. All `updatedAt` values must equal `request.time` on update.
7. All document IDs (`userId`, `wallpaperId`, `collectionId`, `downloadId`) must satisfy `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
8. All string fields enforce explicit `size()` limits and all array fields enforce `.size() <= MAX` plus first-element type checking when non-empty.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read of `/users/alice`** → `PERMISSION_DENIED`.
2. **Cross-user write to `/users/alice/savedWallpapers/w1` by Bob** → `PERMISSION_DENIED`.
3. **Self-assigning `plan: "plus"` on `/users/alice` create/update** → `PERMISSION_DENIED`.
4. **Shadow/ghost field (`isAdmin: true`) injected on `/users/alice` create** → `PERMISSION_DENIED`.
5. **Owner spoofing (`ownerId: "alice"`) by Bob on `/users/bob/savedWallpapers/w1`** → `PERMISSION_DENIED`.
6. **Unbounded array (51 items in `skippedIds` or 21 items in `collectionIds`)** → `PERMISSION_DENIED`.
7. **ID poisoning (`wallpaperId` containing spaces, slashes, or 200 chars)** → `PERMISSION_DENIED`.
8. **Forged client timestamp (`createdAt: "2020-01-01T00:00:00Z"`) on create** → `PERMISSION_DENIED`.
9. **Immutable field tampering (`createdAt` or `ownerId` altered on update)** → `PERMISSION_DENIED`.
10. **Unverified admin email spoof (`email: "shreyashtope6@gmail.com", email_verified: false`) writing to `/catalog/c1`** → `PERMISSION_DENIED`.
11. **Oversized string (> 500 chars `backdropUrl` or > 240 chars `affirmation`)** → `PERMISSION_DENIED`.
12. **Blanket list query on `/users` or unauthenticated read of `status: "draft"` in `/catalog`** → `PERMISSION_DENIED`.
