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

   Collections used: patients, appointments, settings.
   Public visitors can only CREATE a booking/patient record
   from the booking link; reading/updating needs staff login.
   ============================================================ */

const FIREBASE_CONFIG = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_PROJECT.firebaseapp.com",
  projectId: "PASTE_PROJECT",
  storageBucket: "PASTE_PROJECT.firebasestorage.app",
  messagingSenderId: "PASTE_SENDER_ID",
  appId: "PASTE_APP_ID"
};

const ADMIN_EMAIL = "pvtdivyansh9@gmail.com";
