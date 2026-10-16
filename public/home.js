import { UI, Config, ExpConfig, dataCache, currTraceKey } from './home-config.js'
import { plotSingleData, plotMultipleData } from './home-plot.js'
import { parseToConfig, parseMatrixFile, parseJSONSettingFile } from './home-data.js'
import { isDataAvailable, getDataNew, parseTexFile } from './home-data.js'
import { updateCacheData, getSelectedCacheKeys, handleCacheClick } from './home-data.js'
import { isInfoAvailable, getInfoNew } from './home-data.js'
import { addComponentData, removeComponentData, combineComponentData } from './home-data.js'
import { exportCacheDataToCSV, exportCacheDataToPGF } from './home-data.js'
import { exportCppCode } from './home-codegen.js'
import { generateLUTFile } from './home-lut.js'
import { downloadBlob } from './home-utils.js'

let timerID = null;
let mySimRequest = new Worker("home-services.js", { type: "module" });  

mySimRequest.onmessage = (e) => {
    const msg = e.data;
    stopTimer();
    if(!msg.success) {
        UI.errOut.textContent = msg.errorMsg;
        UI.userOut.textContent = "";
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
                /* Enable (if not) Erasure selection (slider) */
                UI.erasureSlider.disabled = !(UI.erasureBox.checked);                   
                plotSingleData(dataNew, 0);
                updateCacheData();   
                UI.runOut.textContent = "Done ✔";
                UI.runButton.disabled = false;
                break;
            case "SCHEDULE_EVENT":
                console.log("Scheduled with JobId: ", msg.jobId);
                UI.runOut.textContent = "Scheduled ✔";
                UI.runButton.disabled = false;             
                break;
            case "LOG_EVENT":
                UI.errOut.textContent += msg.text + "\n";
                break;
        }
    } 
};
mySimRequest.onerror = (e) => {
    stopTimer();
    console.error("Worker error event:");
    console.error("message:", e.message);
    console.error("filename:", e.filename);
    console.error("lineno:", e.lineno);
    console.error("colno:", e.colno);
    console.error("error object:", e.error);
};    

/* "DOMContentLoaded" - takes place just right after the HTML is parsed */
window.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);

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

    // UI.logButton.addEventListener("click", async () => {
    //     UI.logPass.value = "";
    //     UI.logWindow.classList.remove("hidden");
    //     UI.okLogButton.onclick = () => {
    //         UI.logWindow.classList.add("hidden");
    //         login();
    //     };
    //     UI.exitlLogButton.onclick = () => {
    //         UI.logWindow.classList.add("hidden");
    //     };
    // });
    // UI.regButton.addEventListener("click", async () => {
    //     UI.regPass.value = "";
    //     UI.regWindow.classList.remove("hidden");
    //     UI.okRegButton.onclick = () => {
    //         UI.regWindow.classList.add("hidden");
    //         register();
    //     };
    //     UI.exitRegButton.onclick = () => {
    //         UI.regWindow.classList.add("hidden");
    //     };
    // });  
    // UI.outButton.addEventListener("click", async () => {  
    //     Config.isGrantAccess = false;
    //     UI.beforeLog.style.display = "flex";
    //     UI.afterLog.style.display = "none"; 
    // });     
    UI.polyButton.addEventListener("click", async () => {
        UI.polyOut.textContent = "";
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
        if(parseToConfig("RUN_EVENT") === 0) return;

        const fileName = `${UI.code.value}Code.cpp`;
        const cppFile = exportCppCode();
        const blob = new Blob([cppFile], { type: "text/plain" }); 
        downloadBlob(blob, fileName);        
    });
    UI.addCompButton.addEventListener("click", async () => {
        if(parseToConfig("GEN_INFO_EVENT") === 0) return;
        addComponentData();
    });  
    UI.rmvCompButton.addEventListener("click", async () => {
        removeComponentData();
    });  
    UI.combineButton.addEventListener("click", async () => {
        if (combineComponentData() === 0) return;
        else UI.compoundOut.textContent = "Combined successfully -> Please hit 'Plot' button to generate data";
        return;
    }); 
    UI.cacheData.addEventListener("click", handleCacheClick);     
    UI.texFile.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const key = file.name.replace(/\.tex$/i, "");
        if (dataCache[key]) {
            console.log("Using webpage cached data with key: ", key);
            return;
        }
        const text = await file.text();        
        const dataNew = parseTexFile(text, key); 
        /* Enable (if not) Erasure selection (slider) */
        UI.erasureSlider.disabled = !(UI.erasureBox.checked);    
        plotSingleData(dataNew, 0);
        updateCacheData();   
    });
    UI.plotButton.addEventListener("click", async () => {
        // const keys = Array.from(UI.cacheData.selectedOptions).map(opt => opt.value);
        const keys = getSelectedCacheKeys();
        if(keys.length === 0) return;
        else {
            /* Single data simulation support erasure */
            if(keys.length === 1) {
                /* Enable (if not) Erasure selection (slider) */
                UI.erasureSlider.disabled = !(UI.erasureBox.checked); 
                /* Update currTraceKey to use Erasure slider */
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
        // const keys = Array.from(UI.cacheData.selectedOptions).map(opt => opt.value);
        const keys = getSelectedCacheKeys()
        if(keys.length === 0) return;
        // keys.forEach(key => {
        //     /* Remove from dataCache and Web table */
        //     delete dataCache[key];                     
        //     UI.cacheData.querySelector(`option[value="${key}"]`).remove();
        // });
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
        const shareURL = `${window.location.href}?cfg=${encoded}`;
        ExpConfig.shareURL = shareURL;
        const jsonText = JSON.stringify(ExpConfig, null, 4);
        const blob = new Blob([jsonText], { type: "text/plain" }); 
        downloadBlob(blob, "Settings.json");  
    });
    UI.qrButton.addEventListener("click", async () => { 
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("RUN_EVENT") === 0) return;

        /* Convert to JSON with default dump format (null) & 4-spaces indentation */
        const encoded = btoa(JSON.stringify(ExpConfig));
        const shareURL = `${window.location.href}?cfg=${encoded}`;
        /* --- QR code generation --- */
        const qr = new QRious({
            value: shareURL,
            size: 200
        });
        /* Insert QR image into your UI box */
        const img = document.createElement("img");
        img.src = qr.toDataURL();
        img.alt = "QR code for shared configuration";

        UI.qrBox.appendChild(img);    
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
        UI.genOut.textContent = "";
        UI.matHash.value = "xxxxxxxxx";
        UI.codeOut.textContent = "";
        UI.errOut.textContent = "";

        if(parseToConfig("RUN_EVENT") === 0) return;

        /* Avoid multiple Runs */
        UI.runButton.disabled = true;        
      
        const dataCache = isDataAvailable();  
        if (dataCache) {
            /* Print out Code Info if available */
            const infoCache = isInfoAvailable(dataCache.infoKey);
            if (infoCache) {
                UI.matHash.value = infoCache.hash;
                UI.codeOut.textContent = infoCache.data;
            }
            else {
                UI.matHash.value = "xxxxxxxxx";
                UI.codeOut.textContent = "Information of this code is not available -- Please generate!"; 
            } 
            /* Enable (if not) Erasure selection (slider) */
            UI.erasureSlider.disabled = !(UI.erasureBox.checked);              
            /* Plot the selected cached Data */      
            plotSingleData(dataCache, 0);
            updateCacheData();   
            UI.runButton.disabled = false;
            UI.runOut.textContent = "Done ✔";
            return;
        } 
        
        UI.runOut.textContent = "Plotting ...";
        startTimer();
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
        mySimRequest = new Worker("home-services.js", { type: "module" }); 

        UI.runOut.textContent = "Aborted";
        UI.polyButton.disabled = false;
        UI.runButton.disabled = false;
    });
    UI.exportButton.addEventListener("click", async () => {
        const fileName = UI.fileName.value;

        UI.fileOut.textContent = "";
        /* Assertion for name file */
        if (!fileName.endsWith(".csv") && !fileName.endsWith(".tex")) {
            UI.fileOut.textContent = "Please rename with format .csv or .tex";
        }

        if (fileName.endsWith(".csv")) {
            const csvPlot = exportCacheDataToCSV();

            const blob = new Blob([csvPlot], { type: "text/csv" }); 

            downloadBlob(blob, fileName);
        }  
        if (fileName.endsWith(".tex")) {
            const { graph, layout } = exportCacheDataToPGF();

            const zip = new JSZip();
            zip.file("graph.tex", graph);
            zip.file("pgf_layout.tex", layout);
            const zipBlob = await zip.generateAsync({ type: "blob" });

            downloadBlob(zipBlob, fileName.replace(".tex", ".zip"));
        }
    });
});

function openSim() {
    UI.simWindow.classList.remove("hidden");

    UI.waitButton.onclick = () => {
        UI.simWindow.classList.add("hidden");

        mySimRequest.postMessage({
            type: "RUN_EVENT",
            Config: Config
        });
    };
    UI.scheduleButton.onclick = () => {
        Config.email = UI.email.value;
        UI.simWindow.classList.add("hidden");

        mySimRequest.postMessage({
            type: "SCHEDULE_EVENT",
            Config: Config,
        });
    };
    UI.closeButton.onclick = () => {
        UI.runButton.disabled = false;
        UI.runOut.textContent = "Ready";        
        UI.simWindow.classList.add("hidden");
    };
}

function startTimer() {
    if (timerID != null) return;    /* Avoid multiple run */
    /* timeouts in ms */
    timerID = setTimeout(() => {
        openTimeout();
    }, 5 * 60 * 1000);
}

function stopTimer() {
    clearTimeout(timerID);
    timerID = null;    
}

function openTimeout() {
    UI.timeWindow.classList.remove("hidden");

    UI.continueButton.onclick = () => {
        if(UI.timeoutBox.checked === false && timerID != null) startTimer();
    
        UI.timeWindow.classList.add("hidden");
    };
    UI.cancelButton.onclick = () => {
        mySimRequest.terminate();
        mySimRequest = new Worker("home-services.js", { type: "module" }); 

        stopTimer();

        UI.runOut.textContent = "Aborted";
        UI.polyButton.disabled = false;
        UI.runButton.disabled = false;
                
        UI.timeWindow.classList.add("hidden");  
    };
}

async function loadStaticConfig() {
  const res = await fetch('./static-configs.json');
  const cfg = await res.json();
  Config.SERVER= cfg.SERVER;
}