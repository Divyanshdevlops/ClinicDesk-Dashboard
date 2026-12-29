# Cooner Clinic — Staff Dashboard

Reception + doctor dashboard for **Cooner Skin, Laser & Hair Transplant Clinic, Ambala City** (Dr. Shitiz Cooner). No customer website — patients book through a simple booking link (for the WhatsApp away message) or at reception, and all updates go on WhatsApp.

Plain HTML/CSS/JS, no build step. Free to run on Firebase Spark plan.

## Features

- **Reception dashboard** — today/tomorrow token list, add booking & walk-in token, slot picker on real clinic hours (Mon/Wed/Fri 4–7 PM, Tue/Thu/Sat 8 AM–7 PM, Sunday closed), booked slots blocked, Arrived / No-show / Completed / Cancelled, patient search by name/mobile/Patient ID, fees paid/due.
- **Doctor dashboard** — waiting-first queue, patient history, visit notes + follow-up dates, follow-ups due, today/7-day reports (patients, new vs repeat, earnings, no-shows, service-wise counts).
- **Patient records** — unique Patient ID (`CL-001`…), reused automatically for the same mobile number.
- **WhatsApp updates** — one-tap confirmation, reminder and follow-up messages. All buttons reuse **one** WhatsApp tab (`target="clinic-whatsapp"`) with a double-click guard.
- **Booking link** — open the site with `#book` at the end: patient picks service/date/slot, gets token + Patient ID, confirms on WhatsApp. Put this link in the WhatsApp Business away message.
- **Staff PIN** — demo PIN `1234` (change in Settings). In Firebase mode: admin email/password login first, then the staff PIN gate.
- Mobile keyboard awareness, responsive design.

## Run locally (demo mode)

```bash
cd site
python3 -m http.server 8000
# open http://localhost:8000  (PIN 1234)
# booking link: http://localhost:8000/#book
```

Demo mode stores data in the browser's localStorage. Use **Settings → Load Demo Patients** to preview with sample data.

## Go live with Firebase (free)

1. Create a project at https://console.firebase.google.com (e.g. `cooner-clinic`).
2. Register a **Web app** and paste its config into `js/firebase-config.js`.
3. **Firestore Database** → create (production mode, `asia-south1`).
4. **Authentication** → enable **Email/Password**, add user `pvtdivyansh9@gmail.com` with a strong password (staff login; change to the clinic's email at handover — also update `firestore.rules` and `ADMIN_EMAIL`).
5. **Firestore → Rules** → paste `firestore.rules`, Publish.
6. Deploy: `firebase deploy --only hosting` from this folder, or push to GitHub with the auto-deploy workflow (see below).
7. First staff login: enter email/password and set the 4-digit staff PIN when asked.

Data collections: `patients`, `appointments`, `slots`, `counters`, `settings`.

Public booking privacy: the booking link never lists patients or appointments. Availability comes from the `slots` collection (date/time/appointment-id only, no patient data), Patient IDs come from `counters/patient` (public may only increment it by 1), and a returning patient is matched by a deterministic patient doc id `p_<10-digit mobile>` (single-doc get only; listing patients stays staff-only — note this means knowing a mobile number reveals that patient's name + Patient ID, nothing else). Booking writes slot + patient (if new) + appointment in one Firestore transaction, so two people cannot take the same slot. Cancelling an appointment deletes its slot; staff bookings create slots too. After publishing updated rules, staff should log in once: the dashboard then syncs the Patient ID counter and backfills slot markers for older bookings.

## Auto-deploy (GitHub Actions)

`../firebase-hosting.yml` (outside this folder) is the workflow file. To enable:

1. Firebase console → Project settings → Service accounts → **Generate new private key**.
2. GitHub repo → Settings → Secrets and variables → Actions → new secret `FIREBASE_SERVICE_ACCOUNT_COONERCLINIC` with the JSON contents. Never share this key anywhere else.
3. Edit the workflow's `projectId`, then add it to the repo as `.github/workflows/firebase-hosting.yml`.
4. Every push to `main` now deploys to Firebase Hosting automatically.

## Notes

- WhatsApp messages are one-tap `wa.me` links (free). Fully automatic sending needs the paid WhatsApp Business API.
- Slot conflicts are enforced by the `slots` collection inside the booking transaction (create-only, one doc per date+time), not just checked in the browser.
- The staff PIN is a convenience gate for the reception/doctor screens; real security is the Firebase admin login + Firestore rules.
