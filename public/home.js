/* ================================================================================== *
 *  home.js - Main controller of the web front-end                                    *
 *                                                                                    *
 *  Structure:                                                                        *
 *    1. Imports                                                                      *
 *    2. Global state                                                                 *
 *    3. Page lifecycle ("DOMContentLoaded")                                          *
 *    PART I   - Form behaviour: options shown / enabled depending on user input      *
 *    PART II  - Action handlers: buttons, file inputs, cache (registered on "load")  *
 *    PART III - Web Workers and worker messages                                      *
 *    PART IV  - Simulation timeout pop-up                                            *
 *    PART V   - Miscellaneous helpers                                                *
 * ================================================================================== */

/* ---------------------------------- 1. Imports ---------------------------------- */
import { UI, Config, ExpConfig, Type, dataCache, currTraceKey } from './home-config.js'
import { plotSingleData, plotMultipleData, updateCurrPlot, getPlottingCheckBoxStates } from './home-plot.js'
import { parseToConfig, parseMatrixFile, parseJSONSettingFile } from './home-data.js'
import { isDataAvailable, getDataNew, parseTexDataFile } from './home-data.js'
import { updateCacheData, getSelectedCacheKeys, handleCacheClick, updateCodeInfo } from './home-data.js'
import { isInfoAvailable, getInfoNew } from './home-data.js'
import { addComponentData, removeComponentData, combineComponentData } from './home-data.js'
import { exportCacheDataToPGF } from './home-data.js'
import { exportCppCode } from './home-codegen.js'
import { generateLUTFile } from './home-lut.js'
import { downloadBlob } from './home-utils.js'

/* -------------------------------- 2. Global state -------------------------------- */
/* Web Workers */
let fieldInfoWorker = createWorker();
let genInfoWorker = createWorker();
let simRunWorker = createWorker();

/* QR Code feature */
let qrVisible = false;   /* is the QR box currently shown? */
let qrExists  = false;   /* has a QR been generated yet? */

/* Timeout pop-up feature */
let timerID = null;
let simRunning = false;

/* ------------------------------ 3. Page lifecycle -------------------------------- */
/* "DOMContentLoaded" - takes place just right after the HTML is parsed */
window.addEventListener("DOMContentLoaded", async () => {
    /* Initial state: nothing to show, down arrow, box hidden */
    setQrVisible(false);

    /* Load SERVER web-link - depending on different physical machine */
    await loadStaticConfig();

    /* Parsing Base64-encoded using 'cfg' keyword */
    const params = new URLSearchParams(window.location.search);
    const cfgParam = params.get("cfg");
    if (cfgParam) {
        try {
            /* Convert to JSON string from URL query parameter */
            parseJSONSettingFile(decodeCfg(cfgParam));
        } catch (err) {
            console.error("Cannot parse 'cfg' parameter:", err);
            UI.errOut.textContent = "Invalid shared configuration link";
        }
    }
});

/* ================================================================================== *
 *  PART I - FORM BEHAVIOUR                                                           *
 *  (options shown / enabled depending on the user's selections)                      *
 * ================================================================================== */

/* ------------------- Polynomial Vector/ Degree for Extended Field -------------------- */
UI.extFieldBox.addEventListener("change", (e) => {
    if (e.target.checked) {
        UI.polyButton.disabled = false;

        UI.polyDegBox.disabled = false;
        UI.polyVecBox.disabled = false;
        UI.polyDegBox.checked = true;       // default
        UI.polyDeg.disabled = false;        // default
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

/* --------------------- Channel Coding with Parameters Selection ---------------------- */
UI.code.addEventListener("change", function () {
    const value = this.value;

    /* Hide all code sections */
    Object.values(UI.singleCodeSection).forEach(sec => sec.style.display = "none");
    UI.codeSections.style.display = "none";
    UI.decSections.style.display = "none";

    /* Reset check statuses */
    UI.systematicBox.checked = false;
    UI.dualBox.checked = false;

    /* Show selected section */
    if (UI.singleCodeSection[value]) {
        UI.singleCodeSection[value].style.display = "block";
        /* Show shared code-fields */
        UI.codeSections.style.display = "block";
        UI.decSections.style.display = "block";        
    }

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

/* -------------------- Showing Option for Stretch/Shrink Code ------------------------- */
function updateModOptions() {
    /* Hide all code sections */
    Object.values(UI.modSections).forEach(sec => sec.style.display = "none");
    if (UI.mod.value === "Idle") return;
    if (UI.mod.value === "Extend") {
        UI.modSections.extend.style.display = "block";
        if(UI.extendModBox.checked === false) {
            UI.modSections.pos0.style.display = "block";
            UI.modSections.vec.style.display = "block";
        }
    }
    if (UI.mod.value === "Augment" || UI.mod.value === "Lengthen")  {
        UI.modSections.pos0.style.display = "block";
        UI.modSections.vec.style.display = "block";        
    }
    if (UI.mod.value === "Puncture" || UI.mod.value === "Expurgate")  {
        UI.modSections.pos0.style.display = "block";      
    } 
    if (UI.mod.value === "Shorten") {
        UI.modSections.pos0.style.display = "block";
        UI.modSections.pos1.style.display = "block";
    }   
}
UI.mod.addEventListener("change", updateModOptions);  
UI.extendModBox.addEventListener("change", updateModOptions);  
/* ---------------- End of Showing Option for Stretch/Shrink Code ---------------------- */

/* ----------------------- Showing Option for Compound Code ---------------------------- */
UI.compoundBox.addEventListener("change", (e) => {
    if (e.target.checked) {
        UI.compoundSection.style.display = "block";
        
        /* Standard-form & Duality availability */
        UI.systematicBox.checked = false;
        UI.systematicBox.disabled = true;
        UI.systematicLabel.setAttribute("line1", "Not available for compound code");
        UI.dualBox.checked = false;
        UI.dualBox.disabled = true;
        UI.dualLabel.setAttribute("line1", "Not available for compound code");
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

/* Drag & drop of cached components into the compound-code drop zone */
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
    if (UI.code.value === "Gop") {
        decodeOptions["Pat_dec"].disabled = (UI.channelType.value === "soft");
    } else {
        decodeOptions["Pat_dec"].disabled = true;
    }
    if (UI.compoundCode.value === "Prod") {
        UI.Prod_dec_params.style.display = "block";
    } else {
        UI.Prod_dec_params.style.display = "none";
    }
    if (UI.typeRunning.value === "calc") { 
        decodeOptions["ML_dec"].disabled = false;
        /* ML-dec = Bhattacharyya bound (erasure OK), BD-dec = closed-form P_word (no erasure) */
        UI.erasureBox.disabled = false;
        decodeOptions["BD_dec"].disabled = UI.erasureBox.checked;
        decodeOptions["ss_MAP_dec"].disabled = true;
        decodeOptions["RM_dec"].disabled = true; 
        decodeOptions["BP_dec"].disabled = true;
        decodeOptions["LC_OS_dec"].disabled = true;
        decodeOptions["VI_list_dec"].disabled = true;
        decodeOptions["GSA_list_dec"].disabled = true;
        decodeOptions["KVA_list_dec"].disabled = true;  
        decodeOptions["Pat_dec"].disabled = true;         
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
            decodeOptions["Pat_dec"].disabled = true;                                      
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
UI.erasureBox.addEventListener("change", updateDecodingOptions);
/* ----------------------- End of Showing Option for Decoding -------------------------- */

/* ------------------------ Calculate t_max for GSA Decoding --------------------------- */
function getCodeInfos(text) {    
    UI.GSA.tmax.value = "";
    UI.tmaxOut.textContent = "";
    UI.GSA.tmax.style.backgroundColor = "#e0e0e0"; 

    /* Assertion for relation between m and l */
    const m = parseInt(UI.GSA.mul.value);
    const l = parseInt(UI.GSA.size.value); 

    /* This action occurs before the parseToConfig function 
     * -> Manually acqure q, n and k values from webpage */
    let q = parseInt(UI.field.value);
    if (UI.extFieldBox.checked) { /* Extended-field */
        q = q ** parseInt(UI.polyDeg.value);
    }
    const n = q - 1;
    const k = parseInt(UI.param["GRS"].value);
    console.log("GSA -", text, " n =", n, " k =", k, " m =", m, " l =", l);
    return {n, k, m, l};
}

function N_delta(delta, w) {
    const l = Math.floor(delta / w);
    return ((l + 1) * (2 * (delta + 1) - w * l)) / 2;   // (l+1)(delta+1 - w*l/2)
}
function findDeltaMax(n, k, m) {
    const E = n * m * (m + 1) / 2;
    // candidate from Exercise 313(a), usable only if its own square >= k
    const cand2 = Math.ceil(Math.sqrt(2 * (k - 1) * E + 1));
    if (k > 1 && cand2 * cand2 >= k) return cand2;
    // otherwise Exercise 313(b), always valid
    return Math.ceil(Math.sqrt(2 * k * E));
}
function HuffmannDerivation(text) {
    const {n, k, m, l} = getCodeInfos(text);
    const w = k - 1;                         // N_delta uses weight k-1
    const E = n * m * (m + 1) / 2;
    const deltaMax = findDeltaMax(n, k, m);
    let delta = 0;
    while (delta <= deltaMax && N_delta(delta, w) <= E) delta++;
    const t = Math.floor(delta / m) + 1;

    /* Display new decoding radius */
    UI.GSA.tmax.value = n - t; 
    UI.GSA.tmax.style.backgroundColor = "#e6ffe6";
    
    /* Calculate bounds for list-size */
    const l_sat = Math.floor(delta/w);
    const l_min = (m == 1) ? 1 : Math.ceil(delta/t) + 1;
    
    /* Update new suitable list-size (if needed) */
    if (l >= l_min && l <= l_sat) return;
    else UI.GSA.size.value = l_min;
    return;
}
UI.GSA.mul.addEventListener("input", () => HuffmannDerivation("Huffmann"));

function newDecRadius(n, k, r, l) {
    /* Calculation nummerator & denominator avoids JS number format issue! */
    const numerator = 2*r*n*(l + 1) - r*n*(r + 1) - l*(l + 1)*(k - 1);
    const denominator = 2* r*n*(l + 1);
    const theta = numerator / denominator;  
    return Math.ceil(n*theta) - 1;
}
function RonRothDerivation(text) {
    const {n, k, m, l} = getCodeInfos(text);
    let t_max = -1000000;
    let m_list = [];
    for (let r = 1; r <= l; r++) {
        const t_temp = newDecRadius(n, k, r, l);
        if (t_temp > t_max) {
            t_max = t_temp;
            m_list = [];
        }
        if (t_temp == t_max) m_list.push(r);
    }
    /* Take the smallest (1st) value if not in the list */
    if (!m_list.includes(m)) UI.GSA.mul.value = m_list[0];

    /* Display new decoding radius */
    UI.GSA.tmax.value = t_max; 
    UI.GSA.tmax.style.backgroundColor = "#e6ffe6";
}
UI.GSA.size.addEventListener("input", () => RonRothDerivation("Ron Roth"));

/* In case field (n) and dimension (k) are changed, use RonRoth method */
UI.GSA.reload.addEventListener("click", () => RonRothDerivation("Reload"));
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

/* ----------------------------- Erasure Support Selection ----------------------------- */
UI.erasureBox.addEventListener("change", (e) => {
    UI.erasureStop.disabled = !e.target.checked;
    UI.erasureStep.disabled = !e.target.checked;
});
/* ------------------------ End of Erasure Support Selection --------------------------- */

/* -------------------------- Plotting Show-Data Customization  ------------------------ */
UI.showButton.addEventListener("click", () => {
    if (UI.showSections.style.display === "none") 
        UI.showSections.style.display = "block";
    else    
        UI.showSections.style.display = "none";
});
Object.values(UI.plotCheckBoxes).forEach(box =>
    box.addEventListener("change", () => updateCurrPlot(getPlottingCheckBoxStates()))
);

function updateErasureIndex (pxIdx) {
    console.log("Plot px idx = ", pxIdx);
    UI.erasureOut.value = dataCache[currTraceKey.value].perrArr[pxIdx].px.toFixed(3);
    plotSingleData(dataCache[currTraceKey.value], pxIdx);   
}
UI.erasureSlider.addEventListener("input", () => {
    updateErasureIndex(parseInt(UI.erasureSlider.value));
});   
/* ------------------------ End of Plotting Show-Data Customization  ------------------- */

/* ================================================================================== *
 *  PART II - ACTION HANDLERS                                                         *
 *  "load" - takes place later when everything is loaded (image, Plotly,...)          *
 * ================================================================================== */
window.addEventListener("load", () => {

    /* ------------------------ Field / polynomial calculations ----------------------- */
    UI.polyButton.addEventListener("click", async () => {
        UI.polyOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("POLY_CALC_EVENT") === 0) return;
        /* Avoid multiple Runs */
        UI.polyButton.disabled = true;
        UI.polyOut.textContent = "Calculating...";
        fieldInfoWorker.postMessage({
            type: "POLY_CALC_EVENT",
            isPolyDegBoxChecked : UI.polyDegBox.checked,
            isPolyVecDecChecked : UI.polyVecBox.checked,
            Config: Config
        });
    });
    UI.expLutButton.addEventListener("click", async () => {
        UI.errOut.textContent = "";

        if(parseToConfig("LUT_TABLE_EXP_EVENT") === 0) return;
        /* Avoid multiple Runs */
        UI.expLutButton.disabled = true;
        fieldInfoWorker.postMessage({
            type: "LUT_TABLE_EXP_EVENT",
            Config: Config
        });
    });    

    /* ------------------------------ Code information -------------------------------- */
    UI.genButton.addEventListener("click", async () => {  
        UI.genOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("GEN_INFO_EVENT") === 0) return;

        /* Avoid multiple Runs */
        UI.genButton.disabled = true;        

        const infoCache = isInfoAvailable("default");
        if (infoCache) {
            UI.matHash.value = infoCache.hash;
            UI.codeOut.textContent = infoCache.data;
            UI.genButton.disabled = false;
            UI.genOut.textContent = "Done ✔";    
            return;
        }

        UI.genOut.textContent = "Generating...";

        genInfoWorker.postMessage({
            type: "GEN_INFO_EVENT",
            Config: Config
        });
    });       
    UI.matrixFile.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const text = await file.text();
        e.target.value = "";    /* allow selecting the same file again */
        parseMatrixFile(text);

        if (Config.code.matrix.type === "G") {
            UI.GMatBox.checked = true;
            UI.HMatBox.checked = false;
        }
        else if (Config.code.matrix.type === "H") {
            UI.HMatBox.checked = true;
            UI.GMatBox.checked = false;
        }
        UI.matrix.value = Config.code.matrix.value;
    });
    UI.constructButton.addEventListener("click", async () => { 
        UI.errOut.textContent = "";

        if(parseToConfig("RUN_EVENT") === 0) return;

        const fileName = `${UI.code.value}Code.cpp`;
        const cppFile = exportCppCode();
        const blob = new Blob([cppFile], { type: "text/plain" }); 
        downloadBlob(blob, fileName);        
    });

    /* ------------------------------- Compound code ---------------------------------- */
    UI.addCompButton.addEventListener("click", async () => {
        UI.errOut.textContent = "";
        if(parseToConfig("GEN_INFO_EVENT") === 0) return;
        addComponentData(null, Config); /* Key is get inside */
    });  
    UI.rmvCompButton.addEventListener("click", async () => {
        UI.errOut.textContent = "";
        removeComponentData();
    });  
    UI.combineButton.addEventListener("click", async () => {
        UI.errOut.textContent = "";
        if (combineComponentData() === 0) return;
        else UI.compoundOut.textContent = "Combined successfully -> Please hit 'Plot' button to generate data";
        return;
    }); 

    /* ------------------------ Simulation run / abort -------------------------------- */
    UI.runButton.addEventListener("click", async () => {        
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.compoundOut.textContent = "";
        UI.genOut.textContent = "";
        UI.matHash.value = "xxxxxxxxx";
        UI.codeOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("RUN_EVENT") === 0) return;

        /* Avoid multiple Runs */
        UI.runButton.disabled = true;        

        const simKey = isDataAvailable();  
        if (simKey) {
            /* Print out Code Info if available */
            updateCodeInfo(simKey);
            /* Enable (if not) Erasure selection (slider) */
            const lenPerr = dataCache[simKey].lenPerr;
            if (lenPerr > 1) {  /* Enable Erasure */
                UI.erasureOut.value       = 0.0;
                UI.erasureSlider.value    = 0;
                UI.erasureSlider.max      = lenPerr - 1;                        
                UI.erasureSlider.disabled = false; 
            } else UI.erasureSlider.disabled = true;                          
            currTraceKey.value = simKey;    
            plotSingleData(dataCache[simKey], 0);
            updateCacheData();   
            UI.runButton.disabled = false;
            UI.runOut.textContent = "Done ✔";
            return;
        } 
        
        UI.runOut.textContent = "Plotting ...";
        startTimer();
        simRunning = true;
        simRunWorker.postMessage({
            type: "RUN_EVENT",
            Config: Config
        });            
    });
    UI.abortButton.addEventListener("click", async () => {

        stopTimer();   /* simulation is aborted -> no more timeout pop-up */
        genInfoWorker.terminate();
        genInfoWorker = createWorker();
        simRunWorker.terminate();
        simRunWorker = createWorker();        

        UI.runOut.textContent = "Aborted current simulation and info generation";
        UI.genButton.disabled = false;
        UI.runButton.disabled = false;
    });

    /* --------------------------- Data cache & plotting ------------------------------ */
    UI.cacheData.addEventListener("click", e => {
        UI.errOut.textContent = "";
        handleCacheClick(e);                       // update selection first

        /* Could return multiple keys from cached table */
        const simKeys = getSelectedCacheKeys();    // click order
        /* Display the last picked row */
        if (simKeys.length > 0) updateCodeInfo(simKeys.at(-1));
    }); 
    UI.plotButton.addEventListener("click", async () => {
        UI.errOut.textContent = "";
        // const keys = Array.from(UI.cacheData.selectedOptions).map(opt => opt.value);
        const keys = getSelectedCacheKeys();
        if(keys.length === 0) return;
        else {
            /* Single data simulation support erasure */
            if(keys.length === 1) {
                const lenPerr = dataCache[keys[0]].lenPerr;
                if (lenPerr > 1) {  /* Enable Erasure */
                    UI.erasureOut.value       = 0.0;
                    UI.erasureSlider.value    = 0;
                    UI.erasureSlider.max      = lenPerr - 1;                        
                    UI.erasureSlider.disabled = false; 
                } else UI.erasureSlider.disabled = true; 
                currTraceKey.value = keys[0];  
                plotSingleData(dataCache[keys[0]], 0);
            } 
            else {  /* Multiple data NOT support erasure */
                /* Enable (if not) Erasure selection (slider) */
                UI.erasureSlider.disabled = true;
                plotMultipleData(keys);
            }
        } 
    }); 
    UI.delCacheButton.addEventListener("click", () => {
        UI.errOut.textContent = "";
        /* Avoid accessing undefined (deleted) data */
        UI.erasureSlider.disabled = true;   
        const keys = getSelectedCacheKeys()
        if(keys.length === 0) return;
        keys.forEach(key => delete dataCache[key]);
        updateCacheData();   // rebuild the list from dataCache        
    });

    /* ------------------------------ Data import / export ---------------------------- */
    UI.expDataButton.addEventListener("click", async () => {
        UI.fileOut.textContent = "";
        UI.errOut.textContent = "";

        const fileName = UI.fileName.value;
        /* Assertion for name file */
        if (!fileName.endsWith(".tex")) {
            UI.fileOut.textContent = "Please rename with format .tex";
            return;
        }
        const { graph, layout } = exportCacheDataToPGF(UI.expDataLayoutBox.checked);
        if (graph === ``) return;
        if (UI.expDataLayoutBox.checked) {
            const zip = new JSZip();
            zip.file("graph.tex", graph);
            zip.file("pgf_layout.tex", layout);
            const zipBlob = await zip.generateAsync({ type: "blob" });
            downloadBlob(zipBlob, fileName.replace(".tex", ".zip"));
        } else {
            downloadBlob(new Blob([graph], { type: "text/plain" }), fileName);
        }        
    });      
    UI.impDataFile.addEventListener("change", async (e) => {
        UI.errOut.textContent = "";
        const file = e.target.files[0];
        if (!file) return;

        const text = await file.text();
        e.target.value = "";    /* allow selecting the same file again */

        const imported = parseTexDataFile(text);
        if (!imported) {
            UI.runOut.textContent = "Cannot read the .tex file format";
            return;
        }
        const key = imported.simKey;
        dataCache[key] = structuredClone(imported);
        if (imported.lenPerr > 1) {
            UI.erasureOut.value       = 0.0;
            UI.erasureSlider.value    = 0;
            UI.erasureSlider.max      = imported.lenPerr - 1;
            UI.erasureSlider.disabled = false;
        } else UI.erasureSlider.disabled = true;

        currTraceKey.value = key;

        plotSingleData(imported, 0);
        updateCacheData();
    });

    /* ----------------------- Settings import / export / share ----------------------- */
    UI.expCfgButton.addEventListener("click", async () => { 
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("RUN_EVENT") === 0) return;

        /* Convert to JSON with default dump format (null) & 4-spaces indentation */
        const shareURL = buildShareURL();
        ExpConfig.shareURL = shareURL;
        const jsonText = JSON.stringify(ExpConfig, null, 4);
        const blob = new Blob([jsonText], { type: "text/plain" }); 
        downloadBlob(blob, "Settings.json");  
    });
    UI.impCfgFile.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        /* Convert to JSON string from JSON file */
        const text = await file.text();
        e.target.value = "";    /* allow selecting the same file again */
        parseJSONSettingFile(text);  
    });
    UI.qrButton.addEventListener("click", async () => {
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.errOut.textContent = "";

        if (parseToConfig("RUN_EVENT") === 0) return;

        const shareURL = buildShareURL();

        const qr = new QRious({ value: shareURL, size: 200 });

        const img = document.createElement("img");
        img.src = qr.toDataURL();
        img.alt = "QR code for shared configuration";

        /* Overwrite instead of append */
        UI.qrBox.replaceChildren(img);

        qrExists = true;
        setQrVisible(true);
    });
    UI.qrToggle.addEventListener("click", () => {
        if (!qrExists) return;          // nothing to show yet, do nothing
        setQrVisible(!qrVisible);
    });   
});

/* ================================================================================== *
 *  PART III - WEB WORKERS                                                            *
 * ================================================================================== */
function createWorker() {
    const w = new Worker("home-services.js", { type: "module" });
    /* Pass the worker itself so handlers know where the message comes from */
    w.onmessage = (e) => handleMessage(e, w);
    w.onerror   = (e) => handleError(e, w);
    return w;
}
function handleMessage(e, worker) {
    const msg = e.data;
    if(!msg.success) {
        /* A failure of the simulation worker ends the simulation -> stop its timer */
        if (worker === simRunWorker) stopTimer();

        UI.errOut.textContent = msg.errorMsg;
        UI.polyOut.textContent = "";
        UI.genOut.textContent = "";
        UI.codeOut.textContent = "";
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.fileOut.textContent = "";

        UI.polyButton.disabled = false;
        UI.genButton.disabled = false;
        UI.runButton.disabled = false;
        UI.expLutButton.disabled = false;        
        return;
    } else {
        switch (msg.type) {
            case "POLY_VEC_CALC": {
                UI.polyVec.value = msg.polyVec;
                UI.polyOut.textContent = "Done ✔";
                UI.polyButton.disabled = false;
                break;
            }
            case "POLY_DEG_CALC": {
                UI.polyDeg.value = msg.polyDeg;
                UI.polyOut.textContent = "Done ✔";
                UI.polyButton.disabled = false;                
                break;
            }
            case "LUT_TABLE_EXP_EVENT": {
                UI.expLutButton.disabled = false;
                const q = Config.code.fieldVal;
                const lutFile = generateLUTFile(q, msg.lutTable);
                const blob = new Blob([lutFile], { type: "text/plain" }); 
                downloadBlob(blob, `GF${q}_${Config.poly.vec}_LUT_Table.vh`);             
                break;
            }
            case "GEN_INFO_EVENT": {
                UI.genOut.textContent = "Done ✔";
                UI.genButton.disabled = false;
                const codeInfo = getInfoNew(msg.wasmRaw);
                UI.matHash.value = codeInfo.hash;
                UI.codeOut.textContent = codeInfo.data;                
                break;
            }
            case "RUN_EVENT": {
                /* Only the simulation run owns the timeout timer */
                stopTimer();
                const dataNew = getDataNew (msg.wasmData);               
                plotSingleData(dataNew, 0);
                updateCacheData();   
                UI.runOut.textContent = "Done ✔";
                UI.runButton.disabled = false;
                break;
            }
            case "LOG_EVENT": {
                UI.errOut.textContent += msg.text + "\n";
                break;
            }
        }
    } 
};
function handleError(e, worker) {
    console.error("Worker error:", e.message, `${e.filename}:${e.lineno}:${e.colno}`);
    if (worker === simRunWorker) stopTimer();
    UI.runOut.textContent = "Simulation failed";
    UI.polyButton.disabled = false;
    UI.genButton.disabled = false;
    UI.runButton.disabled = false;    
    UI.expLutButton.disabled = false;
}; 

/* ================================================================================== *
 *  PART IV - SIMULATION TIMEOUT POP-UP                                               *
 * ================================================================================== */
function startTimer() {
    if (timerID != null) return;    /* Avoid multiple run */
    /* timeouts in ms */
    timerID = setTimeout(() => {
        timerID = null;     /* Timer has fired, no longer pending! */
        openTimeout();
    }, 5 * 60 * 1000);
}
function stopTimer() {
    clearTimeout(timerID);
    timerID = null;
    simRunning = false;
    UI.timeWindow.classList.add("hidden");
}
function openTimeout() {
    UI.timeWindow.classList.remove("hidden");

    UI.continueButton.onclick = () => {
        UI.timeWindow.classList.add("hidden");
        /* "Don't remind me again" checked => no more popups */
        if (!UI.timeoutBox.checked && simRunning) startTimer();
    };
    UI.cancelButton.onclick = () => {
        simRunWorker.terminate();
        simRunWorker = createWorker();

        stopTimer();

        UI.runOut.textContent = "Aborted";
        UI.polyButton.disabled = false;
        UI.runButton.disabled = false;
                
        UI.timeWindow.classList.add("hidden");  
    };
}

/* ================================================================================== *
 *  PART V - MISCELLANEOUS                                                            *
 * ================================================================================== */
function setQrVisible(visible) {
    qrVisible = visible;
    UI.qrBox.style.display = visible ? "" : "none";
    UI.qrToggle.textContent = visible ? "\u25B2" : "\u25BC";
    UI.qrToggle.title = visible ? "Hide QR code" : "Show QR code";
}
async function loadStaticConfig() {
    try {
        const res = await fetch("./static-configs.json");
        if (!res.ok) throw new Error(`static-configs.json: HTTP ${res.status}`);
        const cfg = await res.json();
        Config.SERVER = cfg.SERVER;
    } catch (err) {
        console.error("Cannot load static config:", err);
        UI.errOut.textContent = "Cannot load static-configs.json (server address unavailable)";
    }
}

/* UTF-8 safe Base64 (btoa/atob alone only accept Latin-1 characters) */
function encodeCfg(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = "";
    bytes.forEach(b => bin += String.fromCharCode(b));
    return btoa(bin);
}
function decodeCfg(b64) {
    /* Old links may carry '+' that was turned into ' ' by the URL parser */
    const bin = atob(b64.replace(/ /g, "+"));
    return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}
/* Share link: Base64 must be URL-escaped ('+', '/' and '=' are special in a query) */
function buildShareURL() {
    const encoded = encodeURIComponent(encodeCfg(JSON.stringify(ExpConfig)));
    const baseURL = window.location.href.split("?")[0]; // avoid stacking ?cfg=...?cfg=...
    return `${baseURL}?cfg=${encoded}`;
}