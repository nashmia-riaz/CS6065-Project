// ------------------------------------------------------------------
// Experiment configuration. This is the only file you need to edit.
// ------------------------------------------------------------------

// 1) Firebase web app config.
//    Firebase console > Project settings > General > Your apps > Web app > "SDK setup and configuration" (Config).
//    These values are not secret; access is controlled by your Firestore rules (see firestore.rules).
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCKchXHZaH_HTNYaFjewY0ulXvOQI9vX20",
  authDomain: "cs6065-project.firebaseapp.com",
  projectId: "cs6065-project",
  storageBucket: "cs6065-project.firebasestorage.app",
  messagingSenderId: "438646468681",
  appId: "1:438646468681:web:c94efa9fe2a7d132874f98"
};

// 2) Study settings.
export const STUDY = {
  // TEST MODE: true = nothing is sent to Firebase (answers are printed in the browser console, F12)
  // and the Hexad page skips the game and goes straight to the GEQ.
  // Set to false for the real study.
  testMode: false,

  // Firestore collection where one document per participant is stored (document ID = user ID).
  collection: "participants",

  // Full URL of the Unity WebGL build. "?uid=XXX" is appended automatically.
  // Example: "https://yourname.github.io/your-repo/game/index.html"
  gameUrl: "https://YOUR_GITHUB_USERNAME.github.io/YOUR_REPO/game/index.html",

  // User IDs are zero-padded to this many digits (3 -> "001", "002", ... "100").
  idDigits: 3,

  // Shuffle the order of questionnaire items per participant (the order shown is saved).
  shuffleHexad: true,
  shuffleGEQ: true,

  // Contact shown on the consent and thank-you pages.
  researcherName: "Nashmia Riaz",
  researcherEmail: "your.email@university.edu",
};
