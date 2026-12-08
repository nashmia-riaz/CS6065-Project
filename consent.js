import { STUDY, assignUserId, saveSection, goTo, handleSubmit, showError } from "./common.js";

document.getElementById("contact").textContent = `${STUDY.researcherName} (${STUDY.researcherEmail})`;

const form = document.getElementById("consent-form");
const agreeBtn = document.getElementById("agree-btn");
const declineBtn = document.getElementById("decline-btn");
const status = document.getElementById("status");

handleSubmit(agreeBtn, status, async () => {
  const boxes = [...form.querySelectorAll('input[type="checkbox"]')];
  if (!boxes.every((b) => b.checked)) {
    showError(status, "Please tick all statements to take part.");
    return false;
  }

  // Reuse the ID if this tab already got one (e.g. after a refresh), so we don't burn IDs.
  let uid = sessionStorage.getItem("study_uid");
  if (!uid) {
    uid = await assignUserId();
    sessionStorage.setItem("study_uid", uid);
  }

  await saveSection(uid, "consent", {
    agreed: true,
    statements: Object.fromEntries(boxes.map((b) => [b.name, b.checked])),
    userAgent: navigator.userAgent,
    screen: `${window.screen.width}x${window.screen.height}`,
  });

  goTo("background.html", uid);
});

declineBtn.addEventListener("click", () => {
  document.querySelector("main").innerHTML = `
    <h1>Thank you</h1>
    <p>You chose not to take part. No data has been recorded. You can close this page.</p>`;
});
