// Shared helpers: Firebase, user ID handling, navigation, Likert rendering.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  doc,
  setDoc,
  serverTimestamp,
  runTransaction,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { FIREBASE_CONFIG, STUDY } from "./config.js";

const app = initializeApp(FIREBASE_CONFIG);
const db = getFirestore(app);

if (STUDY.testMode) {
  console.warn("[TEST MODE] ON: answers are NOT being saved to Firebase. Set testMode: false in config.js for the real study.");
}

export { STUDY };

// ---------- User ID ----------

export function getUid() {
  const uid = new URLSearchParams(window.location.search).get("uid");
  return uid && /^\d+$/.test(uid) ? uid : null;
}

// Stops the page if there is no valid uid in the URL.
export function requireUid() {
  const uid = getUid();
  if (!uid) {
    document.querySelector("main").innerHTML = `
      <h1>Link problem</h1>
      <p>This page was opened without a participant ID. Please start the study again from the first page.</p>`;
    throw new Error("Missing or invalid uid in URL");
  }
  return uid;
}

// Odd ID -> design patterns present, even ID -> no patterns. Mirrors the logic in the Unity build.
export function conditionFor(uid) {
  return parseInt(uid, 10) % 2 === 1 ? "patterns" : "no_patterns";
}

export function padId(n) {
  return String(n).padStart(STUDY.idDigits, "0");
}

// Gives up after `ms` so a bad config shows an error instead of hanging on "Saving...".
function withTimeout(promise, ms = 15000) {
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error("Firestore request timed out - check config.js and the Firestore rules")), ms)
  );
  return Promise.race([promise, timeout]);
}

// Assigns the next participant number from the Firestore counter at meta/counter.
// First participant gets "001", the second "002", and so on.
// The transaction makes sure two people starting at the same time never get the same number.
export async function assignUserId() {
  if (STUDY.testMode) {
    const n = Math.floor(Math.random() * 999) + 1; // test mode: no Firebase, random number
    console.log(`[TEST MODE] Random uid ${padId(n)} (real study uses the Firestore counter)`);
    return padId(n);
  }

  const counterRef = doc(db, "meta", "counter");
  const n = await withTimeout(
    runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      const next = snap.exists() ? snap.data().count + 1 : 1;
      tx.set(counterRef, { count: next });
      return next;
    })
  );
  return padId(n);
}

// ---------- Navigation ----------

export function goTo(page, uid) {
  window.location.href = `${page}?uid=${encodeURIComponent(uid)}`;
}

export function goToGame(uid) {
  if (STUDY.testMode) {
    console.log("[TEST MODE] Skipping the game, going to GEQ");
    goTo("geq.html", uid);
    return;
  }
  const sep = STUDY.gameUrl.includes("?") ? "&" : "?";
  window.location.href = `${STUDY.gameUrl}${sep}uid=${encodeURIComponent(uid)}`;
}

// ---------- Firestore ----------

// Writes one section (consent, background, hexad, geq) into participants/{uid}, merging with what is there.
export async function saveSection(uid, section, data) {
  if (STUDY.testMode) {
    console.log(`[TEST MODE] participants/${uid} -> ${section}`, {
      uid,
      condition: conditionFor(uid),
      [section]: data,
    });
    return;
  }

  const write = setDoc(
    doc(db, STUDY.collection, uid),
    {
      uid,
      condition: conditionFor(uid),
      updatedAt: serverTimestamp(),
      [section]: { ...data, submittedAt: serverTimestamp() },
    },
    { merge: true }
  );
  await withTimeout(write);
}

// ---------- Form helpers ----------

export function shuffle(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Renders a Likert questionnaire.
// items:  [{ id, text }]
// scale:  [{ value, label }]
// Returns { order, collect } where collect() gives { answers, missing }.
export function renderLikert(container, items, scale, { shuffleItems = false } = {}) {
  const ordered = shuffleItems ? shuffle(items) : items;

  ordered.forEach((item, index) => {
    const fs = document.createElement("fieldset");
    fs.className = "likert-item";
    fs.dataset.itemId = item.id;

    const legend = document.createElement("legend");
    legend.textContent = `${index + 1}. ${item.text}`;
    fs.appendChild(legend);

    const row = document.createElement("div");
    row.className = "likert-scale";
    row.style.gridTemplateColumns = `repeat(${scale.length}, 1fr)`;

    scale.forEach((point) => {
      const label = document.createElement("label");
      label.className = "likert-option";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = item.id;
      input.value = point.value;
      input.addEventListener("change", () => fs.classList.remove("missing"));
      const span = document.createElement("span");
      span.textContent = point.label;
      label.append(input, span);
      row.appendChild(label);
    });

    fs.appendChild(row);
    container.appendChild(fs);
  });

  function collect() {
    const answers = {};
    const missing = [];
    ordered.forEach((item) => {
      const checked = container.querySelector(`input[name="${item.id}"]:checked`);
      if (checked) answers[item.id] = Number(checked.value);
      else missing.push(item.id);
    });
    return { answers, missing };
  }

  return { order: ordered.map((i) => i.id), collect };
}

// Highlights unanswered fieldsets and scrolls to the first one.
export function flagMissing(container, missingIds) {
  container.querySelectorAll("fieldset").forEach((fs) => {
    fs.classList.toggle("missing", missingIds.includes(fs.dataset.itemId));
  });
  const first = container.querySelector("fieldset.missing");
  if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
}

// Wraps a submit button: disables it while saving, shows errors, re-enables on failure.
export function handleSubmit(button, statusEl, action) {
  button.addEventListener("click", async () => {
    statusEl.textContent = "";
    statusEl.className = "status";
    button.disabled = true;
    const original = button.textContent;
    button.textContent = "Saving...";
    try {
      const ok = await action();
      if (ok === false) {
        button.disabled = false;
        button.textContent = original;
      }
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Your answers could not be saved. Please check your connection and press the button again.";
      statusEl.className = "status error";
      button.disabled = false;
      button.textContent = original;
    }
  });
}

export function showError(statusEl, message) {
  statusEl.textContent = message;
  statusEl.className = "status error";
}
