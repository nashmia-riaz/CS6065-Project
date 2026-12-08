// Hexad Player Type Scale (Tondello et al., 2016), 24 items, 7-point agreement scale.
// Item prefix = type: P Philanthropist, S Socialiser, F Free Spirit, A Achiever, D Disruptor, R Player.
// Check the wording against the published scale before running the study.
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
  { id: "P1", text: "It makes me happy if I am able to help others." },
  { id: "P2", text: "I like helping others to orient themselves in new situations." },
  { id: "P3", text: "I like sharing my knowledge." },
  { id: "P4", text: "The wellbeing of others is important to me." },
  { id: "S1", text: "Interacting with others is important to me." },
  { id: "S2", text: "I like being part of a team." },
  { id: "S3", text: "It is important to me to feel like I am part of a community." },
  { id: "S4", text: "I enjoy group activities." },
  { id: "F1", text: "It is important to me to follow my own path." },
  { id: "F2", text: "I often let my curiosity guide me." },
  { id: "F3", text: "I like to try new things." },
  { id: "F4", text: "Being independent is important to me." },
  { id: "A1", text: "I like defeating obstacles." },
  { id: "A2", text: "It is important to me to always carry out my tasks completely." },
  { id: "A3", text: "It is difficult for me to let go of a problem before I have found a solution." },
  { id: "A4", text: "I like mastering difficult tasks." },
  { id: "D1", text: "I like to provoke." },
  { id: "D2", text: "I like to question the status quo." },
  { id: "D3", text: "I see myself as a rebel." },
  { id: "D4", text: "I dislike following rules." },
  { id: "R1", text: "I like competitions where a prize can be won." },
  { id: "R2", text: "Rewards are a great way to motivate me." },
  { id: "R3", text: "Return of investment is important to me." },
  { id: "R4", text: "If the reward is sufficient I will put in the effort." },
];

const SCALE = [
  { value: 1, label: "Strongly disagree" },
  { value: 2, label: "Disagree" },
  { value: 3, label: "Somewhat disagree" },
  { value: 4, label: "Neutral" },
  { value: 5, label: "Somewhat agree" },
  { value: 6, label: "Agree" },
  { value: 7, label: "Strongly agree" },
];

const TYPES = {
  philanthropist: "P",
  socialiser: "S",
  free_spirit: "F",
  achiever: "A",
  disruptor: "D",
  player: "R",
};

// Sum of the 4 items per type (range 4-28).
function score(answers) {
  const scores = {};
  for (const [type, prefix] of Object.entries(TYPES)) {
    scores[type] = [1, 2, 3, 4].reduce((sum, n) => sum + answers[`${prefix}${n}`], 0);
  }
  return scores;
}

const form = document.getElementById("hexad-form");
const button = document.getElementById("submit-btn");
const status = document.getElementById("status");

const { order, collect } = renderLikert(form, ITEMS, SCALE, { shuffleItems: STUDY.shuffleHexad });

handleSubmit(button, status, async () => {
  const { answers, missing } = collect();
  if (missing.length) {
    flagMissing(form, missing);
    showError(status, `Please answer all statements (${missing.length} left).`);
    return false;
  }

  await saveSection(uid, "hexad", { answers, scores: score(answers), itemOrder: order });
  // goToGame(uid);
  goTo("unity/index.html", uid);
});
