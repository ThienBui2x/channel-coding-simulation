import { UI, Type, currTraceKey, currTrace, dataCache } from './home-config.js'
import { plotSingleData, updateCurrPlot } from './home-plot.js'
import { isInfoAvailable } from './home-data.js'

/* ------------------- Polynomial Vector/ Degree for Extended Field -------------------- */
UI.extFieldBox.addEventListener("change", (e) => {
    if (e.target.checked) {
        UI.polyButton.disabled = false;

        UI.polyDegBox.disabled = false;
        UI.polyVecBox.disabled = false;
    } else {
        UI.polyButton.disabled = true;

        UI.polyDegBox.checked = false;
        UI.polyVecBox.checked = false;

        UI.polyDegBox.disabled = true;
        UI.polyVecBox.disabled = true;
        UI.polyDeg.disabled = true;
        UI.polyVec.disabled = true;
    }
});
UI.polyDegBox.addEventListener("change", () => {
    if (UI.polyDegBox.checked) {
        UI.polyVecBox.checked = false;

        UI.polyDeg.disabled = false;
        UI.polyVec.disabled = true;
    }
});
UI.polyVecBox.addEventListener("change", () => {
    if (UI.polyVecBox.checked) {
        UI.polyDegBox.checked = false;

        UI.polyDeg.disabled = true;
        UI.polyVec.disabled = false;
    }
});
/* ----------------- End of Polynomial Vector/ Degree for Extended Field --------------- */

/* ----------------------------- Erasure Support Selection ----------------------------- */
UI.erasureBox.addEventListener("change", (e) => {
    UI.erasureStop.disabled = !e.target.checked;
    UI.erasureStep.disabled = !e.target.checked;
});
/* ------------------------ End of Erasure Support Selection --------------------------- */

/* --------------------- Channel Coding with Parameters Selection ---------------------- */
UI.code.addEventListener("change", function () {
    const value = this.value;

    /* Hide all code sections */
    Object.values(UI.singleCodeSection).forEach(sec => sec.style.display = "none");
    UI.codeSections.style.display = "none";
    UI.decSections.style.display = "none";

    /* Show selected section */
    if (UI.singleCodeSection[value]) {
        UI.singleCodeSection[value].style.display = "block";
    }
    /* Show shared code-fields */
    UI.codeSections.style.display = "block";
    UI.decSections.style.display = "block";

    /* Other checkboxes availability */
    if (UI.code.value === "RM" || UI.code.value === "CC" || 
        UI.code.value === "Alt" || UI.code.value === "BCH" || 
        UI.code.value === "Gop") {
        UI.systematicLabel.setAttribute("line1", "This code doesn't have standard-form");
        UI.systematicBox.disabled = true;
    } else {
        UI.systematicLabel.setAttribute("line1", "");
        UI.systematicBox.disabled = false;
    }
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
    const GolayOption = [...UI.code.options].find(opt => opt.value === "Gol");
    GolayOption.disabled = !enableGolay;
}
UI.field.addEventListener("change", updateConstraintsForGolayCode);
UI.extFieldBox.addEventListener("change", updateConstraintsForGolayCode);
/* ----------------------- End of Showing Option for Golay Code ------------------------ */

/* --------------------- Showing Option for Reed-Muller Code --------------------------- */
function updateConstraintsForReedMullerCode() {
    const fieldVal = parseInt(UI.field.value);
    const isBinary = (fieldVal === 2);
    const isExtFieldDisabled = (UI.extFieldBox.checked === false);
    const enableRM = isBinary && isExtFieldDisabled;

    // RM Code Visibility
    const RMOption = [...UI.code.options].find(opt => opt.value === "RM");
    RMOption.disabled = !enableRM;
}
UI.field.addEventListener("change", updateConstraintsForReedMullerCode);
UI.extFieldBox.addEventListener("change", updateConstraintsForReedMullerCode);
/* -------------------- End of Showing Option for Reed-Muller Code --------------------- */

/* ----------------------- Showing Option for Compound Code ---------------------------- */
UI.compoundBox.addEventListener("change", (e) => {
    if (e.target.checked) {
        UI.compoundSection.style.display = "block";
        
        /* Standard-form & Duality availability */
        UI.systematicBox.checked = false;
        UI.systematicBox.disabled = true;
        UI.dualBox.checked = false;
        UI.dualBox.disabled = true;
        UI.dualLabel.setAttribute("line1", "This code doesn't have standard-form");

        /* Code Info availability */
        UI.genButton.disabled = true;
        UI.genLabel.setAttribute("line1", "This feature is unavailable for compound code");
    }        
    else {
        UI.compoundSection.style.display = "none";
        UI.compoundCode.value = "";

        /* Reset parameters for Product code */
        UI.Prod_dec_params.style.display = "none";

        /* Standard-form & Duality availability */
        UI.systematicBox.disabled = false;
        UI.dualBox.disabled = false;  
        UI.dualLabel.setAttribute("line1", "");

        /* Code Info availability */
        UI.genButton.disabled = false;
        UI.genLabel.setAttribute("line1", "Only accept parameters from webpage");              
    }
});

let drag = null;
const overZone = (x, y) => {
    const r = UI.compDropZone.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
};
// --- 1. DOWN: start tracking (listeners on document only while dragging) ---
function onDown(e) {
    if (e.button !== 0) return;
    const opt = e.target.closest('option');
    if (!opt) return;
    drag = { opt, x: e.clientX, y: e.clientY, ghost: null };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', onCancel);
}
// --- 2. MOVE: show ghost, highlight zone ---
function onMove(e) {
    if (!drag) return;
    if (e.buttons === 0) return endDrag();   // missed the pointerup, so clean up

    if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'drag-ghost';
        drag.ghost.textContent = drag.opt.textContent;
        document.body.appendChild(drag.ghost);
    }
    drag.ghost.style.left = e.clientX + 12 + 'px';
    drag.ghost.style.top  = e.clientY + 12 + 'px';
    UI.compDropZone.classList.toggle('over', overZone(e.clientX, e.clientY));
}
// --- 3. UP: drop inside the zone = add chip, anywhere else = discard ---
function onUp(e) {
    if (drag && drag.ghost && overZone(e.clientX, e.clientY)) {
        addChip(drag.opt.value);
    }
    endDrag();
}
// --- 4. CANCEL / Escape / window blur ---
function onCancel() { endDrag(); }
function onKey(e)   { if (e.key === 'Escape') endDrag(); }

function endDrag() {
    if (drag && drag.ghost) drag.ghost.remove();
    UI.compDropZone.classList.remove('over');
    drag = null;

    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('blur', onCancel);
}

// --- wiring: only pointerdown stays on the select ---
UI.compsData.addEventListener('pointerdown', onDown);
UI.compsData.addEventListener('dragstart', e => e.preventDefault());  // block browser's native drag

// --- drop: create "Code A", "Code B", ... ---
function addChip(key) {
    if (!UI.compDropZone.querySelector('.chip')) UI.compDropZone.textContent = '';
    UI.compDropZone.classList.add('has-items');

    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.key = key;

    const label = document.createElement('span');
    label.textContent = key;            // safe: shows "Ham<F2> (PolyVec 0)..." literally

    const x = document.createElement('span');
    x.className = 'x';
    x.title = 'Remove';
    x.textContent = '×';

    chip.append(label, x);
    UI.compDropZone.appendChild(chip);
}

// --- remove: ONE handler for all chips ---
UI.compDropZone.addEventListener('click', e => {
    if (!e.target.classList.contains('x')) return;
    e.target.closest('.chip').remove();
    if (!UI.compDropZone.querySelector('.chip')) {
        UI.compDropZone.classList.remove('has-items');
        UI.compDropZone.textContent = 'Drop components here';
    }
});
/* -------------------- End of Showing Option for Compound Code ------------------------ */

/* --------------------------- Showing Option for Decoding ----------------------------- */
function updateDecodingOptions() {
    let decodeOptions = {};
    for (const decKey of Object.keys(Type.decoding)) {
        decodeOptions[decKey] = UI.decode.querySelector(`option[value="${decKey}"]`);
    }
    if (UI.code.value === "RM") {
        decodeOptions["RM_dec"].disabled = (UI.channelType.value === "soft");
    } else {
        decodeOptions["RM_dec"].disabled = true;
    }
    if (UI.code.value === "GRS" || UI.code.value === "Alt") {
        decodeOptions["GSA_list_dec"].disabled = (UI.channelType.value === "soft");
        decodeOptions["KVA_list_dec"].disabled = (UI.channelType.value === "hard");   
    } else {
        decodeOptions["GSA_list_dec"].disabled = true;
        decodeOptions["KVA_list_dec"].disabled = true;
    }
    if (UI.code.value === "CC") {
        decodeOptions["VI_list_dec"].disabled = (UI.channelType.value === "soft");
    }  else {
        decodeOptions["VI_list_dec"].disabled = true;
    }
    if (UI.compoundCode.value === "Prod") {
        UI.Prod_dec_params.style.display = "block";
    } else {
        UI.Prod_dec_params.style.display = "none";
    }
    if (UI.typeRunning.value === "calc") { 
        decodeOptions["ML_dec"].disabled = false;
        decodeOptions["BD_dec"].disabled = false;
        decodeOptions["ss_MAP_dec"].disabled = true;
        decodeOptions["RM_dec"].disabled = true; 
        decodeOptions["BP_dec"].disabled = true;
        decodeOptions["LC_OS_dec"].disabled = true;
        decodeOptions["VI_list_dec"].disabled = true;
        decodeOptions["GSA_list_dec"].disabled = true;
        decodeOptions["KVA_list_dec"].disabled = true;        
        UI.channelType.value = "";
        UI.channelType.disabled = true;
    } else {
        if (UI.channelType.value === "") {
            decodeOptions["ML_dec"].disabled = true;
            decodeOptions["BD_dec"].disabled = true;
            decodeOptions["ss_MAP_dec"].disabled = true; 
            decodeOptions["RM_dec"].disabled = true; 
            decodeOptions["BP_dec"].disabled = true; 
            decodeOptions["LC_OS_dec"].disabled = true; 
            decodeOptions["VI_list_dec"].disabled = true;
            decodeOptions["GSA_list_dec"].disabled = true;
            decodeOptions["KVA_list_dec"].disabled = true;                                    
        } else {
            decodeOptions["ML_dec"].disabled = false;
            decodeOptions["BD_dec"].disabled = (UI.channelType.value === "soft");
            decodeOptions["ss_MAP_dec"].disabled = (UI.channelType.value === "hard");
            decodeOptions["BP_dec"].disabled = (UI.channelType.value === "hard");
            decodeOptions["LC_OS_dec"].disabled = (UI.channelType.value === "hard");

            /* No Erasure for soft-decision (clear box if needed) */
            UI.erasureBox.disabled = (UI.channelType.value === "soft");
            if (UI.channelType.value === "soft") UI.erasureBox.checked = false;
        }
        UI.channelType.disabled = false;
    }
    /* Reset decoding selection if currently disabled */
    for (const key in decodeOptions) {
        if (decodeOptions[key].disabled && UI.decode.value === key) {
            UI.decode.value = "";
        }
    }
    /* Showing parameters for LC-OS Decoding */
    if (UI.decode.value === "LC_OS_dec") UI.lc_osd_params.style.display = "block";
    else UI.lc_osd_params.style.display = "none";
    /* Showing parameters for GSA List Decoding */
    if (UI.decode.value === "GSA_list_dec") UI.GSA_params.style.display = "block";
    else UI.GSA_params.style.display = "none";
    /* Showing parameters for KVA List Decoding */
    if (UI.decode.value === "KVA_list_dec") UI.KVA_params.style.display = "block";
    else UI.KVA_params.style.display = "none";   
}
UI.code.addEventListener("change", updateDecodingOptions);
UI.compoundCode.addEventListener("change", updateDecodingOptions);
UI.channelType.addEventListener("change", updateDecodingOptions);
UI.decode.addEventListener("change", updateDecodingOptions);
UI.typeRunning.addEventListener("change", updateDecodingOptions);
/* ----------------------- End of Showing Option for Decoding -------------------------- */

/* ------------------------ Calculate t_max for GSA Decoding --------------------------- */
function N_delta (d, s) {
    return (d+1 - s/2*Math.floor(d/s))*(Math.floor(d/s) + 1);
}
function updateNewDecodingRadius() {
    /* This action occurs before the parseToConfig function */
    UI.tmaxOut.textContent = "";
    UI.GSA.tmax.value = "";
    UI.GSA.tmax.style.backgroundColor = "#e0e0e0";
    let q = parseInt(UI.field.value);
    if (UI.extFieldBox.checked) { /* Extended-field */
        q = q ** parseInt(UI.polyDeg.value);
    }
    const n = q - 1;
    const k = parseInt(UI.param["GRS"].value);
    const m = parseInt(UI.GSA.mul.value);
    const numEqs = n*m*(m+1)/2;
    console.log("q,n,k,m,numEqs: ", q,n,k,m,numEqs);
    const deltaMax = Math.ceil(Math.sqrt(2*(k-1)*numEqs)) + 10;
    let delta = 1;
    for(; delta <= deltaMax;) {
        delta = delta + 1;
        if (numEqs > N_delta(delta-1,k-1) && numEqs < N_delta(delta,k-1)) break;
    }
    if (delta > deltaMax) {
        UI.tmaxOut.textContent = "Cannot calculate new t-max";
        UI.GSA.tmax.style.backgroundColor = "#ffe6e6";
    }
    else {
        UI.GSA.tmax.value = n - (Math.floor(delta/m)+1); 
        UI.GSA.tmax.style.backgroundColor = "#e6ffe6"; 
    }  
}
UI.GSA.mul.addEventListener("input", updateNewDecodingRadius);
/* -------------------- End of Calculate t_max for GSA Decoding ------------------------ */

/* ----------------------- Further Description for Running Type  ----------------------- */
function updateRunTypeDescription () {
    if (UI.typeRunning.value === "sim") {
        UI.typeRunLabel.setAttribute("line1", "Simulation: Acquire data points from simulation");
        UI.typeRunLabel.setAttribute("line2", "Calculation: Acquire data points from closed-form formular");  
    }
    else {
        UI.typeRunLabel.setAttribute("line1", "ML-dec returns Bhattacharyya bounds");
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
    const state = {};
    for (const [key, box] of Object.entries(UI.plotCheckBoxes)) {
        state[key] = box.checked;
    }
    return state;
}
UI.showButton.addEventListener("click", () => {
    if (UI.showSections.style.display === "none") 
        UI.showSections.style.display = "block";
    else    
        UI.showSections.style.display = "none";
});
for (const [key, box] of Object.entries(UI.plotCheckBoxes)) {
    box.addEventListener("change", () => {
        updateCurrPlot(getPlottingCheckBoxStates());

        /* Uncoded Bit-Error is only applicable  when Bit-Error is selected */
        if (key === "bitErr") UI.plotCheckBoxes.uncoded.disabled = !box.checked;
        /* Shannon Limit is only applicable  when Word-Total-Error is selected */
        if (key === "wordTot") {
            UI.plotCheckBoxes.wordErr.disabled = !box.checked;
            UI.plotCheckBoxes.wordFail.disabled = !box.checked;
            UI.plotCheckBoxes.Shannon.disabled = !box.checked;
        }
    })
}

function updateErasureIndex (pxIdx) {
    console.log("Plot px idx = ", pxIdx);
    UI.erasureOut.value = dataCache[currTraceKey.value].perrArr[pxIdx].px.toFixed(3);
    plotSingleData(dataCache[currTraceKey.value], pxIdx);   
}
UI.erasureSlider.addEventListener("input", () => {
    updateErasureIndex(parseInt(UI.erasureSlider.value));
});   
/* ------------------------ End of Plotting Show-Data Customization  ------------------- */