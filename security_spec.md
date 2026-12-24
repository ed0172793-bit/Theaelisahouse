# Security Specification — Theaelisahouse

## 1. Data Invariants
1. **Catalog Authority**: Only the verified store owner/admin (`email_verified == true && email == 'ed0172793@gmail.com'` OR an existing doc at `/admins/{uid}`) may create, update, or delete `/products/{productId}`.
2. **Public Catalog Integrity**: Anyone may read `/products/{productId}` (no PII stored). Every product enforces strict schema keys, bounded string/array lengths, positive `priceXof`, `ownerId == request.auth.uid` on create, immutable `ownerId` and `createdAt` on update, and server timestamps (`request.time`).
3. **PII Isolation (Orders & Custom Requests)**: Customer orders (`/orders/{orderId}`) and bespoke requests (`/customRequests/{requestId}`) contain customer names, emails, phones, and addresses. Non-admins may ONLY `create` strictly validated records starting at their initial workflow status; `get`, `list`, `update`, and `delete` are strictly restricted to `isAdmin()`.
4. **No Self-Assigned Privileges**: `/admins/{adminUid}` is strictly read-only for the owner/admin and non-writable from client SDKs.
5. **Path Variable Hardening**: Every single-document target (`get`, `create`, `update`, `delete`) validates `isValidId(id)` matching `^[a-zA-Z0-9_\-]+$` with `size() <= 128`.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Product Create**: Guest tries to create `/products/hack-1`.
2. **Non-Admin Product Create**: Verified non-owner user (`attacker@example.com`) tries to create `/products/hack-2`.
3. **Email Spoofing Admin**: Unverified user with `email: 'ed0172793@gmail.com', email_verified: false` tries to create/delete a product.
4. **Shadow Field on Product**: Admin attempts to add ghost field `isSuperFeatured: true` during create.
5. **Value Poisoning on Product Update**: Admin attempts to update `priceXof` to `-500` or a string.
6. **Client-Spoofed Timestamp**: Admin sends `createdAt: '2020-01-01'` instead of `request.time`.
7. **Owner UID Spoofing**: Admin sends `ownerId: 'someone-else'` on product create.
8. **ID Poisoning**: Attacker targets `/products/bad$id!with/spaces` or a 200-char ID.
9. **Oversized Swatches / Image**: Product payload includes 15 swatches or a 1 MB image string.
10. **PII Scraping on Orders**: Customer or unauthenticated user tries `get` or `list` on `/orders`.
11. **Order State Shortcutting**: Guest tries to create an order directly with `status: 'Livrée'` or adds ghost field `paid: true`.
12. **Privilege Escalation**: Authenticated user tries to create `/admins/{myUid}` to grant themselves admin rights.
