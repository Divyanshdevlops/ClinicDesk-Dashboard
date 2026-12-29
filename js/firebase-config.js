/* ============================================================
   Cooner Clinic Staff Dashboard — Firebase configuration
   ------------------------------------------------------------
   The site runs in DEMO MODE (localStorage) until a real
   Firebase config is pasted below. No other code changes.

   HOW TO CONNECT FIREBASE (free Spark plan, ~5 minutes):
   1. https://console.firebase.google.com → create a project
      (e.g. "cooner-clinic").
   2. Click the Web icon (</>) to register a web app and copy
      the firebaseConfig values into FIREBASE_CONFIG below.
   3. Build → Firestore Database → Create database
      (production mode, asia-south1 Mumbai).
   4. Build → Authentication → enable Email/Password.
   5. Authentication → Users → Add user:
      pvtdivyansh9@gmail.com with a strong password.
      This is the staff login. After login, the staff PIN
      (set on first use, stored in settings) gates the
      dashboards for reception/doctor use.
   6. Firestore → Rules → paste the contents of
      firestore.rules from this repo and Publish.
   7. Deploy hosting: firebase deploy --only hosting
      (or push to GitHub with the auto-deploy workflow).

   Collections used: patients, appointments, slots, counters,
   settings. The public booking link reads only slots/counters
   (no patient data) and creates slot+patient+appointment in one
   transaction; listing patients/appointments needs staff login.
   After publishing firestore.rules, log in once as staff so the
   Patient ID counter syncs and old bookings get slot markers.
   ============================================================ */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDQeUJLvQg-mN9Czml3dAIF6L37ngp2MmU",
  authDomain: "clinicdesk-in.firebaseapp.com",
  projectId: "clinicdesk-in",
  storageBucket: "clinicdesk-in.firebasestorage.app",
  messagingSenderId: "391407959638",
  appId: "1:391407959638:web:a9246d033854fb673bc5f7",
  measurementId: "G-H6Y795WRP6"
};

const ADMIN_EMAIL = "pvtdivyansh9@gmail.com";
