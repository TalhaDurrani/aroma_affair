# Implementation Plan: Aroma Affaire — Full Supabase Integration

## Overview

Convert the existing Next.js 15 App Router storefront from hardcoded in-memory data to a fully functional Supabase-backed application. Work proceeds in layers: foundation (clients, types, utilities), data layer (query functions), storefront pages, auth, admin, and finally account features. Each task builds directly on the previous and wires all pieces together by the end.

## Tasks

- [x] 1. Foundation — Supabase clients, types, and utilities
  - [x] 1.1 Set up Supabase client files and middleware
    - Create `src/lib/supabase/client.ts` exporting a browser singleton via `createBrowserClient` from `@supabase/ssr`; support both `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` env names
    - Create `src/lib/supabase/server.ts` exporting `createClient()` factory using `createServerClient` with cookie read/write from `next/headers`
    - Throw a descriptive error identifying the missing variable name if either `NEXT_PUBLIC_SUPABASE_URL` or the key variable is absent
    - Create `src/middleware.ts` that refreshes the Auth_Session cookie on every request and redirects unauthenticated visitors away from `/account/*`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

  - [ ]* 1.2 Write property test for environment variable error messages (Property 1)
    - **Property 1: Environment Variable Error Messages Are Descriptive**
    - **Validates: Requirements 1.4**
    - Use `fast-check` with `fc.subarray(['URL', 'KEY'])` to assert thrown error message contains each missing variable name
    - Tag: `// Feature: aroma-affaire-full-app, Property 1`

  - [x] 1.3 Update TypeScript types and add `formatPKR` utility
    - Replace `src/lib/types.ts` with the full updated type definitions from the design: `Product`, `ProductVariant`, `Order`, `OrderItem`, `Profile`, `UserAddress`, `Review`, `WishlistItem`, `Coupon`, `CartItem`, `OrderStatus`, `UserRole`
    - Add `formatPKR(amount: number): string` to `src/lib/utils.ts` alongside the existing `cn()` function
    - _Requirements: 2.7, 8.2_

  - [ ]* 1.4 Write property test for PKR formatting (Property 5)
    - **Property 5: PKR Formatting**
    - **Validates: Requirements 2.7, 8.2**
    - Use `fc.integer({ min: 0, max: 10_000_000 })` to assert `formatPKR(n)` starts with `"PKR "`, contains comma-formatted number, and has no other currency symbol
    - Tag: `// Feature: aroma-affaire-full-app, Property 5`

- [ ] 2. Data layer — query functions
  - [x] 2.1 Implement product query functions in `src/lib/supabase/queries/products.ts`
    - `getActiveProducts(supabase)` — SELECT WHERE `is_active = true` ORDER BY `created_at DESC`
    - `getProductWithVariants(supabase, id)` — single product with all variants
    - `getAllProductsAdmin(supabase)` — all products including inactive, with variant count and total stock
    - `softDeleteProduct(supabase, id)` — set `is_active = false`
    - `setProductActive(supabase, id, active)` — toggle `is_active`
    - _Requirements: 2.1, 2.2, 2.4, 2.5, 5.1, 5.6, 5.8_

  - [ ]* 2.2 Write property tests for active product filter and sort (Properties 2 & 3)
    - **Property 2: Active Product Filter**
    - **Validates: Requirements 2.1**
    - Use `fc.array(fc.record({ is_active: fc.boolean(), createdAt: fc.date().map(d => d.toISOString()), ...rest }))` to assert `filterActiveProducts` returns only `is_active = true` entries
    - **Property 3: Product Sort by Creation Date**
    - **Validates: Requirements 2.4**
    - Assert every adjacent pair `(a[i], a[i+1])` in `sortByCreatedAtDesc(products)` satisfies `new Date(a[i].createdAt) >= new Date(a[i+1].createdAt)`
    - Tag: `// Feature: aroma-affaire-full-app, Property 2` and `Property 3`

  - [ ]* 2.3 Write property test for out-of-stock detection (Property 4)
    - **Property 4: Out-of-Stock Detection**
    - **Validates: Requirements 2.3**
    - Use `fc.record({ variants: fc.array(fc.record({ is_active: fc.boolean() })) })` to assert `isOutOfStock(product)` returns `true` iff zero active variants exist
    - Tag: `// Feature: aroma-affaire-full-app, Property 4`

  - [-] 2.4 Implement order query functions in `src/lib/supabase/queries/orders.ts`
    - `createOrder(supabase, payload)` — INSERT `orders` row, bulk INSERT `order_items`, decrement `product_variants.stock` for each item; return new order ID (`"ORD-" + nanoid(9)`)
    - `getOrderById(supabase, id)` — public fetch with joined items, no auth check
    - `getOrdersAdmin(supabase, opts)` — paginated list with optional status filter, 25 per page
    - `updateOrderStatus(supabase, id, status)`
    - `getMyOrders(supabase, userId)` — scoped to `user_id`, sorted by `created_at DESC`
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 3.7, 3.10, 3.11, 3.12, 6.1, 6.3, 6.5, 11.7_

  - [ ]* 2.5 Write property tests for order payload arithmetic (Properties 7 & 8)
    - **Property 7: Order Payload Arithmetic Invariant**
    - **Validates: Requirements 3.3, 7.6, 8.4, 8.5**
    - Use `fc.array(cartItem)` + `fc.option(coupon)` generators; assert `discount_amount === Math.floor(subtotal * pct / 100)`, `delivery_fee === 200`, `totalAmount === subtotal + 200 - discount_amount`
    - **Property 8: Discount Calculation**
    - **Validates: Requirements 7.6**
    - Use `fc.integer({ min: 0 })` and `fc.integer({ min: 0, max: 100 })`; assert result equals `Math.floor(subtotal * pct / 100)`, never negative, never exceeds subtotal
    - Tag: `// Feature: aroma-affaire-full-app, Property 7` and `Property 8`

  - [-] 2.6 Implement review query functions in `src/lib/supabase/queries/reviews.ts`
    - `getApprovedReviews(supabase, productId)` — SELECT WHERE `is_approved = true`, joining `profiles(first_name)`
    - `submitReview(supabase, payload)` — INSERT with `is_approved = false`
    - `hasUserReviewed(supabase, userId, productId)` — boolean check
    - `getPendingReviews(supabase)` — all unapproved, joining `products(name)` and `profiles(first_name)`
    - `approveReview(supabase, id)` — set `is_approved = true`
    - `deleteReview(supabase, id)` — hard delete
    - _Requirements: 9.1, 9.3, 9.5, 9.7, 9.8, 9.9_

  - [ ]* 2.7 Write property test for average rating (Property 10)
    - **Property 10: Average Rating Uses Approved Reviews Only**
    - **Validates: Requirements 9.6**
    - Use `fc.array(fc.record({ is_approved: fc.boolean(), rating: fc.integer({ min: 1, max: 5 }) }))` to assert `calculateAverageRating` uses only approved reviews; if none approved, returns `null` or `0`
    - Tag: `// Feature: aroma-affaire-full-app, Property 10`

  - [-] 2.8 Implement wishlist query functions in `src/lib/supabase/queries/wishlist.ts`
    - `getWishlistProductIds(supabase, userId)` — returns `string[]`
    - `getWishlistWithProducts(supabase, userId)` — returns `WishlistItem[]` with joined product data
    - `addToWishlist(supabase, userId, productId)`
    - `removeFromWishlist(supabase, userId, productId)`
    - _Requirements: 10.3, 10.4, 10.5, 10.6_

  - [-] 2.9 Implement profile and address query functions in `src/lib/supabase/queries/profiles.ts`
    - `getProfile(supabase, userId)` — returns `Profile | null`
    - `updateProfile(supabase, userId, updates)` — partial update of first_name, last_name, phone
    - `getAddresses(supabase, userId)` — returns `UserAddress[]`
    - `addAddress(supabase, userId, data)`
    - `setDefaultAddress(supabase, userId, addressId)` — set target to `true`, all others to `false` in a single operation
    - `deleteAddress(supabase, addressId)`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

  - [ ]* 2.10 Write property tests for default address exclusivity and profile role (Properties 9 & 11)
    - **Property 9: Default Address Exclusivity**
    - **Validates: Requirements 11.5**
    - Use `fc.array(address, { minLength: 1 })` + index to assert exactly one address has `is_default = true` after `setDefaultAddress`
    - **Property 11: New User Profile Role**
    - **Validates: Requirements 4.3**
    - Use `fc.record({ email: fc.emailAddress(), first_name: fc.string(), last_name: fc.string(), phone: fc.string() })` to assert `buildProfilePayload(data).role === 'customer'` always
    - Tag: `// Feature: aroma-affaire-full-app, Property 9` and `Property 11`

  - [ ]* 2.11 Write property test for soft delete payload (Property 12)
    - **Property 12: Soft Delete Produces Inactive Product**
    - **Validates: Requirements 5.6**
    - Use `fc.string()` as product ID; assert `buildSoftDeletePayload(id)` returns `{ is_active: false }` with no other fields
    - Tag: `// Feature: aroma-affaire-full-app, Property 12`

- [~] 3. Checkpoint — data layer complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 4. API routes
  - [~] 4.1 Create `POST /api/orders` route at `src/app/api/orders/route.ts`
    - Zod schema validation of all required fields
    - Calculate `subtotal`, validate coupon if provided, `discount_amount = floor(subtotal * pct / 100)`, `delivery_fee = 200`, `totalAmount = subtotal + 200 - discount_amount`
    - Call `createOrder()` from the orders query module
    - Return `{ orderId }` on success; `{ error }` with 400/500 on failure
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9, 3.10, 3.11, 7.2, 7.5, 7.6, 8.1, 8.4, 8.5_

  - [~] 4.2 Create `POST /api/coupons/validate` route at `src/app/api/coupons/validate/route.ts`
    - Accept `{ code: string }` body
    - Query `coupons` WHERE `code = :code AND is_active = true AND (expires_at IS NULL OR expires_at > now())`
    - Return `{ code, discount_percentage }` on 200; `{ error: "Invalid or expired coupon code." }` on 404
    - _Requirements: 7.2, 7.3, 7.4_

- [ ] 5. Storefront pages — product catalog
  - [~] 5.1 Convert `src/app/shop/page.tsx` to a Server Component
    - Call `createClient()` + `getActiveProducts(supabase)` to replace the in-memory store
    - Render prices with `formatPKR()`; retain existing grid/filter layout
    - Wishlist heart icon: client sub-component that reads wishlist state when authenticated, redirects to `/login?next=/shop` when unauthenticated and clicked
    - Display user-facing error message if Supabase fetch fails
    - _Requirements: 2.1, 2.4, 2.5, 2.6, 2.7, 10.1, 10.2, 10.6_

  - [~] 5.2 Convert `src/app/product/[id]/page.tsx` to a Server Component
    - Call `getProductWithVariants(supabase, id)` — show `notFound()` if null
    - Show only active variants in the size selector
    - Show "Out of Stock" badge and hide "Add to Shopping Bag" when no active variants
    - Fetch approved reviews + compute average rating/count from approved reviews only
    - Wishlist toggle button (same auth-gate logic as shop page)
    - _Requirements: 2.2, 2.3, 2.7, 9.1, 9.6, 10.1, 10.2, 10.6_

- [ ] 6. Checkout and order confirmation
  - [~] 6.1 Update `src/app/checkout/page.tsx` with full form, coupon, delivery fee, and Supabase order submission
    - Add Zod schema + React Hook Form for all checkout fields including `postal_code`, `giftWrap`, `giftMessage`
    - Add coupon code input + "Apply" button calling `POST /api/coupons/validate`; show discount on success, "Invalid or expired coupon code." on failure
    - Show order summary: subtotal, Delivery Fee PKR 200, discount (if coupon applied), total via `formatPKR()`
    - Remove any "Complimentary" delivery label
    - On submit: `POST /api/orders`; on success clear cart + redirect to `/order-confirmation/[id]`; on failure toast "Failed to place order. Please try again."
    - Server Component wrapper reads session to pre-fill name, email, phone, address, city from profile/default address
    - _Requirements: 3.1, 3.2, 3.3, 3.8, 3.9, 3.12, 3.13, 7.1, 7.2, 7.3, 7.4, 7.7, 8.1, 8.2, 8.3, 8.4_

  - [ ]* 6.2 Write property test for checkout form validation (Property 6)
    - **Property 6: Checkout Form Validation**
    - **Validates: Requirements 3.2**
    - Use `fc.record({ customerName: fc.string(), email: fc.string(), phone: fc.string(), address: fc.string(), city: fc.string() })` to assert `validateCheckoutForm` returns `{ valid: false }` whenever any required field is empty/whitespace, and `{ valid: true }` when all are non-empty after trimming
    - Tag: `// Feature: aroma-affaire-full-app, Property 6`

  - [~] 6.3 Update `src/app/order-confirmation/[id]/page.tsx` to fetch from Supabase
    - Call `getOrderById(supabase, id)` — display "Order not found" if null
    - Show order items, shipping info, all totals via `formatPKR()`
    - Show coupon code + discount line when applied
    - No authentication check on this page
    - _Requirements: 3.8, 3.12, 6.7, 8.2_

- [ ] 7. Authentication pages
  - [~] 7.1 Create `src/app/register/page.tsx` sign-up form
    - Fields: email, password, confirmPassword, firstName, lastName, phone
    - On submit: `supabase.auth.signUp()` then INSERT `profiles` row with `role = 'customer'`
    - Redirect to homepage on success
    - _Requirements: 4.2, 4.3_

  - [~] 7.2 Create `src/app/login/page.tsx` sign-in form
    - Fields: email, password
    - On submit: `supabase.auth.signInWithPassword()`
    - On success: redirect to `?next` param or `/`
    - On failure: show "Invalid email or password."
    - _Requirements: 4.4, 4.5, 4.6_

  - [~] 7.3 Create sign-out Server Action at `src/app/actions/auth.ts`
    - `'use server'` function that calls `supabase.auth.signOut()` and `redirect('/')`
    - _Requirements: 4.7_

  - [~] 7.4 Update `src/components/layout/Navbar.tsx` to show auth state
    - Convert to a Server Component wrapper that reads session and profile role
    - Inner `NavbarClient` conditionally renders: unauthenticated → "Sign In" link to `/login`; authenticated customer → first name + `/account` link; admin role → additional "Admin" link to `/admin`
    - _Requirements: 4.8, 4.9_

- [~] 8. Checkpoint — auth and storefront complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Admin pages
  - [~] 9.1 Create `src/app/admin/layout.tsx` with role guard
    - Read session profile role with `createClient()`
    - If role is not `superadmin` or `manager`, return HTTP 403 response
    - _Requirements: 4.11_

  - [~] 9.2 Create admin products list page at `src/app/admin/products/page.tsx`
    - Call `getAllProductsAdmin(supabase)` — display name, category, concentration, variant count, total stock
    - Inline `is_active` toggle button using `setProductActive()` Server Action
    - Links to `/admin/products/new` and `/admin/products/[id]/edit`
    - _Requirements: 5.1, 5.8_

  - [~] 9.3 Create admin product create page at `src/app/admin/products/new/page.tsx`
    - Client form: name, description, category, concentration, image URLs, topNotes, middleNotes, baseNotes, at least one variant (size, price, stock, optional SKU)
    - Zod validation; highlight invalid fields with field-level error messages
    - On submit: INSERT product + INSERT product_variants; redirect to `/admin/products`
    - _Requirements: 5.2, 5.3, 5.7_

  - [~] 9.4 Create admin product edit page at `src/app/admin/products/[id]/edit/page.tsx`
    - Pre-populate form from `getProductWithVariants(supabase, id)`
    - On save: UPDATE product + UPSERT variants
    - Soft delete button: calls `softDeleteProduct()` and redirects to products list
    - _Requirements: 5.4, 5.5, 5.6_

  - [~] 9.5 Create admin orders list page at `src/app/admin/orders/page.tsx`
    - Call `getOrdersAdmin(supabase, { status?, page: 1, pageSize: 25 })`
    - Status filter tabs (all, pending, confirmed_via_call, shipped, delivered, returned, cancelled)
    - Pagination: 25 per page
    - All amounts via `formatPKR()`
    - _Requirements: 6.1, 6.2, 6.3, 6.6_

  - [~] 9.6 Create admin order detail page at `src/app/admin/orders/[id]/page.tsx`
    - Fetch order with items using `getOrderById(supabase, id)`
    - Show all order fields, items (name, size, qty, price), shipping info, coupon/discount
    - Status selector → `updateOrderStatus()` Server Action + success confirmation
    - All amounts via `formatPKR()`
    - _Requirements: 6.4, 6.5, 6.6, 6.7_

  - [~] 9.7 Create admin reviews page at `src/app/admin/reviews/page.tsx`
    - Call `getPendingReviews(supabase)` — product name, reviewer first name, rating, comment
    - Approve button → `approveReview()` Server Action, remove from list
    - Reject button → `deleteReview()` Server Action, remove from list
    - _Requirements: 9.7, 9.8, 9.9_

- [ ] 10. Account pages
  - [~] 10.1 Create `src/app/account/layout.tsx` auth guard
    - Read session; if unauthenticated redirect to `/login?next=/account`
    - _Requirements: 4.10_

  - [~] 10.2 Create `src/app/account/profile/page.tsx`
    - Load profile with `getProfile(supabase, user.id)`
    - Client form for editing first_name, last_name, phone
    - On save: `updateProfile()` + success toast
    - _Requirements: 11.1, 11.2_

  - [~] 10.3 Create `src/app/account/addresses/page.tsx`
    - Load `getAddresses(supabase, user.id)`
    - Add new address form → `addAddress()`
    - Set default button → `setDefaultAddress()`
    - Delete button → `deleteAddress()`
    - _Requirements: 11.3, 11.4, 11.5, 11.6_

  - [~] 10.4 Create `src/app/account/orders/page.tsx`
    - Load `getMyOrders(supabase, user.id)` sorted by `created_at DESC`
    - Each row links to `/order-confirmation/[id]`
    - _Requirements: 11.7, 11.8_

  - [~] 10.5 Create `src/app/account/wishlist/page.tsx`
    - Load `getWishlistWithProducts(supabase, user.id)`
    - Product cards: name, image, starting price via `formatPKR()`, link to product detail page
    - _Requirements: 10.5_

- [~] 11. Final checkpoint — full integration complete
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- All monetary values are PKR integers; always display via `formatPKR()`
- Payment method is COD only — no payment gateway integration needed
- Guest checkout is the primary flow; auth never gates purchasing
- `fast-check` must be installed: `npm install -D fast-check`
- Vitest is the assumed test runner: `npx vitest --run` for single execution
- Each property test should run a minimum of 100 iterations
- The `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` env name is supported alongside the standard `NEXT_PUBLIC_SUPABASE_ANON_KEY` during the migration period

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.3"] },
    { "id": 1, "tasks": ["1.2", "1.4", "2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "2.6", "2.8", "2.9"] },
    { "id": 3, "tasks": ["2.5", "2.7", "2.10", "2.11", "4.1", "4.2"] },
    { "id": 4, "tasks": ["5.1", "5.2", "6.1", "6.3", "7.1", "7.2", "7.3"] },
    { "id": 5, "tasks": ["6.2", "7.4", "9.1"] },
    { "id": 6, "tasks": ["9.2", "9.3", "9.4", "9.5", "9.6", "9.7", "10.1"] },
    { "id": 7, "tasks": ["10.2", "10.3", "10.4", "10.5"] }
  ]
}
```
