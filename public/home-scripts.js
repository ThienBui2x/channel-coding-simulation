import { currTrace } from './home-config.js'
import { updateCurrPlot } from './home-plot.js'

/* ------------------- Polynomial Vector/ Degree for Extended Field -------------------- */
const degBox = document.getElementById("polyDegBox");
const vecBox = document.getElementById("polyVecBox");

const degInput = document.getElementById("polyDeg-select");
const vecInput = document.getElementById("polyVec-select");

function updateState(selected) {
    if (selected === "deg") {
        degBox.checked = true;
        vecBox.checked = false;

        degInput.disabled = false;
        vecInput.disabled = true;
    } 
    else if (selected === "vec") {
        vecBox.checked = true;
        degBox.checked = false;

        vecInput.disabled = false;
        degInput.disabled = true;
    }
    else {
        degBox.checked = false;
        vecBox.checked = false;

        degInput.disabled = true;
        vecInput.disabled = true;
    }
}

// click handlers
degBox.addEventListener("change", () => {
    updateState(degBox.checked ? "deg" : "none");
});

vecBox.addEventListener("change", () => {
    updateState(vecBox.checked ? "vec" : "none");
});
/* ----------------- End of Polynomial Vector/ Degree for Extended Field --------------- */

/* --------------------- Channel Coding with Parameters Selection ---------------------- */
const select = document.getElementById("code-select");
const shared = document.getElementById("shared-fields");
const sections = {
    repetition: document.getElementById("repetition-fields"),
    hamming: document.getElementById("hamming-fields"),
    golay: document.getElementById("golay-fields")
};

select.addEventListener("change", function () {
    const value = this.value;

    // Hide all sections
    Object.values(sections).forEach(sec => sec.style.display = "none");
    shared.style.display = "none";

    if (!value) return;

    // Show shared fields
    shared.style.display = "block";

    // Show selected section
    if (sections[value]) {
        sections[value].style.display = "block";
    }
});
/* ------------------- End of Channel Coding with Parameters Selection ----------------- */

/* -------------------------- Plotting Show-Data Customization  ------------------------ */
const bitErrBox = document.getElementById("bitErrBox");
const wordErrBox = document.getElementById("wordErrBox");
bitErrBox.addEventListener("change", () => {
    updateCurrPlot(bitErrBox.checked, wordErrBox.checked);
});
wordErrBox.addEventListener("change", () => {
    updateCurrPlot(bitErrBox.checked, wordErrBox.checked);
});
/* ------------------------ End of Plotting Show-Data Customization  ------------------- */