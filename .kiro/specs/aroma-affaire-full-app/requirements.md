# Requirements Document

## Introduction

Aroma Affaire is a luxury fragrance e-commerce store built on Next.js 14 (App Router) with Supabase as the backend (Postgres + Auth). The application already has a working UI with hardcoded/in-memory data. This specification covers the full integration of Supabase and the completion of all unbuilt features:

1. Supabase client initialisation and data layer replacement
2. Product catalog served from the database
3. Order persistence to Supabase
4. User authentication (sign-up, sign-in, sign-out)
5. Admin product CRUD (create, update, delete)
6. Admin order management (view, filter, update status)
7. Coupon code application at checkout
8. Correct delivery fee logic (PKR 200 flat)
9. Customer reviews (submit, approve, display)
10. Wishlist functionality
11. User profile management and saved addresses

All monetary values are in Pakistani Rupees (PKR) as integers. The only payment method is Cash on Delivery (COD). Guest checkout is supported without requiring authentication.

---

## Glossary

- **System**: The Aroma Affaire Next.js application as a whole
- **Supabase_Client**: The singleton Supabase JS client used for all database and auth operations
- **Product**: A fragrance entry with metadata (name, description, category, images, notes)
- **Product_Variant**: A size/price/stock combination belonging to a Product (e.g., 30 ml, 50 ml, 100 ml)
- **Cart**: The client-side shopping cart stored in `localStorage`
- **Order**: A placed purchase record persisted to Supabase with associated Order_Items
- **Order_Item**: A single line item within an Order recording product, variant, quantity, and price at purchase
- **Coupon**: A discount code with a percentage discount stored in Supabase
- **Guest**: An unauthenticated visitor who places an order without an account
- **Customer**: An authenticated user with a `profiles` row and the `customer` role
- **Admin**: An authenticated user with the `superadmin` or `manager` role
- **Review**: A star rating (1–5) and optional comment submitted by a Customer for a Product
- **Wishlist_Item**: A saved Product associated with a Customer's wishlist
- **Delivery_Fee**: A flat PKR 200 charge applied to every order
- **Auth_Session**: The Supabase authentication session maintained server-side via cookies
- **Profile**: The `profiles` row in Supabase linked 1-to-1 with an Auth user
- **Address**: A row in `user_addresses` belonging to a Customer
- **Order_Status**: One of `pending`, `confirmed_via_call`, `shipped`, `delivered`, `returned`, `cancelled`
- **RLS**: Row Level Security policies applied to Supabase tables

---

## Requirements

### Requirement 1: Supabase Client Initialisation

**User Story:** As a developer, I want a single, correctly configured Supabase client available to all server and client components, so that all database and authentication operations use a consistent, authenticated connection.

#### Acceptance Criteria

1. THE System SHALL export a browser Supabase client from `src/lib/supabase/client.ts` using `createBrowserClient` from `@supabase/ssr`.
2. THE System SHALL export a server Supabase client factory from `src/lib/supabase/server.ts` using `createServerClient` from `@supabase/ssr` that reads and writes cookies from the Next.js request/response.
3. THE System SHALL store Supabase credentials exclusively in environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. IF the environment variables are absent at build time, THEN THE System SHALL throw a descriptive error identifying the missing variable names.
5. THE System SHALL include a Next.js middleware at `src/middleware.ts` that refreshes the Auth_Session cookie on every request so server components always receive a valid session.

---

### Requirement 2: Product Catalog from Database

**User Story:** As a shopper, I want to browse real products fetched from the database, so that the catalog reflects the actual inventory managed by admins.

#### Acceptance Criteria

1. WHEN the Shop page is loaded, THE System SHALL fetch all Products where `is_active = true` from Supabase and render them.
2. WHEN the Product Detail page is loaded, THE System SHALL fetch the single Product and all its Product_Variants from Supabase by product ID.
3. WHEN a product has no active Product_Variants, THE System SHALL hide the "Add to Shopping Bag" button and display an "Out of Stock" indicator.
4. WHEN products are fetched, THE System SHALL sort them by creation date descending by default, applying this sort to both the in-memory `ProductService` and Supabase queries during migration.
5. THE System SHALL replace all usages of the in-memory `ProductService` in `src/lib/store.ts` with Supabase queries for read operations on the storefront.
6. IF a Supabase read error occurs during product fetch, THEN THE System SHALL display a user-facing error message; if the console logging call itself fails, THE System SHALL still show the user-facing error message.
7. THE System SHALL display product prices in PKR format (e.g., "PKR 2,500") throughout the storefront.

---

### Requirement 3: Order Persistence

**User Story:** As a shopper (guest or authenticated), I want my placed order to be saved permanently after filling in the required shipping fields, so that the store can fulfil my purchase without requiring me to create an account.

#### Acceptance Criteria

1. THE System SHALL NOT require a user account or authentication to place an order — guest checkout is the primary, fully supported flow.
2. WHEN a Guest or Customer submits the checkout form, THE System SHALL validate that `customerName`, `email`, `phone`, `address`, and `city` are all non-empty before submission; IF any required field is missing, THE System SHALL highlight that field with an inline error and prevent submission.
3. WHEN a Guest or Customer submits a valid checkout form, THE System SHALL insert a row into the `orders` table in Supabase with all shipping, pricing, and coupon fields populated.
4. WHEN an order is inserted, THE System SHALL insert one row into `order_items` for each Cart item, recording `productId`, `variantId`, `name`, `variantSize`, `quantity`, and `price_at_purchase`.
5. WHEN an order is inserted, THE System SHALL decrement the `stock` field of each affected Product_Variant by the ordered quantity within the same database transaction.
6. WHEN a Customer is authenticated at checkout, THE System SHALL populate the `user_id` field of the order with the Customer's auth UID.
7. WHEN a Guest checks out, THE System SHALL leave the `user_id` field null on the order.
8. WHEN the order is successfully persisted, THE System SHALL clear the Cart from `localStorage` and redirect the user to the Order Confirmation page at `/order-confirmation/[id]`.
9. IF the Supabase insert fails, THEN THE System SHALL display a toast notification with the message "Failed to place order. Please try again." without clearing the Cart.
10. THE System SHALL set the initial `status` of every new order to `pending`.
11. THE System SHALL record the `delivery_fee` as 200 (PKR) on every order row.
12. WHEN any visitor (guest or authenticated) visits the Order Confirmation page, THE System SHALL fetch the order from Supabase by ID and display it — no authentication check is performed on this page.
13. WHEN an authenticated Customer is on the checkout page, THE System SHALL pre-fill `customerName`, `email`, and `phone` from their Profile as a convenience, but the fields remain editable.

---

### Requirement 4: Authentication (Optional — Unlocks Extra Features)

**User Story:** As a shopper, I want the option to create an account and sign in so that I can access my order history, wishlist, and saved addresses — but I should never be forced to register just to place an order.

#### Acceptance Criteria

1. THE System SHALL make authentication entirely optional — all storefront pages including cart and checkout SHALL be accessible without signing in.
2. THE System SHALL provide a sign-up flow at `/register` that collects email, password, first name, last name, and phone number.
3. WHEN a new user signs up successfully, THE System SHALL insert a row into the `profiles` table with `role = 'customer'` and the provided first name, last name, and phone fields.
4. THE System SHALL provide a sign-in flow at `/login` accepting email and password via Supabase Auth.
5. WHEN sign-in succeeds, THE System SHALL redirect the user to the page they were visiting before sign-in (via a `next` query param), or to the homepage if no prior page is recorded.
6. WHEN sign-in fails due to incorrect credentials, THE System SHALL display the message "Invalid email or password."
7. THE System SHALL provide a sign-out action that terminates the Auth_Session and redirects the user to the homepage.
8. WHILE a Customer is authenticated, THE Navbar SHALL display the customer's first name and a link to `/account` in place of the generic user icon.
9. WHILE a visitor is unauthenticated, THE Navbar SHALL display a "Sign In" link pointing to `/login`.
10. THE System SHALL protect the `/account` route family so that unauthenticated visitors are redirected to `/login?next=/account`.
11. THE System SHALL protect the `/admin` route family so that users without the `superadmin` or `manager` role receive a 403 Forbidden response.
12. WHEN an authenticated Customer visits `/checkout`, THE System SHALL pre-fill `customerName`, `email`, and `phone` from their Profile as a convenience; the fields remain editable.
13. WHERE an authenticated Customer has a saved default Address, THE System SHALL pre-fill the `address` and `city` fields at checkout; the fields remain editable.

---

### Requirement 5: Admin Product CRUD

**User Story:** As an Admin, I want to create, update, and delete products and their variants from the admin dashboard, so that the catalog stays accurate.

#### Acceptance Criteria

1. THE System SHALL provide an admin product list page at `/admin/products` displaying all Products (active and inactive) with name, category, variant count, and total stock.
2. THE System SHALL provide an admin product creation form at `/admin/products/new` that collects name, description, category, image URLs, top/middle/base notes, and at least one Product_Variant (size, price, stock, optional SKU).
3. WHEN an Admin submits a valid product creation form, THE System SHALL insert the Product and its Product_Variants into Supabase and redirect to the product list.
4. THE System SHALL provide an admin product edit page at `/admin/products/[id]/edit` pre-populated with existing product data.
5. WHEN an Admin submits a valid product edit form, THE System SHALL update the Product row and upsert its Product_Variants in Supabase.
6. WHEN an Admin deletes a product, THE System SHALL set `is_active = false` on the Product row (soft delete) rather than removing the row.
7. IF an Admin attempts to submit a product form with a missing required field, THEN THE System SHALL highlight the invalid field and display a field-level error message.
8. THE System SHALL allow an Admin to toggle a product's `is_active` status from the product list page without opening the edit form.

---

### Requirement 6: Admin Order Management

**User Story:** As an Admin, I want to view, filter, and update the status of customer orders, so that I can fulfil and track all purchases.

#### Acceptance Criteria

1. THE System SHALL provide an admin orders page at `/admin/orders` that lists all orders with order ID, customer name, total amount (PKR), status, and creation date.
2. WHEN an Admin selects a status filter on the orders page, THE System SHALL reload the list showing only orders matching that Order_Status.
3. THE System SHALL provide pagination or infinite scroll on the orders list, loading 25 orders per page.
4. THE System SHALL provide an admin order detail page at `/admin/orders/[id]` showing all order fields, order items (name, size, quantity, price), and shipping information.
5. WHEN an Admin selects a new Order_Status from the detail page, THE System SHALL update the `status` field in Supabase and display a success confirmation.
6. THE System SHALL display all monetary amounts on admin pages in PKR format.
7. THE System SHALL display the coupon code and discount amount on the order detail page when a coupon was applied.

---

### Requirement 7: Coupon Code at Checkout

**User Story:** As a shopper, I want to apply a coupon code at checkout, so that I can receive a percentage discount on my order.

#### Acceptance Criteria

1. THE System SHALL display a coupon code input field and "Apply" button on the checkout page.
2. WHEN a shopper submits a coupon code, THE System SHALL query the `coupons` table for a row matching the code where `is_active = true` and `expires_at` is null or in the future.
3. WHEN a valid Coupon is found, THE System SHALL display the discount percentage and the calculated discount amount (PKR), and subtract the discount from the subtotal in the order summary.
4. IF the coupon code does not match any active, non-expired Coupon, THEN THE System SHALL display the message "Invalid or expired coupon code."
5. WHEN the order is placed with an applied Coupon, THE System SHALL record the `coupon_code` and `discount_amount` on the order row in Supabase.
6. THE System SHALL calculate `discount_amount` as `floor(subtotal * discount_percentage / 100)` (integer PKR, rounded down).
7. WHEN a shopper removes or clears the coupon code field, THE System SHALL reset the discount and recalculate the order total without the discount.

---

### Requirement 8: Delivery Fee

**User Story:** As a shopper, I want to see the correct delivery fee at checkout, so that I know the full cost of my order before placing it.

#### Acceptance Criteria

1. THE System SHALL apply a flat Delivery_Fee of PKR 200 to every order regardless of order size, weight, or destination.
2. THE System SHALL display "PKR 200" as the delivery fee line item in the checkout order summary and on the Order Confirmation page.
3. THE System SHALL remove the "Complimentary" delivery label and replace it with the PKR 200 fee throughout the storefront UI.
4. THE System SHALL calculate `totalAmount` as `subtotal + delivery_fee - discount_amount`.
5. THE System SHALL persist `delivery_fee = 200` on every order row in Supabase.

---

### Requirement 9: Customer Reviews

**User Story:** As a Customer, I want to submit a review for a product I have purchased, and as a shopper I want to read approved reviews, so that I can make informed purchasing decisions.

#### Acceptance Criteria

1. THE System SHALL display approved Reviews (where `is_approved = true`) on the Product Detail page, showing star rating, comment, and reviewer's first name.
2. WHEN a Customer is authenticated and views a Product Detail page, THE System SHALL display a "Write a Review" form below the reviews list.
3. WHEN a Customer submits a review with a rating between 1 and 5 and an optional comment, THE System SHALL insert a row into the `reviews` table with `is_approved = false`.
4. IF a Customer submits a review without selecting a rating, THEN THE System SHALL display the message "Please select a star rating."
5. WHEN a Customer has already submitted a Review for a Product, THE System SHALL hide the "Write a Review" form and display "You have already reviewed this product."
6. THE System SHALL display the average star rating and total review count on the Product Detail page, calculated from approved Reviews only.
7. THE System SHALL provide an admin reviews page at `/admin/reviews` listing all pending (unapproved) Reviews with product name, reviewer, rating, and comment.
8. WHEN an Admin approves a Review from the admin reviews page, THE System SHALL set `is_approved = true` on the Review row and remove it from the pending list.
9. WHEN an Admin rejects a Review from the admin reviews page, THE System SHALL delete the Review row from Supabase.

---

### Requirement 10: Wishlist

**User Story:** As a Customer, I want to save products to a wishlist, so that I can easily find and purchase them later.

#### Acceptance Criteria

1. THE System SHALL display a wishlist toggle button (heart icon) on each product card in the Shop page and on the Product Detail page.
2. WHEN an unauthenticated visitor clicks the wishlist toggle, THE System SHALL redirect the visitor to `/login?next=[current-page]` with the current page URL as the return destination.
3. WHEN an authenticated Customer clicks the wishlist toggle on a product not in their wishlist, THE System SHALL insert a row into the `wishlists` table and update the heart icon to filled/active state.
4. WHEN an authenticated Customer clicks the wishlist toggle on a product already in their wishlist, THE System SHALL delete the corresponding row from the `wishlists` table and update the heart icon to empty/inactive state.
5. THE System SHALL provide a wishlist page at `/account/wishlist` listing the Customer's saved Products with name, image, starting price, and a direct link to the Product Detail page.
6. WHEN a Customer is authenticated, THE System SHALL load their wishlist state on page load so previously saved products display the filled heart icon.
7. THE System SHALL NOT require authentication to browse the shop or product pages — the wishlist button is the only gated action on those pages.

---

### Requirement 11: User Profile and Saved Addresses

**User Story:** As a Customer, I want to manage my profile and save delivery addresses, so that checkout is faster and my account information is up to date.

#### Acceptance Criteria

1. THE System SHALL provide an account profile page at `/account/profile` where a Customer can view and update their first name, last name, and phone number.
2. WHEN a Customer submits a valid profile update, THE System SHALL update the corresponding `profiles` row in Supabase and display a success notification.
3. THE System SHALL provide an address management page at `/account/addresses` where a Customer can view all their saved Addresses.
4. WHEN a Customer adds a new Address, THE System SHALL insert a row into `user_addresses` with the provided address line, city, state, postal code, and country.
5. WHEN a Customer marks an Address as default, THE System SHALL set `is_default = true` on that Address row and set `is_default = false` on all other Address rows belonging to the same Customer.
6. WHEN a Customer deletes an Address, THE System SHALL remove the corresponding row from `user_addresses`.
7. THE System SHALL provide an order history page at `/account/orders` listing all Orders where `user_id` matches the authenticated Customer, ordered by creation date descending.
8. WHEN a Customer clicks an order in the order history list, THE System SHALL navigate to the Order Confirmation page for that order.
9. IF a Customer attempts to view an order that does not belong to their account, THEN THE System SHALL return a 404 Not Found response.
