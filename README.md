# ✈ Voyage — Multi-Service Travel Booking Platform

A **Goibibo-style multi-service travel agency booking website** supporting 5 core service types (**Bus, Car, Cab, Hotel, Van**) from a unified agency inventory with multi-item trip bundling ("Trip Cart"), promo engine, mock payment, review system, and an admin operations center.

Built for the **Cybersecurity Hackathon — "Build It, Break It, Fix It"** exercise.

---

## 🌟 Key Features

1. **5 Service Categories in 1 Inventory**:
   - 🏨 **Hotels & Resorts** (Per night)
   - 🚕 **Airport & Local Cabs** (Per trip)
   - 🚌 **AC Multi-Axle Sleeper Buses** (Per seat)
   - 🚗 **Self-Drive SUVs & Sedans** (Per day)
   - 🚐 **Sightseeing & Group Vans** (Per tour)
2. **Multi-Service "Trip Cart" Bundling**:
   - Select multiple distinct services in a single booking (e.g. *Goa Beachfront Hotel* + *Goa Airport Sedan Cab* + *Goa Nightlife Tour Van*).
   - Configure per-item timings (e.g., Check-in 2:00 PM, Cab pickup 10:30 AM).
3. **Promo Code Engine**:
   - Real-time coupon discount validation (`VOYAGE20` for 20% off, `WANDER50` for 50% off).
4. **My Bookings & Invoicing**:
   - Multi-item itinerary breakdown, modify travel dates, cancel trips, and print official invoices.
5. **Community Reviews & Ratings**:
   - Dynamic star ratings and traveler feedback per service listing.
6. **Admin Operations Center**:
   - Live revenue metrics, service inventory CRUD, real-time pricing and stock adjustments, image upload handling, and complete customer bookings matrix.

---

## 🚀 Quick Start Instructions

### Prerequisites
- Node.js (v18+ or v20+)
- npm

### 1. Installation
```bash
# Clone or navigate to the directory
cd travel

# Install dependencies (Express, CORS, JWT, Bcrypt, Multer, SQL.js)
npm install
```

### 2. Start the Server
```bash
npm start
```
The server will automatically initialize `travel.db` and seed demo listings and promo codes on startup.

- **Web Application Portal**: [http://localhost:3000](http://localhost:3000)
- **Admin Operations Center**: [http://localhost:3000/admin.html](http://localhost:3000/admin.html)

---

## 🔑 Default Test Credentials

| Role | Email | Password | Access Level |
|---|---|---|---|
| **Traveler (User)** | `traveler@example.com` | `password123` | Bookings, Cart, Reviews, Profile |
| **New Accounts** | (Any signup on `/login.html`) | User-defined | Defaults to `user` role |

---

## 🛡️ Admin Promotion Flow

In accordance with the hackathon specification, accounts default to `role = 'user'` on signup without pre-seeded default admin credentials.

To promote any registered account to **Admin**:
```bash
node scripts/promote-admin.js <user_email>
```
*Example:*
```bash
node scripts/promote-admin.js traveler@example.com
```

---

## 📚 REST API Reference

### Authentication
- `POST /api/signup` — Create user account (`name`, `email`, `password`)
- `POST /api/login` — Authenticate and receive JWT token
- `GET /api/me` — Fetch authenticated user profile
- `PUT /api/profile` — Update user profile

### Services & Reviews
- `GET /api/services` — Filter listings by `place`, `type`, `min_price`, `max_price`, `search`
- `GET /api/services/:id` — View specific listing and reviews
- `GET /api/services/:id/reviews` — Get all reviews for a listing
- `POST /api/services/:id/reviews` — Submit review (`rating`, `comment`) *(Auth)*

### Bookings & Promo
- `POST /api/promo/apply` — Validate promo code (`code`, `subtotal`)
- `POST /api/bookings` — Create bundled booking with multiple `items` *(Auth)*
- `GET /api/bookings/my` — Get authenticated user's bookings *(Auth)*
- `GET /api/bookings/:id` — Get single booking details *(Auth)*
- `PUT /api/bookings/:id` — Modify travel dates/details *(Auth)*
- `DELETE /api/bookings/:id` — Cancel booking and restore units *(Auth)*

### Uploads & Admin
- `POST /api/upload/profile-image` — Upload user avatar image *(Auth)*
- `POST /api/upload/service-image` — Upload listing image *(Admin)*
- `GET /api/admin/stats` — Summary metrics *(Admin)*
- `GET /api/admin/services` — View all inventory *(Admin)*
- `POST /api/admin/services` — Create new service listing *(Admin)*
- `PUT /api/admin/services/:id` — Edit pricing, availability, and details *(Admin)*
- `DELETE /api/admin/services/:id` — Remove service listing *(Admin)*
- `GET /api/admin/bookings` — View all customer bookings *(Admin)*

---

## 🎯 Pentesting & Vulnerability Testing

Refer to **[`PENTEST_GUIDE.md`](./PENTEST_GUIDE.md)** for details on testing and patching the 17 hackathon vulnerability vectors.
