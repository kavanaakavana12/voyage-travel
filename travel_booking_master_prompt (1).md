# Travel Agency Booking Website — Master Build Prompt & System Architecture

**Reference model:** Goibibo-style multi-service travel agency
**Use case:** Cybersecurity hackathon — "Build It, Break It, Fix It"
**Build window:** ~3 hours | **Pentest window:** ~2 hours | **Patch window:** ~1.5 hours

---

## 1. Project Overview

A travel agency web app offering **five service types** — Bus, Car, Cab, Hotel,
and Van — from a fixed, agency-controlled inventory. A user picks a place,
travel dates, and timing, and can combine multiple services into a single
booking (e.g. Hotel + Cab package, like Goibibo's bundled deals). The agency
manages allocation, pricing, and status of every booking. Admins manage the
service inventory and view/manage all bookings.

**Confirmed build decisions:**
- All 5 service types are implemented, kept simple (one shared listing model with a `type` field, not five separate systems).
- A single booking can combine multiple services (e.g. Hotel + Cab), not just one.
- Service inventory is fixed and agency-controlled — no vendor/partner self-listing.
- Reviews/comments are included, attached to individual service listings.
- Image upload is included (service listing photos + user profile picture).
- Admin account is created through normal signup, then manually promoted — no pre-seeded default credentials.
- No real email sending — all confirmations/status updates are shown in-app only.
- Vulnerabilities should emerge from normal developer shortcuts, not artificially forced bugs.

---

## 2. System Architecture

```
                        ┌─────────────────────┐
                        │      Frontend        │
                        │  (React / HTML+JS)   │
                        │  - Login/Signup UI    │
                        │  - Service search     │
                        │    (place/date/type)  │
                        │  - Multi-service       │
                        │    booking cart        │
                        │  - My Bookings page    │
                        │  - Reviews/comments    │
                        │  - Image upload forms  │
                        │  - Admin dashboard     │
                        └──────────┬───────────┘
                                   │  HTTPS (REST API calls)
                                   ▼
                        ┌─────────────────────┐
                        │    Backend / API     │
                        │ (Node+Express /      │
                        │  Flask / PHP)         │
                        │  - Auth (session/JWT) │
                        │  - Service search      │
                        │  - Booking + cart      │
                        │    logic (multi-item)  │
                        │  - Promo code engine   │
                        │  - Review handling     │
                        │  - Upload handling     │
                        │  - Admin routes        │
                        └──────┬───────────┬────┘
                               │ SQL       │ File writes
                               ▼           ▼
                  ┌─────────────────┐  ┌─────────────────┐
                  │    Database      │  │  File Storage    │
                  │ (MySQL/SQLite/   │  │ (local /uploads  │
                  │  PostgreSQL)     │  │  folder or S3)   │
                  │  - users          │  │  - service        │
                  │  - service_listings│  │    listing images │
                  │  - bookings       │  │  - profile        │
                  │  - booking_items  │  │    pictures       │
                  │  - promo_codes    │  └─────────────────┘
                  │  - reviews        │
                  └─────────────────┘

        Auxiliary:
        - Mock payment step (no real gateway integration)
        - In-app only confirmations (no real email sending)
        - Logging layer (for rate-limiting / access logs)
```

### Component responsibilities

| Layer | Responsibility |
|---|---|
| Frontend | Renders UI, sends requests, displays server responses (should NOT enforce security — server must) |
| Backend/API | Auth, session/token validation, ownership checks, business logic (pricing, availability across service types, promo codes), input validation |
| Database | Stores users, service inventory, bookings + booking items, reviews — no logic should live only in the frontend |

---

## 3. Database Schema (minimum viable)

A single `service_listings` table with a `type` field keeps this buildable in
3 hours instead of five separate systems. A booking can have multiple
`booking_items`, each pointing at one service listing — this is what enables
bundling (Hotel + Cab in one booking).

```sql
users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100),
  email VARCHAR(100) UNIQUE,
  password_hash VARCHAR(255),
  role ENUM('user','admin') DEFAULT 'user',
  profile_image_url VARCHAR(255),
  created_at TIMESTAMP
)

service_listings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  type ENUM('bus','car','cab','hotel','van'),
  name VARCHAR(100),
  place VARCHAR(100),
  description TEXT,
  price DECIMAL(10,2),          -- per seat/night/trip depending on type
  available_units INT,          -- seats / rooms / vehicles available
  image_url VARCHAR(255)
)

bookings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT,
  place VARCHAR(100),
  start_date DATE,
  end_date DATE,
  total_price DECIMAL(10,2),
  promo_code VARCHAR(20),
  status ENUM('pending','confirmed','cancelled'),
  created_at TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
)

booking_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  booking_id INT,
  service_listing_id INT,
  timing VARCHAR(50),           -- e.g. pickup time, check-in time
  quantity INT,                 -- travelers / rooms / vehicles booked
  item_price DECIMAL(10,2),
  FOREIGN KEY (booking_id) REFERENCES bookings(id),
  FOREIGN KEY (service_listing_id) REFERENCES service_listings(id)
)

promo_codes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(20) UNIQUE,
  discount_percent INT,
  max_uses INT,
  times_used INT DEFAULT 0,
  expires_at DATE
)

reviews (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT,
  service_listing_id INT,
  comment TEXT,
  rating INT,
  created_at TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (service_listing_id) REFERENCES service_listings(id)
)
```

---

## 4. API Endpoints (REST)

| Method | Endpoint | Purpose | Auth required |
|---|---|---|---|
| POST | `/api/signup` | Create account | No |
| POST | `/api/login` | Authenticate, return session/token | No |
| GET | `/api/services` | Search listings by `place`, `type`, `dates` | No |
| GET | `/api/services/:id` | View one service listing | No |
| POST | `/api/bookings` | Create a booking with one or more `booking_items` | Yes (user) |
| GET | `/api/bookings/:id` | View a specific booking (with its items) | Yes (owner or admin) |
| GET | `/api/bookings/my` | List current user's bookings | Yes (user) |
| PUT | `/api/bookings/:id` | Modify a booking (dates, items) | Yes (owner) |
| DELETE | `/api/bookings/:id` | Cancel a booking | Yes (owner) |
| POST | `/api/promo/apply` | Validate + apply promo code | Yes (user) |
| POST | `/api/services/:id/reviews` | Submit a review for a listing | Yes (user) |
| GET | `/api/services/:id/reviews` | List reviews for a listing | No |
| POST | `/api/upload/service-image` | Upload a service listing photo | Yes (admin) |
| POST | `/api/upload/profile-image` | Upload user profile picture | Yes (user) |
| GET | `/api/admin/bookings` | View all bookings | Yes (admin only) |
| PUT | `/api/admin/services/:id` | Edit pricing/availability for a listing | Yes (admin only) |

---

## 5. Build Workflow (for the team)

**Phase 1 — Build (3 hrs)**
1. Set up backend + DB schema above.
2. Implement signup/login with session or JWT auth.
3. Build service search (filter by place, type, dates) across all 5 types using the shared `service_listings` model.
4. Build the booking flow: search → add one or more services to a "trip cart" (e.g. Hotel + Cab for the same place/dates) → enter timing per item → promo code → mock payment → confirmation.
5. Build "My Bookings" (view/cancel/modify, showing all items in a booking).
6. Build admin dashboard (view all bookings, edit service listings/pricing/availability).
7. Build reviews/comments on service listing pages.
8. Build image upload for service listing photos (admin) and profile picture (user).
9. Wire up frontend to all endpoints above.

**Note on admin access:** role defaults to `user` on signup; manually promote
one account to `admin` directly in the database for testing. This keeps
misconfiguration testing focused on headers/config exposure rather than
default credentials.

**Phase 2 — Break / Pentest (2 hrs)**
Work through the checklist in Section 6 systematically. For each vuln found:
- Screenshot/record the exploit request (e.g. via browser devtools, Postman, or Burp)
- Note the exact endpoint, payload, and effect
- Rate severity (what could an attacker actually do — see money lost, data exposed, access gained)

**Phase 3 — Patch (1.5 hrs)**
- Fix the root cause server-side (never rely on frontend-only validation)
- Re-test the same exploit to confirm it's blocked
- Keep a before/after diff or git commit per fix

**Phase 4 — Report (0.5 hr)**
- Fill out one entry per vulnerability: description, exploit steps, fix, why the fix works

---

## 6. Vulnerability Checklist (multi-service booking specific)

- [ ] **IDOR** — change `booking_id` in `/api/bookings/:id` to view/cancel another user's multi-service booking
- [ ] **IDOR on booking items** — access/edit a `booking_item` belonging to someone else's booking by guessing its ID directly
- [ ] **Broken access control** — non-admin user calling `/api/admin/*` directly
- [ ] **Price manipulation** — client sends `total_price` or per-item `item_price` in the checkout request instead of server recalculating each item and the sum
- [ ] **Negative/zero quantity abuse** — booking with `quantity: -1` or `0` on any service item (e.g. -1 hotel rooms) to reduce/zero the total
- [ ] **Promo code abuse** — reusing a single-use code repeatedly, or applying it multiple times across bundled items, or bypassing `max_uses`/expiry server-side check
- [ ] **Date/timing logic bypass** — `end_date` earlier than `start_date`, or a pickup `timing` outside a service's operating hours
- [ ] **Race condition** — parallel requests booking the last `available_units` of a listing (e.g. last hotel room or last van), causing overbooking
- [ ] **Cross-service inconsistency** — booking a Hotel in one city and a Cab in another under the same trip without validation catching the mismatch
- [ ] **SQL injection** — service search box (place/type filters), login form, promo code field
- [ ] **XSS** — review/comment field on a service listing
- [ ] **CSRF** — cancel-booking or apply-promo-code actions without a token
- [ ] **Improper rate limiting** — login brute-force, promo code brute-force, booking spam
- [ ] **Sensitive info disclosure** — payment fields in API responses, verbose stack traces, predictable booking/booking-item ID enumeration
- [ ] **Security misconfiguration** — exposed `.env`/`.git`, missing CSP/X-Frame-Options headers, verbose framework error pages
- [ ] **Unrestricted file upload** — uploading a script/executable disguised as an image via `/api/upload/*`
- [ ] **Path traversal** — malicious filename during upload (e.g. `../../server.js`) overwriting files outside the intended folder

---

## 7. System Prompt (for use with an AI coding assistant)

Use this as the system/instruction prompt if a team wants AI help building the
site quickly, so the assistant produces a *realistic* multi-service agency
site rather than a single-trip toy:

```
You are helping build a multi-service travel agency booking web application
for a cybersecurity hackathon, modeled on Goibibo-style aggregators. The app
must be a REALISTIC, fully working booking site — not a toy demo.
Prioritize working end-to-end flows over polish.

Requirements:
1. Build with [chosen stack — e.g. Node.js/Express + MySQL, or Flask + SQLite].
2. Implement FIVE service types — Bus, Car, Cab, Hotel, Van — using ONE shared
   "service_listings" data model with a `type` field, not five separate
   systems. Each listing has a place, price, available units, and image.
3. Implement a search flow: user selects a place, travel dates, and service
   type(s), and browses matching listings.
4. Implement a bundled booking flow: a user can add MULTIPLE service items
   (e.g. one Hotel + one Cab) to a single booking before checkout, each with
   its own timing (pickup time / check-in time) and quantity. Store this as
   a booking with multiple booking_items, not one service per booking.
5. Implement "My Bookings" (view/edit/cancel own bookings, showing all items
   in each booking), reviews/comments per listing, image upload (listing
   photos for admin, profile picture for users), promo codes, and an admin
   dashboard (view all bookings, manage listings/pricing/availability).
6. All business logic (per-item and total pricing, promo validation,
   availability per listing, ownership checks) must be enforced on the
   SERVER, not just the frontend — build it the way a real (but not
   security-hardened) developer would: functional first, without
   deliberately planting bugs or deliberately hiding checks.
7. Use a real database with the schema provided, not mock/in-memory data.
8. Do not add any security features (rate limiting, CSRF tokens, input
   sanitization, file type/size validation on uploads, ownership checks
   beyond basic auth) unless explicitly asked — this app will be pentested
   and then patched as part of the exercise, so the initial build should
   reflect realistic common developer oversights, not artificial
   vulnerabilities bolted on.
9. Keep code organized by feature (routes/controllers/models) so it's easy to
   later locate and patch specific vulnerable endpoints.
10. Include a mock payment step (no real payment gateway integration) and
    in-app only confirmations — do not integrate real email sending.
11. Admin should NOT be pre-seeded with default credentials — role defaults
    to `user` on signup; provide a note in the README on how to manually
    promote an account to `admin` in the database for testing.
12. Provide a README with setup/run instructions and normal (non-privileged)
    test credentials for the demo.

Output: working source code, organized in a standard project structure,
runnable locally with clear setup instructions.
```

---

## 8. Notes for Organizers

- Teams should be reminded: exploitation stays within their own team's build unless a peer-review round is explicitly added.
- The **price manipulation, promo code abuse, race condition, and cross-service inconsistency** vulns are business-logic flaws unique to a bundled booking system — worth extra credit since they go beyond standard OWASP Top 10 and are harder to spot than textbook SQLi/XSS.
- IDOR on `/api/bookings/:id` and `/api/booking-items` are the most reliable "found it / patched it" tests for judges to verify quickly (5-minute check per team).
- Since admin is created via signup rather than seeded, judges verifying access-control fixes should test with two manually created accounts (one promoted to admin) rather than looking for default credentials.
- Because a single booking can bundle multiple services, remind teams to test ownership checks at the **booking_item level**, not just the booking level — a common oversight is checking `booking.user_id` but not verifying which booking a given item actually belongs to.
- File upload adds two extra vuln categories (unrestricted upload, path traversal) beyond the core OWASP set — treat these as bonus-credit findings.
