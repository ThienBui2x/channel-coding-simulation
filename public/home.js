import { UI, Config, ExpConfig, dataCache, currTraceKey } from './home-config.js'
import { plotSingleData, plotMultipleData } from './home-plot.js'
import { parseToConfig, parseMatrixFile, parseJSONSettingFile } from './home-data.js'
import { isDataAvailable, getDataNew, parseTexDataFile } from './home-data.js'
import { updateCacheData, getSelectedCacheKeys, handleCacheClick, updateCodeInfo } from './home-data.js'
import { isInfoAvailable, getInfoNew } from './home-data.js'
import { addComponentData, removeComponentData, combineComponentData } from './home-data.js'
import { exportCacheDataToPGF } from './home-data.js'
import { exportCppCode } from './home-codegen.js'
import { generateLUTFile } from './home-lut.js'
import { downloadBlob } from './home-utils.js'


// let mySimRequest = new Worker("home-services.js", { type: "module" });  
let mySimRequest = createWorker();

/* Global variables for QR Code feature */
let qrVisible = false;   /* is the QR box currently shown? */
let qrExists  = false;   /* has a QR been generated yet? *()

/* Global variables for Timeout pop-up feature */
let timerID = null;
let simRunning = false;

/* "DOMContentLoaded" - takes place just right after the HTML is parsed */
window.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);

    /* Initial state: nothing to show, down arrow, box hidden */
    setQrVisible(false);

    /* Parsing Base64-encoded using 'cfg' keyword */
    const cfgParam = params.get("cfg");
    if (cfgParam) {
        /* Convert to JSON string from URL query parameter */
        const text = atob(cfgParam); 
        parseJSONSettingFile(text); 
    }
});

/* "load" - takes place later when everything is loaded (image, Plotly,...) */
window.addEventListener("load", () => {
    /* Load SERVER web-link - depending on different physical machine */
    loadStaticConfig();  
    UI.polyButton.addEventListener("click", async () => {
        UI.polyOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("POLY_CALC_EVENT") === 0) return;
        /* Avoid multiple Runs */
        UI.polyButton.disabled = true;
        UI.polyOut.textContent = "Calculating...";
        mySimRequest.postMessage({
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
        mySimRequest.postMessage({
            type: "LUT_TABLE_EXP_EVENT",
            Config: Config
        });
    });    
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

        mySimRequest.postMessage({
            type: "GEN_INFO_EVENT",
            Config: Config
        });
    });       
    UI.matrixFile.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const text = await file.text();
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
    UI.cacheData.addEventListener("click", e => {
        UI.errOut.textContent = "";
        handleCacheClick(e);                       // update selection first

        /* Could return multiple keys from cached table */
        const simKeys = getSelectedCacheKeys();    // click order
        /* Display the last picked row */
        updateCodeInfo(simKeys.at(-1));
    }); 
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

        const imported = parseTexDataFile(await file.text());

        const key = imported.simKey;
        if (imported) dataCache[key] = structuredClone(imported);
        else {
            UI.runOut.textContent = "Cannot read the .tex file format";
            return;
        }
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
                } else UI.erasureSlider.disabled = false; 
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
    UI.expCfgButton.addEventListener("click", async () => { 
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("RUN_EVENT") === 0) return;

        /* Convert to JSON with default dump format (null) & 4-spaces indentation */
        const encoded = btoa(JSON.stringify(ExpConfig));
        const baseURL  = window.location.href.split("?")[0]; // avoid stacking ?cfg=...?cfg=...
        const shareURL = `${baseURL}?cfg=${encoded}`;
        ExpConfig.shareURL = shareURL;
        const jsonText = JSON.stringify(ExpConfig, null, 4);
        const blob = new Blob([jsonText], { type: "text/plain" }); 
        downloadBlob(blob, "Settings.json");  
    });
    UI.qrButton.addEventListener("click", async () => {
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.errOut.textContent = "";

        if (parseToConfig("RUN_EVENT") === 0) return;

        const encoded  = btoa(JSON.stringify(ExpConfig));
        const baseURL  = window.location.href.split("?")[0]; // avoid stacking ?cfg=...?cfg=...
        const shareURL = `${baseURL}?cfg=${encoded}`;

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
    UI.impCfgFile.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        /* Convert to JSON string from JSON file */
        const text = await file.text();
        parseJSONSettingFile(text);  
    });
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
            updateCodeInfo(simKey.at(-1));
            /* Enable (if not) Erasure selection (slider) */
            // UI.erasureSlider.disabled = !(UI.erasureBox.checked); 
            const lenPerr = dataCache[simKey].lenPerr;
            if (lenPerr > 1) {  /* Enable Erasure */
                UI.erasureOut.value       = 0.0;
                UI.erasureSlider.value    = 0;
                UI.erasureSlider.max      = lenPerr - 1;                        
                UI.erasureSlider.disabled = false; 
            } else UI.erasureSlider.disabled = false;                          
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
        if (Config.isGrantAccess) {
            openSim();
        } else {
            mySimRequest.postMessage({
                type: "RUN_EVENT",
                Config: Config
            });            
        }
    });
    UI.abortButton.addEventListener("click", async () => {

        mySimRequest.terminate();
        // mySimRequest = new Worker("home-services.js", { type: "module" }); 
        mySimRequest = createWorker();

        UI.runOut.textContent = "Aborted";
        UI.polyButton.disabled = false;
        UI.runButton.disabled = false;
    });
});

/* ---------------------------------- Miscellaneous --------------------------------- */
function setQrVisible(visible) {
    qrVisible = visible;
    UI.qrBox.style.display = visible ? "" : "none";
    UI.qrToggle.textContent = visible ? "\u25B2" : "\u25BC";
    UI.qrToggle.title = visible ? "Hide QR code" : "Show QR code";
}
async function loadStaticConfig() {
  const res = await fetch('./static-configs.json');
  const cfg = await res.json();
  Config.SERVER= cfg.SERVER;
}

/* ----------------------------------- JS Workers ----------------------------------- */
function createWorker() {
    const w = new Worker("home-services.js", { type: "module" });
    w.onmessage = handleMessage;
    w.onerror = handleError;
    return w;
}
function handleMessage(e) {
    const msg = e.data;
    stopTimer();
    if(!msg.success) {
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
            case "POLY_VEC_CALC":
                UI.polyVec.value = msg.polyVec;
                UI.polyOut.textContent = "Done ✔";
                UI.polyButton.disabled = false;
                break;
            case "POLY_DEG_CALC":
                UI.polyDeg.value = msg.polyDec;
                UI.polyOut.textContent = "Done ✔";
                UI.polyButton.disabled = false;                
                break;
            case "LUT_TABLE_EXP_EVENT":
                UI.expLutButton.disabled = false;
                const q = Config.code.fieldVal;
                const lutFile = generateLUTFile(q, msg.lutTable);
                const blob = new Blob([lutFile], { type: "text/plain" }); 
                downloadBlob(blob, `GF${q}_${Config.poly.vec}_LUT_Table.vh`);             
                break;
            case "GEN_INFO_EVENT":
                UI.genOut.textContent = "Done ✔";
                UI.genButton.disabled = false;
                const codeInfo = getInfoNew(msg.wasmRaw);
                UI.matHash.value = codeInfo.hash;
                UI.codeOut.textContent = codeInfo.data;                
                break;
            case "RUN_EVENT":
                const dataNew = getDataNew (msg.wasmData);               
                plotSingleData(dataNew, 0);
                updateCacheData();   
                UI.runOut.textContent = "Done ✔";
                UI.runButton.disabled = false;
                break;
            case "LOG_EVENT":
                UI.errOut.textContent += msg.text + "\n";
                break;
        }
    } 
};
function handleError(e) {
    console.error("Worker error:", e.message, `${e.filename}:${e.lineno}:${e.colno}`);
    stopTimer();
    UI.runOut.textContent = "Simulation failed";
    UI.polyButton.disabled = false;
    UI.runButton.disabled = false;    
}; 

/* ------------------------------- Simulation Timeout ------------------------------- */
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
        mySimRequest.terminate();
        // mySimRequest = new Worker("home-services.js", { type: "module" }); 
        mySimRequest = createWorker();

        stopTimer();

        UI.runOut.textContent = "Aborted";
        UI.polyButton.disabled = false;
        UI.runButton.disabled = false;
                
        UI.timeWindow.classList.add("hidden");  
    };
}