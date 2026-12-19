# Security Specification (`security_spec.md`) — КупиХліба

## 1. Data Invariants

1. **Identity & Verification Invariant**: Every write operation (`create`, `update`, `delete`) across `/lists/{listId}`, `/items/{itemId}`, and `/catalog/{catalogId}` requires an authenticated user with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
2. **Relational Consistency (Master Gate)**:
   - An item in `/items/{itemId}` cannot be created unless its referenced parent `/lists/{listId}` exists (`exists(/databases/$(database)/documents/lists/$(incoming().listId))`) and the current user is in that parent list's `memberIds`.
   - Reading (`get`), updating, or deleting an item in `/items/{itemId}` requires the current user to be a member of the parent `/lists/{listId}` or in `resource.data.memberIds`.
3. **Immutable Ownership & Timestamps**:
   - `ownerId` and `createdAt` are immutable on all updates (`incoming().ownerId == existing().ownerId && incoming().createdAt == existing().createdAt`).
   - `listId` on `/items/{itemId}` is immutable on update.
   - `createdAt == request.time` on `create` and `updatedAt == request.time` on `create` and `update`.
4. **Strict Key & Size Boundaries**:
   - Every document creation and update enforces `hasAll` and `hasOnly` key checks, bounded string lengths, and bounded arrays (`memberIds.size() >= 1 && memberIds.size() <= 10`, `familyTags.size() <= 10`).
5. **Query Enforcer & PII Isolation**:
   - All `allow list` rules explicitly enforce `request.auth.uid in resource.data.memberIds || resource.data.ownerId == request.auth.uid`.
   - `/userProfiles/{userId}` stores only non-PII `displayName` and `uid`, forbids `list` queries (`allow list: if false`), and limits writes to `request.auth.uid == userId`.
   - `/users/{userId}/contacts/{contactId}` restricts all `get`, `list`, `create`, `update`, and `delete` operations strictly to `request.auth.uid == userId`.

## 2. The "Dirty Dozen" Payloads

1. **Payload 1 (Identity Spoofing on List Create)**: `ownerId` set to `'victim_uid'` when authenticated as `'attacker_uid'`.
2. **Payload 2 (Unverified Email Write)**: Valid `ShoppingList` payload sent by a user with `email_verified: false`.
3. **Payload 3 (Shadow Field Injection on List Create)**: `ShoppingList` payload containing an extra field `"isAdmin": true`.
4. **Payload 4 (Orphaned Item Creation)**: `ShoppingItem` payload referencing a non-existent `listId: "non_existent_list_999"`.
5. **Payload 5 (Cross-Tenant Item Creation)**: `ShoppingItem` payload referencing a `listId` where `request.auth.uid` is not in the parent list's `memberIds`.
6. **Payload 6 (Denial-of-Wallet Oversized Title)**: `ShoppingList` payload with `title` length of 500 characters (exceeds max 80).
7. **Payload 7 (Unbounded Array Injection)**: `ShoppingList` payload with `memberIds` containing 15 elements (exceeds max 10).
8. **Payload 8 (Forged Client Timestamp)**: `ShoppingItem` creation with `createdAt` set to a past timestamp instead of `request.time`.
9. **Payload 9 (Ownership Hijack on Update)**: Updating `ShoppingList` to change `ownerId` from original owner to attacker.
10. **Payload 10 (Invalid Enum Value Poisoning)**: Updating `ShoppingItem` with `category: "hacked_category"` or `priceMode: "invalid"`.
11. **Payload 11 (Path ID Poisoning)**: Creating a document with an invalid ID containing spaces or special characters.
12. **Payload 12 (Unauthorized List Scraping)**: Running an unscoped `list` query on `/items`, `/userProfiles`, or `/users/{otherUid}/contacts`.
