/* Cooner Clinic — Staff Dashboard (Reception + Doctor) + booking link */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CLINIC = {
    name: "Cooner Skin, Laser & Hair Transplant Clinic",
    phoneDisplay: "+91 73577 70707",
    phoneIntl: "917357770707",
    address: "Court Chowk, Near Jeet Dhaba, near Court Bridge, Manav Chowk, Ambala, Haryana 134003",
    doctor: "Dr. Shitiz Cooner"
  };
  const SERVICES = ["Skin consultation", "Acne & scar treatment", "Chemical peel", "Laser hair reduction",
    "Hair transplant (FUE)", "PRP for hair", "Hair fall treatment", "Pigmentation treatment",
    "Anti-ageing consultation", "Tattoo removal", "Wart/mole removal"];
  const STATUSES = ["Booked", "Arrived", "Completed", "No-show", "Cancelled"];

  /* ---------- Dates & slots ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const dstr = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const todayStr = () => dstr(new Date());
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return dstr(d); };
  const fmtDate = (s) => new Date(s + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  // Clinic hours by weekday (0=Sun): [openHour, closeHour] or null
  const HOURS = { 0: null, 1: [16, 19], 2: [8, 19], 3: [16, 19], 4: [8, 19], 5: [16, 19], 6: [8, 19] };
  function slotsFor(dateStr) {
    const day = new Date(dateStr + "T00:00:00").getDay();
    const h = HOURS[day];
    if (!h) return [];
    const out = [];
    for (let mins = h[0] * 60; mins + 30 <= h[1] * 60; mins += 30) {
      out.push(pad(Math.floor(mins / 60)) + ":" + pad(mins % 60));
    }
    return out;
  }
  const fmtTime = (t) => {
    if (!t) return "";
    let [h, m] = t.split(":").map(Number);
    const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12;
    return h + ":" + pad(m) + " " + ap;
  };
  const isPastSlot = (dateStr, time) => dateStr === todayStr() && time <= pad(new Date().getHours()) + ":" + pad(new Date().getMinutes());

  /* ---------- Toast / modal ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
  }
  function modal(html) {
    $("#modalRoot").innerHTML = '<div class="modal-bg"><div class="modal">' + html + "</div></div>";
    $(".modal-bg").addEventListener("click", (e) => { if (e.target.classList.contains("modal-bg")) closeModal(); });
  }
  const closeModal = () => { $("#modalRoot").innerHTML = ""; };

  /* ---------- Skeleton placeholders ---------- */
  const skeletonSlots = () => '<div class="skel-slots" aria-hidden="true">' +
    Array.from({ length: 8 }, () => '<div class="skeleton"></div>').join("") + "</div>" +
    '<p class="small muted">Loading available times…</p>';
  const skeletonList = (rows) => '<div aria-hidden="true">' +
    Array.from({ length: rows || 4 }, () =>
      '<div class="skel-row"><div class="skeleton"></div><div class="skel-lines">' +
      '<div class="skeleton skel-line"></div><div class="skeleton skel-line short"></div></div></div>').join("") + "</div>";
  const skeletonDashboard = () =>
    '<div class="skeleton skel-title" aria-hidden="true"></div>' +
    '<div class="skel-cards" aria-hidden="true">' +
    Array.from({ length: 3 }, () => '<div class="skeleton"></div>').join("") + "</div>" +
    '<section class="card">' + skeletonList(5) + "</section>" +
    '<p class="small muted">Loading dashboard…</p>';

  /* ---------- WhatsApp: ONE shared tab + double-click guard ---------- */
  let lastWaClick = 0;
  function waLink(phone, text) {
    const num = String(phone || "").replace(/\D/g, "").replace(/^0/, "");
    const full = num.length === 10 ? "91" + num : num;
    return "https://wa.me/" + full + "?text=" + encodeURIComponent(text);
  }
  function waBtn(phone, text, label, cls) {
    return '<a class="btn wa sm ' + (cls || "") + '" target="clinic-whatsapp" rel="noopener" data-wa="1" href="' + esc(waLink(phone, text)) + '">' + esc(label) + "</a>";
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-wa]");
    if (!a) return;
    const now = Date.now();
    if (now - lastWaClick < 1000) { e.preventDefault(); return; }
    lastWaClick = now;
  });

  /* ---------- Data layer: demo (localStorage) or Firebase ---------- */
  const FIREBASE_MODE = typeof FIREBASE_CONFIG !== "undefined" && FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.startsWith("PASTE");
  let fbDb = null, fbAuth = null;
  if (FIREBASE_MODE && window.firebase) {
    firebase.initializeApp(FIREBASE_CONFIG);
    fbDb = firebase.firestore(); fbAuth = firebase.auth();
  }
  const ls = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("Network timeout — please retry.")), ms || 10000))]);

  const DB = {
    async list(coll) {
      if (FIREBASE_MODE) {
        const snap = await withTimeout(fbDb.collection(coll).get());
        return snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
      }
      return ls.get("cc_" + coll, []);
    },
    async add(coll, rec) {
      rec.id = rec.id || uid(); rec.createdAt = rec.createdAt || new Date().toISOString();
      if (FIREBASE_MODE) await withTimeout(fbDb.collection(coll).doc(rec.id).set(rec));
      else { const a = ls.get("cc_" + coll, []); a.push(rec); ls.set("cc_" + coll, a); }
      return rec;
    },
    async update(coll, id, patch) {
      if (FIREBASE_MODE) await withTimeout(fbDb.collection(coll).doc(id).update(patch));
      else {
        const a = ls.get("cc_" + coll, []);
        const i = a.findIndex((x) => x.id === id);
        if (i >= 0) { a[i] = Object.assign({}, a[i], patch); ls.set("cc_" + coll, a); }
      }
    },
    async remove(coll, id) {
      if (FIREBASE_MODE) await withTimeout(fbDb.collection(coll).doc(id).delete());
      else ls.set("cc_" + coll, ls.get("cc_" + coll, []).filter((x) => x.id !== id));
    },
    async settings() {
      const def = { demoPin: "1234", staffPin: "", consultationFee: "" };
      if (FIREBASE_MODE) {
        try {
          const d = await withTimeout(fbDb.collection("settings").doc("site").get());
          return Object.assign(def, d.exists ? d.data() : {});
        } catch (e) { return def; }
      }
      return Object.assign(def, ls.get("cc_settings", {}));
    },
    async saveSettings(patch) {
      const cur = await DB.settings(); const next = Object.assign({}, cur, patch);
      if (FIREBASE_MODE) await withTimeout(fbDb.collection("settings").doc("site").set(next));
      else ls.set("cc_settings", next);
      settings = next; return next;
    }
  };

  /* ---------- State ---------- */
  let settings = { demoPin: "1234", staffPin: "", consultationFee: "" };
  let patients = [], appointments = [];
  let authed = sessionStorage.getItem("cc_staff") === "1";
  let role = sessionStorage.getItem("cc_role") || "reception";
  let listDate = todayStr();
  let dataLoading = false;

  async function refresh() {
    dataLoading = true;
    try {
      patients = await DB.list("patients");
      appointments = await DB.list("appointments");
      appointments.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    } finally { dataLoading = false; }
  }
  const patientById = (id) => patients.find((p) => p.id === id);
  const patientByPhone = (phone) => patients.find((p) => String(p.phone).replace(/\D/g, "").slice(-10) === String(phone).replace(/\D/g, "").slice(-10));
  function nextPatientCode() {
    let max = 0;
    patients.forEach((p) => { const m = /CL-(\d+)/.exec(p.code || ""); if (m) max = Math.max(max, +m[1]); });
    return "CL-" + String(max + 1).padStart(3, "0");
  }
  const bookedTimes = (date) => appointments.filter((a) => a.date === date && a.status !== "Cancelled").map((a) => a.time);
  const phone10 = (phone) => String(phone || "").replace(/\D/g, "").slice(-10);
  // Deterministic patient doc id: lets the public booking link reuse the
  // same Patient ID for a returning mobile without listing patients.
  const patientDocId = (phone) => "p_" + phone10(phone);
  const slotDocId = (date, time) => date + "_" + time;
  const tokenFor = (date, time) => slotsFor(date).indexOf(time) + 1;
  const codeFor = (n) => "CL-" + String(n).padStart(3, "0");
  const maxPatientCodeNum = () => patients.reduce((m, p) => {
    const x = /CL-(\d+)/.exec(p.code || ""); return x ? Math.max(m, +x[1]) : m;
  }, 0);

  // Public availability: read ONLY the slots collection (date/time +
  // appointment id, no patient data). Never lists patients/appointments.
  async function publicBookedTimes(date) {
    if (FIREBASE_MODE) {
      const snap = await withTimeout(fbDb.collection("slots").where("date", "==", date).get());
      return snap.docs.map((d) => d.data().time);
    }
    await refresh();
    return bookedTimes(date);
  }

  // Staff-only housekeeping after login: keep counters/patient ahead of
  // existing Patient IDs and backfill slot docs for bookings made before
  // the slots collection existed, so the public link blocks them too.
  let syncPromise = null;
  function syncPublicBookingData() {
    if (!FIREBASE_MODE || !fbAuth.currentUser) return Promise.resolve();
    if (syncPromise) return syncPromise;
    syncPromise = (async () => {
      const counterRef = fbDb.collection("counters").doc("patient");
      const counter = await withTimeout(counterRef.get());
      const desired = maxPatientCodeNum() + 1;
      if (!counter.exists) await withTimeout(counterRef.set({ next: desired }));
      else if ((counter.data().next || 0) < desired) await withTimeout(counterRef.set({ next: desired }));
      for (const a of appointments) {
        if (a.date < todayStr() || a.status === "Cancelled") continue;
        const ref = fbDb.collection("slots").doc(slotDocId(a.date, a.time));
        const slot = await withTimeout(ref.get());
        if (!slot.exists) await withTimeout(ref.set({ date: a.date, time: a.time, appointmentId: a.id }));
      }
    })().catch(() => {}).finally(() => { syncPromise = null; });
    return syncPromise;
  }

  function bookingRecords({ name, phone, service, date, time, source }, patient, apptId) {
    return {
      id: apptId, patientId: patient.id, patientCode: patient.code,
      name: name.trim(), phone: phone10(phone), service, date, time,
      token: tokenFor(date, time), status: "Booked", source: source || "reception",
      fee: settings.consultationFee ? Number(settings.consultationFee) : "",
      paid: 0, note: "", followUp: ""
    };
  }

  // Public booking-link flow (unauthenticated). One transaction reads the
  // slot, the caller's own patient doc and the counter, then creates the
  // slot + patient (if new) + appointment. No list/read of other patients.
  async function publicCreateBooking(input) {
    const { name, phone, date, time } = input;
    const apptId = uid();
    const patientRef = fbDb.collection("patients").doc(patientDocId(phone));
    const slotRef = fbDb.collection("slots").doc(slotDocId(date, time));
    const counterRef = fbDb.collection("counters").doc("patient");
    const apptRef = fbDb.collection("appointments").doc(apptId);
    let result;
    await withTimeout(fbDb.runTransaction(async (tx) => {
      const slot = await tx.get(slotRef);
      if (slot.exists) throw new Error("That slot was just booked. Please choose another time.");
      const patientSnap = await tx.get(patientRef);
      const counterSnap = await tx.get(counterRef);
      let patient, isNew = false;
      if (patientSnap.exists) {
        patient = Object.assign({ id: patientSnap.id }, patientSnap.data());
      } else {
        const codeNum = counterSnap.exists ? counterSnap.data().next : 1;
        patient = { id: patientDocId(phone), code: codeFor(codeNum), name: name.trim(), phone: phone10(phone) };
        if (counterSnap.exists) tx.update(counterRef, { next: codeNum + 1 });
        else tx.set(counterRef, { next: 2 });
        tx.set(patientRef, Object.assign({}, patient, { createdAt: new Date().toISOString() }));
        isNew = true;
      }
      const appt = bookingRecords(input, patient, apptId);
      tx.set(apptRef, Object.assign({}, appt, { createdAt: new Date().toISOString() }));
      tx.set(slotRef, { date, time, appointmentId: apptId });
      result = { patient, appt, isNew };
    }));
    return result;
  }

  // Staff booking in Firebase mode: same slot/patient/counter writes in
  // one transaction, reusing a legacy patient record if one exists.
  async function staffCreateBooking(input) {
    const { name, phone, date, time } = input;
    const apptId = uid();
    const legacy = patientByPhone(phone);
    const patientRef = fbDb.collection("patients").doc(legacy ? legacy.id : patientDocId(phone));
    const slotRef = fbDb.collection("slots").doc(slotDocId(date, time));
    const counterRef = fbDb.collection("counters").doc("patient");
    const apptRef = fbDb.collection("appointments").doc(apptId);
    let result;
    await withTimeout(fbDb.runTransaction(async (tx) => {
      const slot = await tx.get(slotRef);
      if (slot.exists) throw new Error("That slot was just booked. Please choose another time.");
      const patientSnap = await tx.get(patientRef);
      const counterSnap = await tx.get(counterRef);
      let patient, isNew = false;
      if (patientSnap.exists) {
        patient = Object.assign({ id: patientSnap.id }, patientSnap.data());
      } else if (legacy) {
        patient = legacy;
      } else {
        const counterNext = counterSnap.exists ? counterSnap.data().next : 1;
        const codeNum = Math.max(counterNext, maxPatientCodeNum() + 1);
        patient = { id: patientDocId(phone), code: codeFor(codeNum), name: name.trim(), phone: phone10(phone) };
        tx.set(counterRef, { next: codeNum + 1 });
        tx.set(patientRef, Object.assign({}, patient, { createdAt: new Date().toISOString() }));
        isNew = true;
      }
      const appt = bookingRecords(input, patient, apptId);
      tx.set(apptRef, Object.assign({}, appt, { createdAt: new Date().toISOString() }));
      tx.set(slotRef, { date, time, appointmentId: apptId });
      result = { patient, appt, isNew };
    }));
    if (result.isNew) patients.push(result.patient);
    appointments.push(result.appt);
    return result;
  }

  async function createBooking(input) {
    const { name, phone, date, time, source } = input;
    if (!slotsFor(date).includes(time)) throw new Error("Clinic is closed at that time. Please pick a slot within clinic hours.");
    if (isPastSlot(date, time)) throw new Error("That time has already passed. Please choose a later slot.");
    if (FIREBASE_MODE) {
      if (source === "booking-link" && !fbAuth.currentUser) return publicCreateBooking(input);
      return staffCreateBooking(input);
    }
    // Demo mode (localStorage)
    await refresh();
    if (bookedTimes(date).includes(time)) throw new Error("That slot was just booked. Please choose another time.");
    let patient = patientByPhone(phone);
    let isNew = false;
    if (!patient) {
      patient = await DB.add("patients", { id: patientDocId(phone), code: nextPatientCode(), name: name.trim(), phone: phone10(phone) });
      patients.push(patient); isNew = true;
    }
    const appt = await DB.add("appointments", bookingRecords(input, patient, uid()));
    await DB.add("slots", { id: slotDocId(date, time), date, time, appointmentId: appt.id });
    appointments.push(appt);
    return { patient, appt, isNew };
  }

  /* ---------- WhatsApp message templates ---------- */
  const waConfirm = (a) => "Namaste " + a.name + ", your appointment at " + CLINIC.name + " is booked.\nDate: " + fmtDate(a.date) + "\nTime: " + fmtTime(a.time) + "\nToken: " + a.token + " · Patient ID: " + a.patientCode + "\nService: " + a.service + "\nAddress: " + CLINIC.address + "\nPlease arrive 10 minutes early. For changes call " + CLINIC.phoneDisplay + ".";
  const waReminder = (a) => "Reminder: " + a.name + ", your appointment at " + CLINIC.name + " is on " + fmtDate(a.date) + " at " + fmtTime(a.time) + " (Token " + a.token + "). Please arrive 10 minutes early. Call " + CLINIC.phoneDisplay + " if you need to reschedule.";
  const waFollowUp = (a) => "Namaste " + a.name + ", this is " + CLINIC.name + ". Dr. Cooner advised a follow-up visit" + (a.followUp ? " around " + fmtDate(a.followUp) : "") + ". Please reply here or call " + CLINIC.phoneDisplay + " to book your time.";

  /* ---------- Slot picker (shared) ---------- */
  function slotPickerHtml(date, selected, bookedOverride) {
    const slots = slotsFor(date);
    if (!slots.length) return '<p class="empty">Clinic is closed on this day (Sunday). Please choose another date.</p>';
    const booked = bookedOverride || bookedTimes(date);
    return '<div class="slots">' + slots.map((t) => {
      const dis = booked.includes(t) || isPastSlot(date, t);
      return '<button type="button" class="slot' + (dis ? " booked" : "") + (selected === t ? " sel" : "") + '" data-slot="' + t + '"' + (dis ? " disabled" : "") + ">" + fmtTime(t) + "</button>";
    }).join("") + "</div>";
  }
  function bindSlots(root, getDate, onPick) {
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-slot]");
      if (!b || b.disabled) return;
      $$("[data-slot]", root).forEach((x) => x.classList.remove("sel"));
      b.classList.add("sel"); onPick(b.dataset.slot);
    });
  }
  const serviceOptions = (sel) => SERVICES.map((s) => '<option' + (s === sel ? " selected" : "") + ">" + esc(s) + "</option>").join("");
  const dateOptions = (sel, days) => {
    let out = "";
    for (let i = 0; i < (days || 7); i++) {
      const d = addDays(todayStr(), i);
      const closed = !slotsFor(d).length;
      out += '<option value="' + d + '"' + (d === sel ? " selected" : "") + (closed ? " disabled" : "") + ">" + fmtDate(d) + (closed ? " — Closed" : "") + "</option>";
    }
    return out;
  };

  /* ---------- Public booking link (#book) ---------- */
  function viewBook() {
    $("#topNav").hidden = true;
    let selDate = todayStr(); if (!slotsFor(selDate).length) selDate = addDays(selDate, 1);
    let selTime = "";
    $("#app").innerHTML =
      '<section class="hero"><span class="pill">Book Appointment</span><h1>' + esc(CLINIC.name) + "</h1>" +
      "<p>" + esc(CLINIC.doctor) + ", Dermatologist · 15+ years experience<br>" + esc(CLINIC.address) + "<br>Mon/Wed/Fri 4–7 PM · Tue/Thu/Sat 8 AM–7 PM · Sunday closed</p></section>" +
      '<section class="card" style="margin-top:18px"><h2>Choose your appointment</h2>' +
      '<form id="bookForm"><label>Service</label><select name="service">' + serviceOptions() + "</select>" +
      '<label>Date</label><select name="date" id="bookDate">' + dateOptions(selDate, 7) + "</select>" +
      '<label>Available time</label><div id="bookSlots">' + skeletonSlots() + '</div>' +
      '<label>Your name</label><input name="name" required autocomplete="name" placeholder="Full name">' +
      '<label>Mobile number</label><input name="phone" required inputmode="tel" autocomplete="tel" placeholder="10-digit mobile number">' +
      '<p class="small muted">Your Patient ID is created from your mobile number — the same number always keeps the same ID and history.</p>' +
      '<p class="small muted">By booking, you agree to our <a href="terms.html">Terms</a> and consent to the clinic using your name and mobile number to confirm your appointment and send WhatsApp updates, as per our <a href="privacy.html">Privacy Policy</a>.</p>' +
      '<button class="btn gold" style="width:100%;justify-content:center" type="submit">Book Appointment</button></form>' +
      '<p class="small muted" style="margin-top:14px">Emergency? Please go to the nearest hospital or call 112.</p></section>';
    const form = $("#bookForm");
    bindSlots(form, () => selDate, (t) => { selTime = t; });
    async function renderBookSlots() {
      const box = $("#bookSlots"); if (!box) return;
      box.innerHTML = skeletonSlots();
      try {
        const booked = await publicBookedTimes(selDate);
        if ($("#bookSlots") === box) box.innerHTML = slotPickerHtml(selDate, selTime, booked);
      } catch (err) {
        box.innerHTML = '<p class="empty">Could not load available times. Please check your connection and reopen this page.</p>';
      }
    }
    renderBookSlots();
    $("#bookDate").addEventListener("change", (e) => {
      selDate = e.target.value; selTime = "";
      renderBookSlots();
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const name = String(fd.get("name") || "").trim();
      const phone = String(fd.get("phone") || "").replace(/\D/g, "").slice(-10);
      if (name.length < 2) return toast("Please enter your name.");
      if (phone.length !== 10) return toast("Please enter a valid 10-digit mobile number.");
      if (!selTime) return toast("Please choose a time slot.");
      const btn = form.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Booking…";
      try {
        // Public flow must not list patients/appointments (privacy rules
        // block it); availability + booking use slots/counters only.
        const { patient, appt } = await createBooking({ name, phone, service: fd.get("service"), date: selDate, time: selTime, source: "booking-link" });
        $("#app").innerHTML = '<section class="card" style="max-width:560px;margin:30px auto"><div class="big-tick">✅</div>' +
          "<h2 style='text-align:center'>Appointment Booked!</h2>" +
          '<dl class="kv"><dt>Name</dt><dd>' + esc(appt.name) + "</dd><dt>Patient ID</dt><dd>" + esc(patient.code) + "</dd>" +
          "<dt>Token</dt><dd>" + appt.token + "</dd><dt>Date</dt><dd>" + fmtDate(appt.date) + "</dd><dt>Time</dt><dd>" + fmtTime(appt.time) + "</dd>" +
          "<dt>Service</dt><dd>" + esc(appt.service) + "</dd></dl>" +
          '<div class="row" style="justify-content:center">' + waBtn(CLINIC.phoneIntl, waConfirm(appt), "Confirm on WhatsApp") +
          '<a class="btn secondary" href="#book" onclick="location.reload()">Book Another</a></div>' +
          '<p class="small muted" style="text-align:center;margin-top:12px">Please arrive 10 minutes early. Reception will confirm your Patient ID on WhatsApp.</p></section>';
      } catch (err) {
        toast(err.message); btn.disabled = false; btn.textContent = "Book Appointment";
        selTime = ""; renderBookSlots();
      }
    });
  }

  /* ---------- Staff entry (PIN / Firebase login) ---------- */
  function viewEntry() {
    $("#topNav").hidden = true;
    const pinSet = FIREBASE_MODE ? !!settings.staffPin : true;
    $("#app").innerHTML =
      '<section class="hero"><span class="pill">Staff Only</span><h1>Clinic Staff Dashboard</h1>' +
      "<p>Reception and doctor dashboards for " + esc(CLINIC.name) + ", Ambala. Patients book through the booking link or at reception; updates go on WhatsApp.</p>" +
      '<p><a class="btn gold" href="#book">Open Patient Booking Link</a></p></section>' +
      '<section class="card entry"><h2>' + (FIREBASE_MODE ? "Staff Login" : "Enter Staff PIN") + "</h2>" +
      (FIREBASE_MODE
        ? '<form id="loginForm"><label>Email</label><input name="email" type="email" value="' + esc(ADMIN_EMAIL) + '" required>' +
          '<label>Password</label><input name="password" type="password" required>' +
          '<label>' + (pinSet ? "Staff PIN" : "Set a staff PIN (4 digits, first time)") + '</label><input name="pin" class="pin-input" inputmode="numeric" maxlength="4" required placeholder="••••">' +
          '<button class="btn" style="width:100%;justify-content:center;margin-top:16px">Open Dashboard</button></form>'
        : '<form id="pinForm"><label>Staff PIN</label><input name="pin" class="pin-input" inputmode="numeric" maxlength="4" required placeholder="••••">' +
          '<p class="small muted">Demo mode. Default PIN is <strong>1234</strong> — change it in Settings after login. Connect Firebase in js/firebase-config.js for live use.</p>' +
          '<div class="row"><button class="btn" style="flex:1;justify-content:center">Reception</button>' +
          '<button class="btn secondary" style="flex:1;justify-content:center" type="button" id="doctorBtn">Doctor</button></div></form>') +
      "</section>";
    if (FIREBASE_MODE) {
      $("#loginForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const btn = e.target.querySelector("button"); if (btn) { btn.disabled = true; btn.textContent = "Opening…"; }
        try {
          await withTimeout(fbAuth.signInWithEmailAndPassword(String(fd.get("email")).trim(), String(fd.get("password"))));
          settings = await DB.settings(); await refresh(); await syncPublicBookingData();
          const pin = String(fd.get("pin"));
          if (!settings.staffPin) { await DB.saveSettings({ staffPin: pin }); toast("Staff PIN set. Remember it for reception/doctor use."); }
          else if (pin !== settings.staffPin) { await fbAuth.signOut(); return toast("Wrong staff PIN."); }
          enterStaff("reception");
        } catch (err) { toast("Login failed: " + (err.message || err)); }
      });
    } else {
      const tryPin = (r) => {
        const pin = $("#pinForm [name=pin]").value;
        if (pin !== settings.demoPin) return toast("Wrong PIN.");
        enterStaff(r);
      };
      $("#pinForm").addEventListener("submit", (e) => { e.preventDefault(); tryPin("reception"); });
      $("#doctorBtn").addEventListener("click", () => tryPin("doctor"));
    }
  }
  function enterStaff(r) {
    authed = true; role = r;
    sessionStorage.setItem("cc_staff", "1"); sessionStorage.setItem("cc_role", r);
    route();
  }

  /* ---------- Shared dashboard pieces ---------- */
  const apptsOn = (date) => appointments.filter((a) => a.date === date).sort((x, y) => x.time.localeCompare(y.time));
  const badge = (s) => '<span class="badge ' + esc(s) + '">' + esc(s) + "</span>";
  function apptRow(a, opts) {
    opts = opts || {};
    const due = (Number(a.fee) || 0) - (Number(a.paid) || 0);
    return "<tr><td class='token'>#" + a.token + "<br><span class='small muted'>" + fmtTime(a.time) + "</span></td>" +
      "<td><strong>" + esc(a.name) + "</strong><br><span class='small muted'>" + esc(a.patientCode) + " · " + esc(a.phone) + "</span><br><span class='small'>" + esc(a.service) + "</span>" +
      (a.note ? "<br><span class='small muted'>Note: " + esc(a.note) + "</span>" : "") +
      (a.followUp ? "<br><span class='small muted'>Follow-up: " + fmtDate(a.followUp) + "</span>" : "") + "</td>" +
      "<td>" + badge(a.status) + (a.fee !== "" && a.fee != null ? "<br><span class='small'>Fee ₹" + a.fee + " · Paid ₹" + (a.paid || 0) + (due > 0 ? " · <strong>Due ₹" + due + "</strong>" : "") + "</span>" : "") + "</td>" +
      "<td><div class='row'>" +
      (opts.status ? STATUSES.filter((s) => s !== a.status).map((s) => '<button class="btn ghost sm" data-status="' + s + '" data-id="' + a.id + '">' + s + "</button>").join("") : "") +
      (opts.fees ? '<button class="btn secondary sm" data-fee="' + a.id + '">Fees</button>' : "") +
      (opts.note ? '<button class="btn secondary sm" data-note="' + a.id + '">Visit Note</button>' : "") +
      waBtn(a.phone, waConfirm(a), "WhatsApp Confirm") +
      waBtn(a.phone, waReminder(a), "Reminder") +
      (a.followUp ? waBtn(a.phone, waFollowUp(a), "Follow-up") : "") +
      "</div></td></tr>";
  }
  function apptTable(list, opts) {
    if (!list.length) return '<p class="empty">No appointments.</p>';
    return "<div style='overflow-x:auto'><table><thead><tr><th>Token</th><th>Patient</th><th>Status</th><th>Actions</th></tr></thead><tbody>" +
      list.map((a) => apptRow(a, opts)).join("") + "</tbody></table></div>";
  }
  function bindApptActions(root) {
    root.addEventListener("click", async (e) => {
      const st = e.target.closest("[data-status]");
      if (st) {
        const a = appointments.find((x) => x.id === st.dataset.id);
        const next = st.dataset.status;
        try {
          if (a && FIREBASE_MODE && next === "Cancelled" && a.status !== "Cancelled") {
            const batch = fbDb.batch();
            batch.update(fbDb.collection("appointments").doc(a.id), { status: next });
            batch.delete(fbDb.collection("slots").doc(slotDocId(a.date, a.time)));
            await withTimeout(batch.commit());
          } else if (a && FIREBASE_MODE && a.status === "Cancelled" && next !== "Cancelled") {
            const slotRef = fbDb.collection("slots").doc(slotDocId(a.date, a.time));
            await withTimeout(fbDb.runTransaction(async (tx) => {
              const slot = await tx.get(slotRef);
              if (slot.exists && slot.data().appointmentId !== a.id) {
                throw new Error("That slot is now booked by another patient.");
              }
              tx.update(fbDb.collection("appointments").doc(a.id), { status: next });
              tx.set(slotRef, { date: a.date, time: a.time, appointmentId: a.id });
            }));
          } else {
            await DB.update("appointments", st.dataset.id, { status: next });
            if (a && !FIREBASE_MODE && next === "Cancelled") await DB.remove("slots", slotDocId(a.date, a.time));
            if (a && !FIREBASE_MODE && a.status === "Cancelled" && next !== "Cancelled") {
              await DB.add("slots", { id: slotDocId(a.date, a.time), date: a.date, time: a.time, appointmentId: a.id });
            }
          }
          if (a) a.status = next;
          toast("Marked " + next + "."); route();
        } catch (err) { toast(err.message || "Could not update status."); }
        return;
      }
      const fee = e.target.closest("[data-fee]");
      if (fee) return feeModal(fee.dataset.fee);
      const note = e.target.closest("[data-note]");
      if (note) return noteModal(note.dataset.note);
    });
  }
  function feeModal(id) {
    const a = appointments.find((x) => x.id === id); if (!a) return;
    modal("<h2>Fees — " + esc(a.name) + " (" + esc(a.patientCode) + ")</h2>" +
      '<form id="feeForm"><label>Total fee (₹)</label><input name="fee" type="number" min="0" value="' + esc(a.fee) + '">' +
      '<label>Paid (₹)</label><input name="paid" type="number" min="0" value="' + esc(a.paid || 0) + '">' +
      '<div class="row" style="margin-top:16px"><button class="btn">Save Fees</button><button type="button" class="btn secondary" onclick="document.getElementById(\'modalRoot\').innerHTML=\'\'">Close</button></div></form>');
    $("#feeForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const patch = { fee: fd.get("fee") === "" ? "" : Number(fd.get("fee")), paid: Number(fd.get("paid")) || 0 };
      await DB.update("appointments", id, patch); Object.assign(a, patch);
      closeModal(); toast("Fees saved."); route();
    });
  }
  function noteModal(id) {
    const a = appointments.find((x) => x.id === id); if (!a) return;
    modal("<h2>Visit Note — " + esc(a.name) + "</h2>" +
      '<form id="noteForm"><label>Doctor note</label><textarea name="note" rows="3">' + esc(a.note) + "</textarea>" +
      '<label>Next follow-up date</label><input name="followUp" type="date" value="' + esc(a.followUp) + '">' +
      '<div class="row" style="margin-top:16px"><button class="btn">Save Note</button><button type="button" class="btn secondary" onclick="document.getElementById(\'modalRoot\').innerHTML=\'\'">Close</button></div></form>');
    $("#noteForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const patch = { note: String(fd.get("note") || ""), followUp: String(fd.get("followUp") || "") };
      await DB.update("appointments", id, patch); Object.assign(a, patch);
      closeModal(); toast("Visit note saved."); route();
    });
  }
  function patientHistoryHtml(patient) {
    const visits = appointments.filter((a) => a.patientId === patient.id).sort((x, y) => (y.date + y.time).localeCompare(x.date + x.time));
    return "<h3>" + esc(patient.name) + " · " + esc(patient.code) + "</h3><p class='muted small'>" + esc(patient.phone) + " · " + visits.length + " visit(s)</p>" +
      (visits.length ? "<table><thead><tr><th>Date</th><th>Service</th><th>Status</th><th>Note</th></tr></thead><tbody>" +
        visits.map((v) => "<tr><td>" + fmtDate(v.date) + "<br><span class='small muted'>" + fmtTime(v.time) + "</span></td><td>" + esc(v.service) + "</td><td>" + badge(v.status) + "</td><td class='small'>" + esc(v.note) + (v.followUp ? "<br>Follow-up: " + fmtDate(v.followUp) : "") + "</td></tr>").join("") +
        "</tbody></table>" : '<p class="empty">No visits yet.</p>');
  }

  /* ---------- Reception dashboard ---------- */
  function viewReception() {
    if (dataLoading) { $("#app").innerHTML = "<h1>Reception Dashboard</h1>" + skeletonDashboard(); return; }
    const today = apptsOn(todayStr()), tomorrow = apptsOn(addDays(todayStr(), 1));
    const list = apptsOn(listDate);
    $("#app").innerHTML =
      "<h1>Reception Dashboard</h1><p class='muted'>" + fmtDate(todayStr()) + " · " + esc(CLINIC.name) + (FIREBASE_MODE ? "" : " · <strong>Demo mode</strong>") + "</p>" +
      '<div class="grid cols3"><div class="card"><div class="stat">' + today.filter((a) => a.status !== "Cancelled").length + '</div>Today\'s appointments</div>' +
      '<div class="card"><div class="stat">' + today.filter((a) => a.status === "Arrived").length + '</div>Waiting now</div>' +
      '<div class="card"><div class="stat">' + tomorrow.filter((a) => a.status !== "Cancelled").length + "</div>Tomorrow's appointments</div></div>" +
      '<div class="tabs"><button class="tab" data-tab="list">Appointments</button><button class="tab" data-tab="add">Add Booking / Walk-in</button>' +
      '<button class="tab" data-tab="patients">Patient Search</button><button class="tab" data-tab="settings">Settings</button></div>' +
      '<section id="tabBody"></section>';
    const body = $("#tabBody");
    const show = (tab) => {
      $$("[data-tab]").forEach((t) => t.classList.toggle("active", t.dataset.tab === tab));
      if (tab === "list") {
        body.innerHTML = '<div class="card"><div class="row between"><h2>' + fmtDate(listDate) + '</h2><div class="row">' +
          '<button class="btn ghost sm" id="dPrev">← Prev</button><button class="btn ghost sm" id="dToday">Today</button>' +
          '<button class="btn ghost sm" id="dTom">Tomorrow</button><button class="btn ghost sm" id="dNext">Next →</button></div></div>' +
          apptTable(list, { status: true, fees: true }) + "</div>";
        $("#dPrev").onclick = () => { listDate = addDays(listDate, -1); route(); };
        $("#dNext").onclick = () => { listDate = addDays(listDate, 1); route(); };
        $("#dToday").onclick = () => { listDate = todayStr(); route(); };
        $("#dTom").onclick = () => { listDate = addDays(todayStr(), 1); route(); };
        bindApptActions(body);
      } else if (tab === "add") {
        let selDate = todayStr(); if (!slotsFor(selDate).length) selDate = addDays(selDate, 1);
        let selTime = "";
        body.innerHTML = '<div class="card"><h2>Add Booking / Walk-in Token</h2><form id="addForm">' +
          '<label>Patient name</label><input name="name" required placeholder="Full name">' +
          '<label>Mobile number</label><input name="phone" required inputmode="tel" placeholder="10-digit mobile">' +
          '<label>Service</label><select name="service">' + serviceOptions() + "</select>" +
          '<label>Date</label><select name="date" id="addDate">' + dateOptions(selDate, 14) + "</select>" +
          '<label>Time slot</label><div id="addSlots">' + slotPickerHtml(selDate, "") + "</div>" +
          '<div class="row" style="margin-top:16px"><button class="btn">Book &amp; Give Token</button></div></form></div>';
        const form = $("#addForm");
        bindSlots(form, () => selDate, (t) => { selTime = t; });
        $("#addDate").addEventListener("change", (e) => { selDate = e.target.value; selTime = ""; $("#addSlots").innerHTML = slotPickerHtml(selDate, ""); });
        form.addEventListener("submit", async (e) => {
          e.preventDefault(); const fd = new FormData(form);
          const phone = String(fd.get("phone") || "").replace(/\D/g, "").slice(-10);
          if (phone.length !== 10) return toast("Enter a valid 10-digit mobile number.");
          if (!selTime) return toast("Choose a time slot.");
          try {
            await refresh();
            const { patient, appt } = await createBooking({ name: fd.get("name"), phone, service: fd.get("service"), date: selDate, time: selTime, source: "reception" });
            modal("<div class='big-tick'>🎟️</div><h2 style='text-align:center'>Token " + appt.token + "</h2>" +
              '<dl class="kv"><dt>Patient</dt><dd>' + esc(appt.name) + " (" + esc(patient.code) + ")</dd><dt>When</dt><dd>" + fmtDate(appt.date) + ", " + fmtTime(appt.time) + "</dd><dt>Service</dt><dd>" + esc(appt.service) + "</dd></dl>" +
              '<div class="row" style="justify-content:center">' + waBtn(appt.phone, waConfirm(appt), "Send WhatsApp Confirmation") +
              '<button class="btn secondary" onclick="document.getElementById(\'modalRoot\').innerHTML=\'\'">Done</button></div>');
            listDate = selDate;
          } catch (err) { toast(err.message); }
        });
      } else if (tab === "patients") {
        body.innerHTML = '<div class="card"><h2>Patient Search</h2><label>Search by name, mobile or Patient ID</label>' +
          '<input id="pSearch" placeholder="e.g. 98765, CL-001, Sharma"><div id="pResults" style="margin-top:16px"></div></div>';
        const render = () => {
          const q = $("#pSearch").value.trim().toLowerCase();
          const found = patients.filter((p) => !q || p.name.toLowerCase().includes(q) || p.phone.includes(q) || p.code.toLowerCase().includes(q)).slice(0, 20);
          $("#pResults").innerHTML = found.length ? found.map((p) =>
            '<div class="card" style="margin-bottom:12px">' + patientHistoryHtml(p) +
            '<div class="row">' + waBtn(p.phone, "Namaste " + p.name + ", this is " + CLINIC.name + " (" + p.code + "). How can we help you?", "WhatsApp Patient") + "</div></div>").join("")
            : '<p class="empty">No patient found.</p>';
        };
        $("#pSearch").addEventListener("input", render); render();
      } else {
        body.innerHTML = settingsHtml();
        bindSettings(body);
      }
    };
    $$("[data-tab]").forEach((t) => t.addEventListener("click", () => show(t.dataset.tab)));
    show("list");
  }

  function settingsHtml() {
    return '<div class="card"><h2>Settings</h2><form id="setForm">' +
      (FIREBASE_MODE
        ? '<label>Staff PIN (4 digits)</label><input name="pin" inputmode="numeric" maxlength="4" value="' + esc(settings.staffPin) + '">'
        : '<label>Demo PIN (4 digits)</label><input name="pin" inputmode="numeric" maxlength="4" value="' + esc(settings.demoPin) + '">') +
      '<label>Default consultation fee (₹, optional)</label><input name="fee" type="number" min="0" value="' + esc(settings.consultationFee) + '">' +
      '<div class="row" style="margin-top:16px"><button class="btn">Save Settings</button></div></form>' +
      (FIREBASE_MODE ? "" : '<hr style="border:0;border-top:1px solid var(--line);margin:22px 0"><h3>Demo data</h3>' +
        '<div class="row"><button class="btn secondary" id="seedBtn">Load Demo Patients</button>' +
        '<button class="btn danger" id="clearBtn">Clear All Demo Data</button></div>' +
        '<p class="small muted">Demo data stays in this browser only. Connect Firebase for live clinic use.</p>') +
      '<p class="small muted">Patient booking link: share this page address with <strong>#book</strong> at the end in the WhatsApp away message.</p></div>';
  }
  function bindSettings(root) {
    $("#setForm", root).addEventListener("submit", async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const pin = String(fd.get("pin") || "");
      if (!/^\d{4}$/.test(pin)) return toast("PIN must be 4 digits.");
      await DB.saveSettings(FIREBASE_MODE
        ? { staffPin: pin, consultationFee: fd.get("fee") }
        : { demoPin: pin, consultationFee: fd.get("fee") });
      toast("Settings saved.");
    });
    const seed = $("#seedBtn", root), clear = $("#clearBtn", root);
    if (seed) seed.onclick = async () => { await seedDemo(); toast("Demo patients loaded."); route(); };
    if (clear) clear.onclick = async () => {
      if (!confirm("Delete all demo patients and appointments from this browser?")) return;
      localStorage.removeItem("cc_patients"); localStorage.removeItem("cc_appointments"); localStorage.removeItem("cc_slots");
      await refresh(); toast("Demo data cleared."); route();
    };
  }
  async function seedDemo() {
    const names = [["Demo Patient One", "9800000001", "Skin consultation"], ["Demo Patient Two", "9800000002", "Laser hair reduction"],
      ["Demo Patient Three", "9800000003", "PRP for hair"], ["Demo Patient Four", "9800000004", "Acne & scar treatment"]];
    let date = todayStr(); if (!slotsFor(date).length) date = addDays(date, 1);
    const slots = slotsFor(date).filter((t) => !isPastSlot(date, t));
    for (let i = 0; i < names.length && i < slots.length; i++) {
      if (bookedTimes(date).includes(slots[i])) continue;
      await createBooking({ name: names[i][0], phone: names[i][1], service: names[i][2], date, time: slots[i], source: "demo" });
    }
  }

  /* ---------- Doctor dashboard ---------- */
  function reportFor(days) {
    const from = addDays(todayStr(), -(days - 1));
    const list = appointments.filter((a) => a.date >= from && a.date <= todayStr());
    const done = list.filter((a) => a.status === "Completed");
    const earnings = list.reduce((s, a) => s + (Number(a.paid) || 0), 0);
    const due = list.reduce((s, a) => s + Math.max(0, (Number(a.fee) || 0) - (Number(a.paid) || 0)), 0);
    const firstVisit = {};
    appointments.forEach((a) => { if (!firstVisit[a.patientId] || a.date < firstVisit[a.patientId]) firstVisit[a.patientId] = a.date; });
    const newP = list.filter((a) => firstVisit[a.patientId] >= from).length;
    const services = {};
    list.filter((a) => a.status !== "Cancelled").forEach((a) => { services[a.service] = (services[a.service] || 0) + 1; });
    return { total: list.filter((a) => a.status !== "Cancelled").length, completed: done.length,
      noShows: list.filter((a) => a.status === "No-show").length, earnings, due, newP,
      repeat: Math.max(0, list.length - newP), services };
  }
  function viewDoctor() {
    if (dataLoading) { $("#app").innerHTML = "<h1>Doctor Dashboard</h1>" + skeletonDashboard(); return; }
    const today = apptsOn(todayStr());
    const queue = today.filter((a) => a.status === "Arrived").concat(today.filter((a) => a.status === "Booked"));
    const followDue = appointments.filter((a) => a.followUp && a.followUp <= addDays(todayStr(), 7) && a.status !== "Cancelled")
      .sort((x, y) => x.followUp.localeCompare(y.followUp));
    const r1 = reportFor(1), r7 = reportFor(7);
    const stat = (v, l) => '<div class="card"><div class="stat">' + v + "</div>" + l + "</div>";
    $("#app").innerHTML =
      "<h1>Doctor Dashboard</h1><p class='muted'>" + esc(CLINIC.doctor) + " · " + fmtDate(todayStr()) + "</p>" +
      '<div class="grid cols3">' + stat(queue.length, "In queue today") + stat(r1.completed, "Completed today") +
      stat("₹" + r1.earnings, "Collected today") + stat(r7.total, "Patients (7 days)") +
      stat(r7.newP + " / " + r7.repeat, "New / repeat (7 days)") + stat(r7.noShows, "No-shows (7 days)") + "</div>" +
      '<section class="card" style="margin-top:18px"><h2>Today\'s Queue (waiting first)</h2>' +
      apptTable(queue.concat(today.filter((a) => ["Completed", "No-show", "Cancelled"].includes(a.status))), { status: true, note: true, fees: true }) + "</section>" +
      '<section class="card" style="margin-top:18px"><h2>Follow-ups Due (next 7 days)</h2>' +
      (followDue.length ? apptTable(followDue, {}) : '<p class="empty">No follow-ups due.</p>') + "</section>" +
      '<section class="card" style="margin-top:18px"><h2>Service Report (7 days)</h2>' +
      (Object.keys(r7.services).length
        ? "<table><thead><tr><th>Service</th><th>Appointments</th></tr></thead><tbody>" +
          Object.entries(r7.services).sort((a, b) => b[1] - a[1]).map(([s, n]) => "<tr><td>" + esc(s) + "</td><td>" + n + "</td></tr>").join("") +
          "</tbody></table><p class='small muted'>Collected ₹" + r7.earnings + " · Due ₹" + r7.due + " (7 days)</p>"
        : '<p class="empty">No appointments in the last 7 days.</p>') + "</section>" +
      '<section class="card" style="margin-top:18px"><h2>Patient History</h2><label>Search name, mobile or Patient ID</label>' +
      '<input id="dSearch" placeholder="Search patient"><div id="dResults" style="margin-top:14px"></div></section>';
    bindApptActions($("#app"));
    const render = () => {
      const q = $("#dSearch").value.trim().toLowerCase();
      const found = patients.filter((p) => q && (p.name.toLowerCase().includes(q) || p.phone.includes(q) || p.code.toLowerCase().includes(q))).slice(0, 10);
      $("#dResults").innerHTML = q ? (found.length ? found.map((p) => '<div class="card" style="margin-bottom:12px">' + patientHistoryHtml(p) + "</div>").join("") : '<p class="empty">No patient found.</p>') : "";
    };
    $("#dSearch").addEventListener("input", render);
  }

  /* ---------- Keyboard awareness ---------- */
  function initKeyboard() {
    const vv = window.visualViewport;
    if (vv) {
      const on = () => {
        const kbH = Math.max(0, window.innerHeight - vv.height);
        document.body.classList.toggle("kb-open", kbH > 120);
        document.documentElement.style.setProperty("--kb-h", kbH > 120 ? kbH + "px" : "0px");
      };
      vv.addEventListener("resize", on); vv.addEventListener("scroll", on);
    }
    document.addEventListener("focusin", (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
        setTimeout(() => { try { e.target.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (err) {} }, 300);
      }
    });
  }

  /* ---------- Router / init ---------- */
  function route() {
    const hash = location.hash || "";
    if (hash.startsWith("#book")) { viewBook(); window.scrollTo(0, 0); return; }
    if (!authed) { viewEntry(); return; }
    $("#topNav").hidden = false;
    $$("#topNav [data-role]").forEach((b) => b.classList.toggle("active", b.dataset.role === role));
    if (role === "doctor") viewDoctor(); else viewReception();
  }
  async function init() {
    initKeyboard();
    $("#app").innerHTML = skeletonDashboard();
    settings = await DB.settings();
    if (!FIREBASE_MODE) {
      try { await refresh(); } catch (e) {}
    } else {
      // Public visitors must not list patients/appointments. Staff data
      // loads only with a signed-in admin session.
      fbAuth.onAuthStateChanged(async (user) => {
        if (user && authed && !location.hash.startsWith("#book")) {
          try { await refresh(); await syncPublicBookingData(); route(); } catch (e) {}
        }
      });
      if (authed && fbAuth.currentUser) {
        try { await refresh(); await syncPublicBookingData(); } catch (e) {}
      }
    }
    $$("#topNav [data-role]").forEach((b) => b.addEventListener("click", () => {
      role = b.dataset.role; sessionStorage.setItem("cc_role", role); route();
    }));
    $("#logoutBtn").addEventListener("click", async () => {
      authed = false; sessionStorage.removeItem("cc_staff");
      if (FIREBASE_MODE && fbAuth) { try { await fbAuth.signOut(); } catch (e) {} }
      location.hash = ""; route();
    });
    $("#brandHome").addEventListener("click", (e) => { e.preventDefault(); location.hash = ""; route(); });
    window.addEventListener("hashchange", route);
    route();
  }
  document.addEventListener("DOMContentLoaded", init);

  // Exposed for logic tests
  window.__clinic = { slotsFor, HOURS, createBooking, nextPatientCode, bookedTimes,
    publicBookedTimes, patientDocId, slotDocId, tokenFor,
    get patients() { return patients; }, get appointments() { return appointments; },
    setData(p, a) { patients = p; appointments = a; } };
})();
