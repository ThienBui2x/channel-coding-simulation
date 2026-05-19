import { currTrace } from './home-config.js'
import { updateCurrPlot } from './home-plot.js'

const enExtFieldBox = document.getElementById("enExtField");
const polyButton = document.getElementById("poly-btn");
const select = document.getElementById("code-select");
const fieldInput = document.getElementById("field-select");
const degBox = document.getElementById("polyDegBox");
const vecBox = document.getElementById("polyVecBox");
const degInput = document.getElementById("polyDeg-select");
const vecInput = document.getElementById("polyVec-select");
const codeSections = {
    repetition: document.getElementById("repetition-fields"),
    hamming: document.getElementById("hamming-fields"),
    golay: document.getElementById("golay-fields")
};
const decSection = document.getElementById("decoding-fields");;
const bitErrBox = document.getElementById("bitErrBox");
const wordErrBox = document.getElementById("wordErrBox");
const uncodedBox = document.getElementById("uncodedBox");
const ShannonBox = document.getElementById("ShannonBox");

/* ------------------- Polynomial Vector/ Degree for Extended Field -------------------- */
enExtFieldBox.addEventListener("change", (e) => {
    polyButton.disabled = !e.target.checked;
});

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
select.addEventListener("change", function () {
    const value = this.value;

    // Hide all code sections
    Object.values(codeSections).forEach(sec => sec.style.display = "none");
    decSection.style.display = "none";

    if (!value) return;

    // // Show shared fields
    decSection.style.display = "block";

    // Show selected section
    if (codeSections[value]) {
        codeSections[value].style.display = "block";
    }
});
/* ------------------- End of Channel Coding with Parameters Selection ----------------- */

/* -------------------------- Showing Option for Golay Code ---------------------------- */
function updateConstraints() {
    const fieldVal = parseInt(fieldInput.value, 10);

    const isBinaryOrTernary = (fieldVal === 2 || fieldVal === 3);
    const isExtFieldDisabled = (enExtFieldBox.checked === false);
    const enableGolay = isBinaryOrTernary && isExtFieldDisabled;

    // Golay Code Visibility
    const golayOption = [...select.options].find(opt => opt.value === "golay");
    golayOption.disabled = !enableGolay;
}
fieldInput.addEventListener("input", updateConstraints);
enExtFieldBox.addEventListener("input", updateConstraints);
/* ----------------------- End of Showing Option for Golay Code ------------------------ */

/* -------------------------- Plotting Show-Data Customization  ------------------------ */
bitErrBox.addEventListener("change", () => {
    updateCurrPlot( bitErrBox.checked, wordErrBox.checked,
                    uncodedBox.checked, ShannonBox.checked);
});
wordErrBox.addEventListener("change", () => {
    updateCurrPlot( bitErrBox.checked, wordErrBox.checked,
                    uncodedBox.checked, ShannonBox.checked);
});
uncodedBox.addEventListener("change", () => {
    updateCurrPlot( bitErrBox.checked, wordErrBox.checked,
                    uncodedBox.checked, ShannonBox.checked);
});
ShannonBox.addEventListener("change", () => {
    updateCurrPlot( bitErrBox.checked, wordErrBox.checked,
                    uncodedBox.checked, ShannonBox.checked);
});
/* ------------------------ End of Plotting Show-Data Customization  ------------------- */