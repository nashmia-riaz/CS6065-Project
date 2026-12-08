import { STUDY, getUid } from "./common.js";

document.getElementById("uid-display").textContent = getUid() ?? "-";
document.getElementById("contact").textContent = `${STUDY.researcherName} (${STUDY.researcherEmail})`;
sessionStorage.removeItem("study_uid");
