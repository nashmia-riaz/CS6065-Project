import { requireUid, saveSection, goTo, handleSubmit, showError, flagMissing } from "./common.js";

const uid = requireUid();

// Edit questions/options here. Each answer is stored under its id.
const QUESTIONS = [
  {
    id: "age_range",
    text: "What is your age?",
    options: ["18-24", "25-34", "35-44", "45-54", "55 or older", "Prefer not to say"],
  },
  {
    id: "gender",
    text: "What is your gender?",
    options: ["Woman", "Man", "Non-binary", "Prefer to self-describe", "Prefer not to say"],
  },
  {
    id: "play_frequency",
    text: "How often do you play video games?",
    options: ["Never", "Less than once a month", "A few times a month", "A few times a week", "Every day"],
  },
  {
    id: "platformer_experience",
    text: "How familiar are you with 2D platformer games (e.g. side-scrolling jump-and-run games)?",
    options: ["Not at all familiar", "Slightly familiar", "Moderately familiar", "Very familiar", "Extremely familiar"],
  },
  {
    id: "input_device",
    text: "What will you use to play?",
    options: ["Keyboard", "Gamepad / controller", "Other"],
  },
];

const form = document.getElementById("background-form");
const button = document.getElementById("submit-btn");
const status = document.getElementById("status");

QUESTIONS.forEach((q, i) => {
  const fs = document.createElement("fieldset");
  fs.dataset.itemId = q.id;
  const legend = document.createElement("legend");
  legend.textContent = `${i + 1}. ${q.text}`;
  fs.appendChild(legend);

  q.options.forEach((opt) => {
    const label = document.createElement("label");
    label.className = "choice";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = q.id;
    input.value = opt;
    input.addEventListener("change", () => fs.classList.remove("missing"));
    label.append(input, document.createTextNode(opt));
    fs.appendChild(label);
  });

  form.appendChild(fs);
});

handleSubmit(button, status, async () => {
  const answers = {};
  const missing = [];
  QUESTIONS.forEach((q) => {
    const checked = form.querySelector(`input[name="${q.id}"]:checked`);
    if (checked) answers[q.id] = checked.value;
    else missing.push(q.id);
  });

  if (missing.length) {
    flagMissing(form, missing);
    showError(status, "Please answer all questions.");
    return false;
  }

  await saveSection(uid, "background", { answers });
  goTo("hexad.html", uid);
});
