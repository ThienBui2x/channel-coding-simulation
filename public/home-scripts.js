import { UI, currTrace, dataCache } from './home-config.js'
import { updateCurrPlot } from './home-plot.js'
import { isInfoAvailable } from './home-data.js'

/* ------------------- Polynomial Vector/ Degree for Extended Field -------------------- */
UI.extFieldBox.addEventListener("change", (e) => {
    UI.polyButton.disabled = !e.target.checked;
});

function updatePolynomialCheckBoxes(selected) {
    if (selected === "deg") {
        UI.polyDegBox.checked = true;
        UI.polyVecBox.checked = false;

        UI.polyDeg.disabled = false;
        UI.polyVec.disabled = true;
    } 
    else if (selected === "vec") {
        UI.polyDegBox.checked = false;
        UI.polyVecBox.checked = true;
        
        UI.polyDeg.disabled = true;
        UI.polyVec.disabled = false;  
    }
    else {
        UI.polyDegBox.checked = false;
        UI.polyVecBox.checked = false;

        UI.polyDeg.disabled = true;
        UI.polyVec.disabled = true;
    }
}

// click handlers
UI.polyDegBox.addEventListener("change", () => {
    updatePolynomialCheckBoxes(UI.polyDegBox.checked ? "deg" : "none");
});

UI.polyVecBox.addEventListener("change", () => {
    updatePolynomialCheckBoxes(UI.polyVecBox.checked ? "vec" : "none");
});
/* ----------------- End of Polynomial Vector/ Degree for Extended Field --------------- */

/* --------------------- Channel Coding with Parameters Selection ---------------------- */
UI.code.addEventListener("change", function () {
    const value = this.value;

    /* Hide all code sections */
    Object.values(UI.codeSections).forEach(sec => sec.style.display = "none");
    UI.sharedSection.style.display = "none";

    if (!value) return;

    // Show selected section
    if (UI.codeSections[value]) {
        UI.codeSections[value].style.display = "block";
    }
    /* Show shared fields */
    UI.sharedSection.style.display = "block";
});

/* Example for matrix input format */
UI.matrix.placeholder =
`1 0 1 0
0 1 1 0
1 0 0 1`;

function updateMatrixTypeInput(type) {
    if (type === "generator") {
        UI.GMatBox.checked = true;
        UI.HMatBox.checked = false;
    }
    else if (type === "parity") {
        UI.GMatBox.checked = false;
        UI.HMatBox.checked = true;
    }
    else {
        UI.GMatBox.checked = false;
        UI.HMatBox.checked = false;
    }
}
UI.GMatBox.addEventListener("change", () => {
    updateMatrixTypeInput(UI.GMatBox.checked ? "generator" : "none");
});
UI.HMatBox.addEventListener("change", () => {
    updateMatrixTypeInput(UI.HMatBox.checked ? "parity" : "none");
});
/* ------------------- End of Channel Coding with Parameters Selection ----------------- */

/* -------------------------- Showing Option for Golay Code ---------------------------- */
function updateConstraintsForGolayCode() {
    const fieldVal = parseInt(UI.field.value);
    const isBinaryOrTernary = (fieldVal === 2 || fieldVal === 3);
    const isExtFieldDisabled = (UI.extFieldBox.checked === false);
    const enableGolay = isBinaryOrTernary && isExtFieldDisabled;

    // Golay Code Visibility
    const golayOption = [...UI.code.options].find(opt => opt.value === "Gol");
    golayOption.disabled = !enableGolay;
}
UI.field.addEventListener("change", updateConstraintsForGolayCode);
UI.extFieldBox.addEventListener("change", updateConstraintsForGolayCode);
/* ----------------------- End of Showing Option for Golay Code ------------------------ */

/* --------------------------- Showing Option for Decoding ----------------------------- */
function updateDecodingOptions() {
    const decodeOptions = {
        VI_dec : UI.decode.querySelector('option[value="VI_dec"]'),
        BD_dec : UI.decode.querySelector('option[value="BD_dec"]'),
        BCJR_dec : UI.decode.querySelector('option[value="BCJR_dec"]'),
        RM_dec : UI.decode.querySelector('option[value="RM_dec"]'),
        BP_dec : UI.decode.querySelector('option[value="BP_dec"]'),
    };  
    if (UI.type.value === "hard") {
        decodeOptions["VI_dec"].disabled = false;
        decodeOptions["BD_dec"].disabled = false;
        decodeOptions["BCJR_dec"].disabled = true;  
        decodeOptions["RM_dec"].disabled = false; 
        decodeOptions["BP_dec"].disabled = true;        
    }
    else if (UI.type.value === "soft") {
        decodeOptions["VI_dec"].disabled = false;
        decodeOptions["BD_dec"].disabled = true;
        decodeOptions["BCJR_dec"].disabled = false;  
        decodeOptions["RM_dec"].disabled = true; 
        decodeOptions["BP_dec"].disabled = false; 
    } else {
        decodeOptions["VI_dec"].disabled = true;
        decodeOptions["BD_dec"].disabled = true;
        decodeOptions["BCJR_dec"].disabled = true; 
        decodeOptions["RM_dec"].disabled = true;
        decodeOptions["BP_dec"].disabled = true;            
    }
    if (UI.typeRunning.value === "calc") {
        decodeOptions["VI_dec"].disabled = false;
        decodeOptions["BD_dec"].disabled = false;
        decodeOptions["BCJR_dec"].disabled = true;
        decodeOptions["RM_dec"].disabled = true; 
        decodeOptions["BP_dec"].disabled = true;

        UI.type.value = "";
        UI.type.disabled = true;
    } 
    else {
        if (UI.type.value === "") {
            decodeOptions["VI_dec"].disabled = true;
            decodeOptions["BD_dec"].disabled = true;
            decodeOptions["BCJR_dec"].disabled = true; 
            decodeOptions["RM_dec"].disabled = true; 
            decodeOptions["BP_dec"].disabled = true;             
        } else {
            decodeOptions["VI_dec"].disabled = false;
            decodeOptions["BD_dec"].disabled = (UI.type.value === "soft");
            decodeOptions["BCJR_dec"].disabled = (UI.type.value === "hard");
            decodeOptions["RM_dec"].disabled = (UI.type.value === "soft");
            decodeOptions["BP_dec"].disabled = (UI.type.value === "hard");
        }
        UI.type.disabled = false;
    }
    /* Reset decoding selection if currently disabled */
    for (const key in decodeOptions) {
        if (decodeOptions[key].disabled && UI.decode.value === key) {
            UI.decode.value = "";
        }
    }    
}
UI.type.addEventListener("change", updateDecodingOptions);
UI.decode.addEventListener("change", updateDecodingOptions);
UI.typeRunning.addEventListener("change", updateDecodingOptions);
/* ----------------------- End of Showing Option for Decoding -------------------------- */

/* ----------------------- Further Description for Running Type  ----------------------- */
function updateRunTypeDescription () {
    if (UI.typeRunning.value === "sim") {
        UI.typeRunLabel.setAttribute("line1", "Simulation: Acquire data points from simulation");
        UI.typeRunLabel.setAttribute("line2", "Calculation: Acquire data points from closed-form formular");  
    }
    else {
        UI.typeRunLabel.setAttribute("line1", "VI-dec returns Bhattacharyya bounds");
        UI.typeRunLabel.setAttribute("line2", "BD-dec returns closed-form results");
    }
}
UI.typeRunning.addEventListener("change", updateRunTypeDescription);
/* -------------------End of Further Description for Running Type  --------------------- */

/* ---------------------- Show Code Information for Cached Data  ----------------------- */
function updateCodeInfo() {
    /* Print out Code Info if available */
    const infoKey = dataCache[UI.cacheData.value].infoKey;
    const infoCache = isInfoAvailable(infoKey);
    if (infoCache) {
        UI.matHash.value = infoCache.hash;
        UI.codeOut.textContent = infoCache.data;
    }
    else {
        UI.matHash.value = "xxxxxxxxx";
        UI.codeOut.textContent = "Information of this code is not available -- Please generate!"; 
    }     
}
UI.cacheData.addEventListener("change", updateCodeInfo);
/* ----------------- End of Show Code Information for Cached Data  --------------------- */

/* -------------------------- Plotting Show-Data Customization  ------------------------ */
function getPlottingCheckBoxStates () {
    return {
        VIdec   :   UI.VIDecBox.checked,
        BDdec   :   UI.BDDecBox.checked,
        BCJRdec :   UI.BCJRDecBox.checked,
        RMdec   :   UI.RMDecBox.checked,
        BPdec   :   UI.BPDecBox.checked,
        bitErr  :   UI.bitErrBox.checked,
        wordErr :   UI.wordErrBox.checked,
        wordFail:   UI.wordFailBox.checked,
        uncoded :   UI.uncodedBox.checked,
        Shannon :   UI.ShannonBox.checked
    };
}
function updatePlottingCheckBoxes(selected) {
    switch (selected) {
        case "uncoded-en":
            UI.uncodedBox.disabled = false;
            break;
        case "uncoded-dis":
            UI.uncodedBox.disabled = true;
            break;
        case "Shannon-en":
            UI.ShannonBox.disabled = false;
            break;
        case "Shannon-dis":
            UI.ShannonBox.disabled = true;
            break;
        default:
            break;
    }
}

UI.showButton.addEventListener("click", () => {
    if (UI.showSections.style.display === "none") 
        UI.showSections.style.display = "block";
    else    
        UI.showSections.style.display = "none";
});
UI.VIDecBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
UI.BDDecBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
UI.BCJRDecBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
UI.RMDecBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
UI.BPDecBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
UI.bitErrBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
    /* Uncoded Bit-Error is only applicable  when Bit-Error is selected */
    updatePlottingCheckBoxes(UI.bitErrBox.checked ? "uncoded-en" : "uncoded-dis");
});
UI.wordErrBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
    /* Shannon Limit is only applicable  when Word-Error is selected */
    updatePlottingCheckBoxes(UI.wordErrBox.checked ? "Shannon-en" : "Shannon-dis");
});
UI.wordFailBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
UI.uncodedBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
UI.ShannonBox.addEventListener("change", () => {
    const status = getPlottingCheckBoxStates();
    updateCurrPlot(status);
});
/* ------------------------ End of Plotting Show-Data Customization  ------------------- */