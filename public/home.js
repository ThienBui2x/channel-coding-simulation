/** --------------------------------------------------------------------------------- *
 *  @file home.js                                                                     *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Main controller of the Web CECCO front-end.                                *
 *  @note Form behaviour, action handlers, Web Workers, timeout                       *
 *        popup and share-link helpers. Element ids come from                         *
 *        home-config.js; do not rename without updating it.                          *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Imports                                                                      *
 *    2. Global state                                                                 *
 *    3. Page lifecycle ("DOMContentLoaded")                                          *
 *    4. Form behaviour: options shown / enabled depending on user input              *
 *    5. Action handlers: buttons, file inputs, cache (registered on "load")          *
 *    6. Web Workers and worker messages                                              *
 *    7. Simulation timeout pop-up                                                    *
 *    8. Miscellaneous helpers                                                        *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Imports                                                                        *
 * ---------------------------------------------------------------------------------- */
import { UI, Config, ExpConfig, Type } from './home-config.js'
import { POLY_MODES, CODE_SPEC, MOD_SPEC, DEC_SPEC } from './home-config.js'
import { dataCache, currTraceKey } from './home-config.js'
import { plotSingleData, plotMultipleData, updateCurrPlot } from './home-plot.js'
import { getPlottingCheckBoxStates } from './home-plot.js'
import { parseToConfig, parseMatrixFile, parseJSONSettingFile } from './home-data.js'
import { isDataAvailable, getIdDataNew, getDataNew, parseTexDataFile } from './home-data.js'
import { isInfoAvailable, getIdInfoNew, getInfoNew, updateCodeInfo } from './home-data.js'
import { updateCacheData, getSelectedCacheKeys, handleCacheClick } from './home-data.js'
import { addComponentData, removeComponentData, combineComponentData } from './home-data.js'
import { setupErasureSlider, updateDropZonePlaceholder } from './home-data.js'
import { exportCacheDataToPGF } from './home-data.js'
import { exportCppCode } from './home-codegen.js'
import { generateLUTFile } from './home-lut.js'
import { isPrime, downloadBlob, triggerChange } from './home-utils.js'

/* ---------------------------------------------------------------------------------- *
 *  2. Global state                                                                   *
 * ---------------------------------------------------------------------------------- */
/* Web Workers */
let fieldInfoWorker = createWorker();
let genInfoWorker = createWorker();
let simRunWorker = createWorker();

/* Identity for Web Workers */
let idRun = null;
let idInfo = null;

/* QR Code feature */
let qrVisible = false;   /* is the QR box currently shown? */
let qrExists  = false;   /* has a QR been generated yet? */

/* Timeout pop-up feature */
let timerID = null;
let simRunning = false;

/* ---------------------------------------------------------------------------------- *
 *  3. Page lifecycle                                                                 *
 * ---------------------------------------------------------------------------------- */
/* "DOMContentLoaded" - takes place just right after the HTML is parsed */
window.addEventListener("DOMContentLoaded", async () => {
    /* Initial state: nothing to show, down arrow, box hidden */
    setQrVisible(false);

    /* Load SERVER web-link - depending on different physical machine */
    await loadStaticConfig();

    /* Parsing shared configuration: 'cfg2' = gzip+Base64url, 'cfg' = old Base64 */
    const params = new URLSearchParams(window.location.search);
    const cfg2Param = params.get("cfg2");
    const cfgParam = params.get("cfg");
    if (cfg2Param || cfgParam) {
        try {
            parseJSONSettingFile(cfg2Param ? await decodeCfg2(cfg2Param) : decodeCfg(cfgParam));
        } catch (err) {
            console.error("Cannot parse shared configuration parameter:", err);
            UI.errOut.textContent = "Invalid shared configuration link";
        }
    }
});

/* ---------------------------------------------------------------------------------- *
 *  4. Form behaviour                                                                 *
 *  (options shown / enabled depending on the user's selections)                      *
 * ---------------------------------------------------------------------------------- */

/* --------------------------- Showing Option for Fields ---------------------------- */
/* Field values are restricted to prime numbers */
let prevVal = parseInt(UI.field.value); /* Initial state */
UI.field.addEventListener("input", (e) => {
    const currVal  = parseInt(e.target.value);

    if (currVal > prevVal) {
        // user increased value
        let n = currVal;
        while (!isPrime(n)) n++;
        e.target.value = n;
    } else if (currVal < prevVal) {
        // user decreased value
        let n = currVal;
        while (n >= 2 && !isPrime(n)) n--;
        e.target.value = Math.max(2, n);
    }
    prevVal = parseInt(e.target.value);
});

/** @brief Sync polynomial-mode controls with extension-field state. */
function updatePolyControls(chosenBox = null) {
    const ext = UI.extFieldBox.checked;

    for (const { box, input } of POLY_MODES) {
        if (!ext) box.checked = false;                              /* nothing selected */
        else if (chosenBox) box.checked = (box === chosenBox);      /* mutual exclusion */
        box.disabled = !ext;
        input.disabled = !box.checked;
    }
    /* The calculation needs the extension field AND one chosen mode */
    UI.polyButton.disabled = !POLY_MODES.some(({ box }) => box.checked);
}

/* Extension field on: degree is the default mode */
UI.extFieldBox.addEventListener("change", () => {
    updatePolyControls(UI.extFieldBox.checked ? UI.polyDegBox : null);
});
/* A mode was selected or deselected */
POLY_MODES.forEach(({ box }) => {
    box.addEventListener("change", () => updatePolyControls(box.checked ? box : null));
});
updatePolyControls();       /* initial state */
/* ------------------------ End of Showing Option for Fields ------------------------ */

/* ---------------------------- Showing Option for Codes ---------------------------- */
/** @brief Enable codes allowed for current field; reset lost selection. */
function updateCodeAvailability() {
    const q = parseInt(UI.field.value);
    const ext = UI.extFieldBox.checked;
    let selectionReset = false;

    for (const [codeKey, spec] of Object.entries(CODE_SPEC)) {
        const opt = UI.code.querySelector(`option[value="${codeKey}"]`);
        if (!opt) continue;
        opt.disabled = spec.field ? !spec.field(q, ext) : false;
        if (opt.disabled && UI.code.value === codeKey) {
            UI.code.value = "";
            selectionReset = true;
        }
    }
    /* Refresh the code sections and decoder options only if the selection was lost */
    if (selectionReset) triggerChange(UI.code);
}
UI.field.addEventListener("change", updateCodeAvailability);
UI.extFieldBox.addEventListener("change", updateCodeAvailability);

/**
 * @brief Enable standard-form/dual boxes per selected code.
 * @note Depends on the selected code AND on the compound mode,
 *       so both handlers call this one function.
 */
function updateFormBoxes() {
    const compound = UI.compoundBox.checked;
    const spec     = CODE_SPEC[UI.code.value];
    const noStdForm = spec?.noStdForm === true;
    const noDual    = spec?.noDual === true;

    let sysNote = "", dualNote = "";
    if (noStdForm) sysNote = "This code doesn't have standard-form";
    if (noDual)    dualNote = "This code doesn't have a dual code";

    UI.stdBox.disabled = noStdForm;
    if (UI.stdBox.disabled) UI.stdBox.checked = false;
    UI.stdLabel.setAttribute("line1", sysNote);

    UI.dualBox.disabled = noDual;
    if (UI.dualBox.disabled) UI.dualBox.checked = false;
    UI.dualLabel.setAttribute("line1", dualNote);
}

/** @brief Show parameter sections for selected code. */
function updateCodeSections() {
    const codeKey = UI.code.value;

    /* Hide all code sections */
    Object.values(UI.singleCodeSection).forEach(sec => sec.style.display = "none");
    UI.codeSections.style.display = "none";
    UI.decSections.style.display = "none";

    /* Reset check statuses */
    UI.stdBox.checked = false;
    UI.dualBox.checked = false;

    /* Show selected section */
    if (UI.singleCodeSection[codeKey]) {
        UI.singleCodeSection[codeKey].style.display = "block";
        /* Show shared code-fields */
        UI.codeSections.style.display = "block";
        UI.decSections.style.display = "block";
    }

    /* Standard-form & Duality availability */
    updateFormBoxes();
}
UI.code.addEventListener("change", updateCodeSections);
/* ------------------------ End of Showing Option for Codes ------------------------- */

/* -------------------------- Matrix Input for Linear Code -------------------------- */
/* Example for matrix input format */
UI.matrix.placeholder =
`1 0 1 0
0 1 1 0
1 0 0 1`;

/* Generator / parity-check boxes are mutually exclusive (both may be unchecked) */
UI.GMatBox.addEventListener("change", () => {
    if (UI.GMatBox.checked) UI.HMatBox.checked = false;
});
UI.HMatBox.addEventListener("change", () => {
    if (UI.HMatBox.checked) UI.GMatBox.checked = false;
});
/* ---------------------- End of Matrix Input for Linear Code ----------------------- */

/* --------------------- Showing Option for Stretch/Shrink Code --------------------- */
/** @brief Show modification sections for selected modification. */
function updateModOptions() {
    /* Hide all code sections */
    Object.values(UI.modSections).forEach(sec => sec.style.display = "none");

    const spec = MOD_SPEC[UI.mod.value];
    if (!spec) return;

    const keys = [...spec.show];
    if (!UI.extendModBox.checked && spec.showIfNotExtended) keys.push(...spec.showIfNotExtended);

    keys.forEach(key => UI.modSections[key].style.display = "block");
}
UI.mod.addEventListener("change", updateModOptions);
UI.extendModBox.addEventListener("change", updateModOptions);
/* ----------------- End of Showing Option for Stretch/Shrink Code ------------------ */

/* ------------------------ Showing Option for Compound Code ------------------------ */
UI.compoundBox.addEventListener("change", () => {
    const on = UI.compoundBox.checked;
    UI.compoundSection.style.display = on ? "block" : "none";

    if (!on) {
        /* Programmatic change fires no event -> trigger it (updates the decoding options) */
        UI.compoundCode.value = "";
        triggerChange(UI.compoundCode);

        /* Code Info availability */
        UI.genButton.disabled = false;
        UI.genLabel.setAttribute("line1", "Only accept parameters from webpage");
    }
    updateFormBoxes();
});

/* Drag & drop of cached components into the compound-code drop zone */
let drag = null;
/** @brief Test whether a point is inside compound drop zone. */
const overZone = (x, y) => {
    const r = UI.compDropZone.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
};
/** @brief 1. DOWN: start dragging a cached component (document listeners only while dragging). */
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
/** @brief 2. MOVE: move drag ghost and highlight drop zone. */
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
/** @brief 3. UP: drop chip inside zone, discard anywhere else. */
function onUp(e) {
    if (drag && drag.ghost && overZone(e.clientX, e.clientY)) {
        addChip(drag.opt.value);
    }
    endDrag();
}
/** @brief 4. CANCEL: cancel component drag (also Escape / window blur below). */
function onCancel() { endDrag(); }
/** @brief Cancel component drag on Escape. */
function onKey(e)   { if (e.key === 'Escape') endDrag(); }

/** @brief Remove drag ghost and drag listeners. */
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

/** @brief Add a component chip ("Code A", "Code B", ...) to drop zone. */
function addChip(key) {
    if (!UI.compDropZone.querySelector('.chip')) UI.compDropZone.textContent = '';
    UI.compDropZone.classList.add('has-items');

    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.key = key;

    const label = document.createElement('span');
    label.textContent = key;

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
    updateDropZonePlaceholder();
});
/* -------------------- End of Showing Option for Compound Code --------------------- */

/* -------------------------- Showing Option for Decoding --------------------------- */
/**
 * @brief Test whether decoder supports erasures in this mode.
 * @note In simulation only Patterson refuses erasures; in "calc" mode
 *       only the Bhattacharyya bound (ML) accepts it, not the
 *       closed-form P_word (BD).
 */
function supportsErasure(spec, isCalc, channel) {
     if (channel === "soft") return false;         /* BI-AWGN has no erasures */
    return isCalc ? spec.calcEra === true : spec.noErasure !== true;
}
/** @brief Enable/disable erasure controls. */
function setErasureAllowed(allowed) {
    UI.erasureBox.disabled = !allowed;
    if (!allowed) {
        UI.erasureBox.checked = false;
        /* Programmatic change fires no "change" event -> sync dependent fields by hand */
        UI.erasureStop.disabled = true;
        UI.erasureStep.disabled = true;
    }
}
/** @brief Test decoder availability for code/channel/mode. */
function isDecoderAvailable(spec, isCalc, channel, codeKey) {
    if (channel === "") return false;                       /* channel type not chosen yet */
    if (!spec.input.includes(channel)) return false;        /* input type, in both modes */
    if (isCalc && spec.calc !== true) return false;         /* decoder has a calc mode */

    if (spec.codes !== "all" && !spec.codes.includes(codeKey)) return false;
    if (isCalc && spec.exclude?.calc?.includes(codeKey)) return false;
    if (spec.exclude?.[channel]?.includes(codeKey)) return false;

    const q = parseInt(UI.field.value);
    if (spec.field && !spec.field(q, UI.extFieldBox.checked)) return false;
    return true;
}
/** @brief Refresh decoder, erasure and parameter panels. */
function updateDecodingOptions() {
    const isCalc   = (UI.typeRunning.value === "calc");
    const compound = UI.compoundCode.value;                 /* "" | "Prod" | "Concat" */
    const codeKey  = compound || UI.code.value;             /* compound type or single code */

    /* 1. Channel type */
    const channel = UI.channelType.value;

    /* 2. Availability of every decoder; reset the selection if it became unavailable */
    const available = {};
    for (const decKey of Object.keys(Type.decoding)) {
        available[decKey] = isDecoderAvailable(DEC_SPEC[decKey], isCalc, channel, codeKey);
        if (!available[decKey] && UI.decode.value === decKey) UI.decode.value = "";
    }

    /* 3. Erasure checkbox: only the selected decoder can forbid it */
    const selected = DEC_SPEC[UI.decode.value];             /* undefined if nothing is selected */
    setErasureAllowed(!selected || supportsErasure(selected, isCalc, channel));

    /* 4. Enable / disable the options (an active erasure checkbox excludes some decoders) */
    const erasureOn = UI.erasureBox.checked;
    for (const decKey of Object.keys(Type.decoding)) {
        const opt = UI.decode.querySelector(`option[value="${decKey}"]`);
        opt.disabled = !available[decKey] ||
                       (erasureOn && !supportsErasure(DEC_SPEC[decKey], isCalc));
    }

    /* Parameter panels */
    UI.bp_params.style.display       = (UI.decode.value === "BP_dec")       ? "block" : "none";
    UI.lc_osd_params.style.display   = (UI.decode.value === "LC_OS_dec")    ? "block" : "none";
    UI.GSA_params.style.display      = (UI.decode.value === "GSA_list_dec") ? "block" : "none";
    UI.KVA_params.style.display      = (UI.decode.value === "KVA_list_dec") ? "block" : "none";
    UI.Prod_dec_params.style.display = (compound === "Prod")                ? "block" : "none";
}
UI.code.addEventListener("change", updateDecodingOptions);
UI.compoundCode.addEventListener("change", updateDecodingOptions);
UI.channelType.addEventListener("change", updateDecodingOptions);
UI.decode.addEventListener("change", updateDecodingOptions);
UI.typeRunning.addEventListener("change", updateDecodingOptions);
UI.erasureBox.addEventListener("change", updateDecodingOptions);
UI.field.addEventListener("change", updateDecodingOptions);
UI.extFieldBox.addEventListener("change", updateDecodingOptions);
/* ----------------------- End of Showing Option for Decoding ----------------------- */

/* ------------------------ Calculate t_max for GSA Decoding ------------------------ */
/** @brief Read n, k, multiplicity and list size for GSA. */
function getCodeInfos(text) {
    UI.GSA.tmax.value = "";
    UI.tmaxOut.textContent = "";
    UI.GSA.tmax.style.backgroundColor = "#e0e0e0";

    /* This action occurs before the parseToConfig function
     * -> Manually acqure q, n and k values from webpage */
    let q = parseInt(UI.field.value);
    if (UI.extFieldBox.checked) {
        q = q ** parseInt(UI.polyDeg.value);
    }
    const n = q - 1;
    const k = parseInt(UI.param[UI.code.value].value);
    const m = parseInt(UI.GSA.mul.value);
    const l = parseInt(UI.GSA.size.value);
    console.log("GSA -", text, " n =", n, " k =", k, " m =", m, " l =", l);
    return {n, k, m, l};
}
/** @brief Count lattice points for GSA radius derivation. */
function N_delta(delta, w) {
    const l = Math.floor(delta / w);
    return ((l + 1) * (2 * (delta + 1) - w * l)) / 2;
}
/** @brief Upper bound for GSA delta search. */
function findDeltaMax(n, k, m) {
    const E = n * m * (m + 1) / 2;
    const cand2 = Math.ceil(Math.sqrt(2 * (k - 1) * E + 1));
    if (k > 1 && cand2 * cand2 >= k) return cand2;
    return Math.ceil(Math.sqrt(2 * k * E));
}
/** @brief Derive GSA radius/list size (Huffman method). */
function HuffmannDerivation(text) {
    const {n, k, m, l} = getCodeInfos(text);
    const w = k - 1;                         // N_delta uses weight k-1
    const E = n * m * (m + 1) / 2;
    const deltaMax = findDeltaMax(n, k, m);
    let delta = 0;
    while (delta <= deltaMax && N_delta(delta, w) <= E) delta++;
    const t = Math.floor(delta / m) + 1;

    /* Calculate bounds for list-size */
    const l_sat = Math.floor(delta/w);
    UI.GSA.size.value = l_sat;

    /* Display new decoding radius */
    UI.GSA.tmax.value = n - t;
    UI.GSA.tmax.style.backgroundColor = "#e6ffe6";
    return;
}
UI.GSA.mul.addEventListener("input", () => HuffmannDerivation("Huffmann"));

/** @brief Compute GSA decoding radius for given parameters. */
function newDecRadius(n, k, r, l) {
    /* Calculation nummerator & denominator avoids JS number format issue! */
    const numerator = 2*r*n*(l + 1) - r*n*(r + 1) - l*(l + 1)*(k - 1);
    const denominator = 2* r*n*(l + 1);
    const theta = numerator / denominator;
    return Math.ceil(n*theta) - 1;
}
/** @brief Derive best GSA radius/multiplicity (Ron-Roth). */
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
    /* Keep the user's multiplicity if it already achieves the max radius;
    * otherwise fall back to the smallest (cheapest) optimal one */
    if (!m_list.includes(m)) UI.GSA.mul.value = m_list[0];

    /* Display new decoding radius */
    UI.GSA.tmax.value = t_max;
    UI.GSA.tmax.style.backgroundColor = "#e6ffe6";
}
UI.GSA.size.addEventListener("input", () => RonRothDerivation("Ron Roth"));

/* In case field (n) and dimension (k) are changed, use RonRoth method */
UI.GSA.reload.addEventListener("click", () => RonRothDerivation("Reload"));
/* -------------------- End of Calculate t_max for GSA Decoding --------------------- */

/* ---------------------- Further Description for Running Type ---------------------- */
/** @brief Update simulation/calculation description labels. */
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
/* ------------------ End of Further Description for Running Type ------------------- */

/* --------------------------- Erasure Support Selection ---------------------------- */
UI.erasureBox.addEventListener("change", (e) => {
    UI.erasureStop.disabled = !e.target.checked;
    UI.erasureStep.disabled = !e.target.checked;
});
/* ------------------------ End of Erasure Support Selection ------------------------ */

/* ------------------------ Plotting Show-Data Customization ------------------------ */
UI.showButton.addEventListener("click", () => {
    if (UI.showSections.style.display === "none")
        UI.showSections.style.display = "block";
    else
        UI.showSections.style.display = "none";
});
Object.values(UI.plotCheckBoxes).forEach(box =>
    box.addEventListener("change", () => updateCurrPlot(getPlottingCheckBoxStates()))
);

/** @brief Plot cached data at selected erasure index. */
function updateErasureIndex (pxIdx) {
    console.log("Plot px idx = ", pxIdx);
    UI.erasureOut.value = dataCache[currTraceKey.value].perrArr[pxIdx].px.toFixed(3);
    plotSingleData(dataCache[currTraceKey.value], pxIdx);
}
UI.erasureSlider.addEventListener("input", () => {
    updateErasureIndex(parseInt(UI.erasureSlider.value));
});
/* -------------------- End of Plotting Show-Data Customization --------------------- */

/* ---------------------------------------------------------------------------------- *
 *  5. Action handlers                                                                *
 *  "load" - takes place later when everything is loaded (image, Plotly,...)          *
 * ---------------------------------------------------------------------------------- */
window.addEventListener("load", () => {

    /* ---------------------- Field / polynomial calculations ----------------------- */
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

    /* ------------------------------ Code information ------------------------------ */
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
        idInfo = getIdInfoNew();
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

        const fileName = `${Config.code.type}Code.cpp`;
        let cppFile;
        try { cppFile = exportCppCode(Config, UI); }
        catch (e) { UI.errOut.textContent = e.message; return; }
        const blob = new Blob([cppFile], { type: "text/plain" });
        downloadBlob(blob, fileName);
    });

    /* ------------------------------- Compound code -------------------------------- */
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

    /* --------------------------- Simulation run / abort --------------------------- */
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
            setupErasureSlider(lenPerr);
            currTraceKey.value = simKey;
            plotSingleData(dataCache[simKey], 0);
            updateCacheData();
            UI.runButton.disabled = false;
            UI.runOut.textContent = "Done ✔";
            return;
        }
        UI.runOut.textContent = "Plotting ...";
        idRun = getIdDataNew();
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

        UI.runOut.textContent = "Aborted current simulation";
        UI.genOut.textContent = "Aborted current info generation";
        UI.genButton.disabled = false;
        UI.runButton.disabled = false;
    });

    /* --------------------------- Data cache & plotting ---------------------------- */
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
                setupErasureSlider(lenPerr);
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

    /* ---------------------------- Data import / export ---------------------------- */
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
        if (imported.length === 0) {
            UI.runOut.textContent = "No new datasets found";
            return;
        }
        for (const ds of imported) dataCache[ds.simKey] = structuredClone(ds);
        if (imported.length === 1) {
            const ds = imported[0];
            setupErasureSlider(ds.lenPerr);
            currTraceKey.value = ds.simKey;
            plotSingleData(ds, 0);
        } else {
            /* Multiple datasets: erasure NOT supported */
            UI.erasureSlider.disabled = true;
            plotMultipleData(imported.map(ds => ds.simKey));
        }
        updateCacheData();
    });

    /* ---------------------- Settings import / export / share ---------------------- */
    UI.expCfgButton.addEventListener("click", async () => {
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("RUN_EVENT") === 0) return;

        /* Convert to JSON with default dump format (null) & 4-spaces indentation */
        const shareURL = await buildShareURL();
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

        const shareURL = await buildShareURL();
        if (shareURL.length > 1800) {
            UI.errOut.textContent = "Configuration too large for QR code - use Export Settings (.json) instead";
            return;
        }
        let qr;
        try { qr = new QRious({ value: shareURL, size: 200 }); }
        catch (err) {
            UI.errOut.textContent = "Configuration too large for QR code - use Export Settings (.json) instead";
            return;
        }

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

/* ---------------------------------------------------------------------------------- *
 *  6. Web Workers                                                                    *
 * ---------------------------------------------------------------------------------- */
/** @brief Create a module worker with message/error handlers. */
function createWorker() {
    const w = new Worker("home-services.js", { type: "module" });
    /* Pass the worker itself so handlers know where the message comes from */
    w.onmessage = (e) => handleMessage(e, w);
    w.onerror   = (e) => handleError(e, w);
    return w;
}
/** @brief Handle worker success/failure messages and update UI. */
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
                const codeInfo = getInfoNew(msg.wasmRaw, idInfo);
                UI.matHash.value = codeInfo.hash;
                UI.codeOut.textContent = codeInfo.data;
                break;
            }
            case "RUN_EVENT": {
                /* Only the simulation run owns the timeout timer */
                stopTimer();
                const dataNew = getDataNew (msg.wasmData, idRun);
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
/** @brief Handle worker errors and re-enable controls. */
function handleError(e, worker) {
    console.error("Worker error:", e.message, `${e.filename}:${e.lineno}:${e.colno}`);
    if (worker === simRunWorker) stopTimer();
    UI.runOut.textContent = "Simulation failed";
    UI.polyButton.disabled = false;
    UI.genButton.disabled = false;
    UI.runButton.disabled = false;
    UI.expLutButton.disabled = false;
};

/* ---------------------------------------------------------------------------------- *
 *  7. Simulation timeout pop-up                                                      *
 * ---------------------------------------------------------------------------------- */
/** @brief Start simulation timeout timer (5 minutes). */
function startTimer() {
    if (timerID != null) return;    /* Avoid multiple run */
    /* timeouts in ms */
    timerID = setTimeout(() => {
        timerID = null;     /* Timer has fired, no longer pending! */
        openTimeout();
    }, 5 * 60 * 1000);
}
/** @brief Stop timeout timer and hide popup. */
function stopTimer() {
    clearTimeout(timerID);
    timerID = null;
    simRunning = false;
    UI.timeWindow.classList.add("hidden");
}
/** @brief Show timeout popup with continue/cancel actions. */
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

/* ---------------------------------------------------------------------------------- *
 *  8. Miscellaneous                                                                  *
 * ---------------------------------------------------------------------------------- */
/** @brief Show/hide QR box and update toggle label. */
function setQrVisible(visible) {
    qrVisible = visible;
    UI.qrBox.style.display = visible ? "" : "none";
    UI.qrToggle.textContent = visible ? "\u25B2" : "\u25BC";
    UI.qrToggle.title = visible ? "Hide QR code" : "Show QR code";
}
/** @brief Load server address from static-configs.json. */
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

/** @brief Encode text as UTF-8-safe Base64 (btoa alone is Latin-1 only; legacy cfg). */
function encodeCfg(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = "";
    bytes.forEach(b => bin += String.fromCharCode(b));
    return btoa(bin);
}
/** @brief Decode legacy Base64 cfg text. */
function decodeCfg(b64) {
    /* Old links may carry '+' that was turned into ' ' by the URL parser */
    const bin = atob(b64.replace(/ /g, "+"));
    return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}
/** @brief Encode bytes as unpadded Base64url. */
function bytesToBase64url(bytes) {
    let bin = "";
    bytes.forEach(b => bin += String.fromCharCode(b));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
/** @brief Decode Base64url text to bytes. */
function base64urlToBytes(text) {
    const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - b64.length % 4) % 4));
    return Uint8Array.from(bin, c => c.charCodeAt(0));
}
/** @brief Gzip text and encode as Base64url (cfg2). */
async function encodeCfg2(text) {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
    return bytesToBase64url(new Uint8Array(await new Response(stream).arrayBuffer()));
}
/** @brief Decode and gunzip cfg2 text. */
async function decodeCfg2(text) {
    const stream = new Blob([base64urlToBytes(text)]).stream()
        .pipeThrough(new DecompressionStream("gzip"));
    return await new Response(stream).text();
}
/**
 * @brief Build share URL for current exported configuration.
 * @note Gzip ('cfg2') keeps large imported matrices QR-scannable;
 *       fall back to plain Base64 ('cfg', still accepted on import)
 *       if unsupported. The previous shareURL is excluded so
 *       repeated exports do not nest/grow.
 */
async function buildShareURL() {
    const { shareURL, ...cfg } = ExpConfig;
    const json = JSON.stringify(cfg);
    const baseURL = window.location.href.split("?")[0];
    if (typeof CompressionStream !== "undefined") {
        try { return `${baseURL}?cfg2=${await encodeCfg2(json)}`; } catch (err) { /* fall through */ }
    }
    return `${baseURL}?cfg=${encodeURIComponent(encodeCfg(json))}`;
}
