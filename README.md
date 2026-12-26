# TripNest – Travel & Tour Booking (local frontend build)

React + Vite app. **Everything runs locally in the browser** for now: the data is stored in `localStorage`
through a small service layer (`src/services/`). The Node/Express/MongoDB backend will be added later and will
replace that layer.

## Run

```bash
npm install
npm run dev      # development  -> http://localhost:5173
npm run build    # production build
npm run lint
```

For production builds, configure `VITE_API_BASE_URL` as described in
[deployment configuration](./docs/deployment.md).

## Demo accounts (local development only)

| Role  | Email                | Password     | Where to log in |
|-------|----------------------|--------------|-----------------|
| Admin | admin@tripnest.local | Admin@12345  | `/admin/login`  |
| User  | demo@tripnest.local  | Demo@12345   | `/login`        |

The demo user already has 3 bookings (Completed / Confirmed / Pending) so you can test cancel, review and status flows.
New accounts created from `/signup` are always normal users.

## What is included

- **Public site:** Home (hero, search panel, destinations, featured tours, why us, reviews, newsletter, CTA), Tours (search, filters, sort, pagination, URL query state), Tour details (gallery, itinerary, included/excluded, reviews, related tours, booking panel), Destinations + details, About, Contact, Login, Signup, Forgot password, 404.
- **User dashboard (`/dashboard`):** overview, my bookings (filter, details, cancel), saved tours, notifications, profile, settings (password, newsletter).
- **Booking flow:** choose date + travelers, live total, seat availability checked per date, unique booking reference, confirmation page, status rules (Pending → Confirmed/Cancelled, Confirmed → Completed/Cancelled), reviews after completed trips.
- **Admin panel (`/admin`):** dashboard, CRUD for tours and destinations, bookings (allowed status changes only), users (suspend/activate), reviews (hide/approve/delete), contact messages, newsletter subscribers (CSV export), site settings.

## Honest notes (read before the viva / demo)

- **No real backend yet.** Passwords are hashed with salted SHA-256 in the browser, and "permission checks" run in `src/services/db.js`.
  This is a *simulation* for development. Real security (bcrypt, JWT, server-side authorization) comes with the backend.
- **Forgot password** shows the reset code on screen (development mode). No email is sent.
- **Newsletter / contact** data is saved locally. No emails are sent until an email provider is connected.
- **Payment:** "Pay later (pending)" demo checkout only. No card data is collected.
- **Sample content:** destinations, tours, itineraries and the 10 starter reviews (marked "Sample review") are placeholder content. Contact details are placeholders (editable in Admin → Settings).
- Admin → Settings → **Reset all data** restores the demo data. Sample tours automatically get fresh departure dates when theirs run out.

## Folder structure

```
src/
  components/   common/ (Icon, cards, modal, table…), layout/ (Navbar, Footer, newsletter)
  context/      AuthContext, ToastContext
  data/         seed.js (sample data + demo accounts)
  hooks/        useStore, useCatalog, useFavorites, usePaged
  layouts/      MainLayout, DashboardLayout, AdminLayout
  pages/        public/, auth/, user/, admin/
  services/     store.js (localStorage), db.js (the "local API")
  utils/        format.js, availability.js
```

## Moving to the real backend later

Every function exported from `src/services/db.js` maps to one API endpoint
(`login`, `signup`, `createBooking`, `setBookingStatus`, `saveTour`, …). When the Express API is ready,
replace those functions with `fetch()` calls and replace `useCollection()` reads with API queries.
The validation rules and booking/status rules already written in `db.js` are the rules the server must enforce.
