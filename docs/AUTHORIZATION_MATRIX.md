# Authorization test matrix

Run with `npm run test:db` (needs a local PostgreSQL 15+). The script applies every
migration and the seed to a throwaway database, then runs
`supabase/tests/01_authorization_matrix.sql`. Every line must print `PASS`;
the first failure aborts the run.

Last local run: **64 / 64 passed** (PostgreSQL 16).

| Actor | Action | Expected | Enforced by |
|---|---|---|---|
| Visitor | Browse categories, available products, restaurant info | Allowed | RLS select policies |
| Visitor | Read orders / profiles, create category, place order | Denied | Grants + RLS |
| Visitor | See an unavailable or archived product | Hidden | RLS `is_active and is_available` |
| New user | Sign up with `role: "admin"` in metadata | Gets CUSTOMER | `private.handle_new_user()` ignores metadata role |
| Customer | Change own `role` or `is_active` | Denied | Column grants + `guard_profile_update` trigger |
| Customer | Update own name / phone | Allowed | Column grant + RLS |
| Customer | Create a cart for another user | Denied | RLS `with check` |
| Customer | Change product prices | No effect | RLS (0 rows) |
| Customer | Insert an order directly | Denied | No insert grant on `orders` |
| Customer | Checkout | Totals computed from DB prices | `public.place_order()` |
| Customer | Submit the same checkout twice / 5× concurrently | One order | Idempotency key + cart row lock |
| Customer | Set order status / verify own payment | Denied | Role check in RPCs |
| Customer | Upload payment proof into another user's folder | Denied | Storage policy on folder name |
| Customer | Upload product images | Denied | Storage policy |
| Customer B | Read customer A's orders, payments, reservations, cart, notifications, proofs | Nothing returned | RLS ownership |
| Customer B | Cancel customer A's order | Denied | Ownership check in RPC |
| Customer | Read admin stats | Denied | `private.is_admin()` |
| Staff | Read operational orders | Allowed | RLS `is_staff_or_admin()` |
| Staff | Change order totals | Denied | No update grant + immutable trigger |
| Staff | Promote self / manage staff | Denied | Column grants + admin-only RPC |
| Staff | Invalid transition (pending → completed, delivery ready → completed) | Denied | `order_transition_allowed()` |
| Staff | Full delivery flow | Allowed, 6 history rows | RPC + history trigger |
| Staff | View payment proof, verify payment | Allowed, verifier recorded | Storage policy + RPC |
| Staff | Refund | Denied (admin only) | RPC |
| Staff | Confirm reservation on a too-small table | Denied | Capacity check |
| Staff | Overlapping booking on the same table | Denied | `EXCLUDE USING gist` constraint |
| Anyone (even raw SQL) | Overlapping confirmed booking | Denied | Exclusion constraint |
| Admin | Manage categories / products | Allowed | Admin RLS |
| Admin | Price change after an order | Old order keeps its snapshot | `order_items` snapshot + immutability trigger |
| Admin | Delete historical orders | Denied | No delete grant + trigger |
| Admin | Sales report / dashboard | Real numbers | Admin RPCs |
| Deactivated staff | Read orders | Nothing returned | `is_active` in role helper |
| System | Stock after order | Decremented atomically | `place_order()` |
