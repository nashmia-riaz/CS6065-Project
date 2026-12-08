// In-game GEQ (iGEQ; IJsselsteijn, de Kort & Poels, 2013), 14 items, 5-point scale 0-4.
// Check the wording against the GEQ manual before running the study.
import {
  STUDY,
  requireUid,
  renderLikert,
  flagMissing,
  saveSection,
  goTo,
  handleSubmit,
  showError,
} from "./common.js";

const uid = requireUid();

const ITEMS = [
  { id: "Q1", text: "I was interested in the game's story" },
  { id: "Q2", text: "I felt successful" },
  { id: "Q3", text: "I felt bored" },
  { id: "Q4", text: "I found it impressive" },
  { id: "Q5", text: "I forgot everything around me" },
  { id: "Q6", text: "I felt frustrated" },
  { id: "Q7", text: "I found it tiresome" },
  { id: "Q8", text: "I felt irritable" },
  { id: "Q9", text: "I felt skilful" },
  { id: "Q10", text: "I felt completely absorbed" },
  { id: "Q11", text: "I felt content" },
  { id: "Q12", text: "I felt challenged" },
  { id: "Q13", text: "I had to put a lot of effort into it" },
  { id: "Q14", text: "I felt good" },
];

const SCALE = [
  { value: 0, label: "Not at all" },
  { value: 1, label: "Slightly" },
  { value: 2, label: "Moderately" },
  { value: 3, label: "Fairly" },
  { value: 4, label: "Extremely" },
];

// Component score = mean of its items.
const COMPONENTS = {
  competence: ["Q2", "Q9"],
  sensory_imaginative_immersion: ["Q1", "Q4"],
  flow: ["Q5", "Q10"],
  tension: ["Q6", "Q8"],
  challenge: ["Q12", "Q13"],
  negative_affect: ["Q3", "Q7"],
  positive_affect: ["Q11", "Q14"],
};

function score(answers) {
  const scores = {};
  for (const [name, ids] of Object.entries(COMPONENTS)) {
    scores[name] = ids.reduce((sum, id) => sum + answers[id], 0) / ids.length;
  }
  return scores;
}

const form = document.getElementById("geq-form");
const button = document.getElementById("submit-btn");
const status = document.getElementById("status");

const { order, collect } = renderLikert(form, ITEMS, SCALE, { shuffleItems: STUDY.shuffleGEQ });

handleSubmit(button, status, async () => {
  const { answers, missing } = collect();
  if (missing.length) {
    flagMissing(form, missing);
    showError(status, `Please answer all items (${missing.length} left).`);
    return false;
  }

  await saveSection(uid, "geq", { answers, scores: score(answers), itemOrder: order });
  goTo("thanks.html", uid);
});
