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

const decSection = document.getElementById("decoding-fields");

const MLDecBox = document.getElementById("MLDecBox");
const BDDecBox = document.getElementById("BDDecBox");
const bitErrBox = document.getElementById("bitErrBox");
const wordErrBox = document.getElementById("wordErrBox");
const uncodedBox = document.getElementById("uncodedBox");
const ShannonBox = document.getElementById("ShannonBox");

/* ------------------- Polynomial Vector/ Degree for Extended Field -------------------- */
enExtFieldBox.addEventListener("change", (e) => {
    polyButton.disabled = !e.target.checked;
});

function updatePolynomialCheckBoxes(selected) {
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
    updatePolynomialCheckBoxes(degBox.checked ? "deg" : "none");
});

vecBox.addEventListener("change", () => {
    updatePolynomialCheckBoxes(vecBox.checked ? "vec" : "none");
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
function getPlottingCheckBoxStates () {
    return {
        MLdec:      MLDecBox.checked,
        BDdec:      BDDecBox.checked,
        bitErr:     bitErrBox.checked,
        wordErr:    wordErrBox.checked,
        uncoded:    uncodedBox.checked,
        Shannon:    ShannonBox.checked
    };
}
function updatePlottingCheckBoxes(selected) {
    switch (selected) {
        case "uncoded-en":
            uncodedBox.disabled = false;
            break;
        case "uncoded-dis":
            uncodedBox.disabled = true;
            break;
        case "Shannon-en":
            ShannonBox.disabled = false;
            break;
        case "Shannon-dis":
            ShannonBox.disabled = true;
            break;
        default:
            break;
    }
}

MLDecBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
BDDecBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
bitErrBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
    /* Uncoded Bit-Error is only applicable  when Bit-Error is selected */
    updatePlottingCheckBoxes(bitErrBox.checked ? "uncoded-en" : "uncoded-dis");
});
wordErrBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
    /* Shannon Limit is only applicable  when Word-Error is selected */
    updatePlottingCheckBoxes(wordErrBox.checked ? "Shannon-en" : "Shannon-dis");
});
uncodedBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
ShannonBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
/* ------------------------ End of Plotting Show-Data Customization  ------------------- */