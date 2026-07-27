import { UI, Type, Config, dataCache } from './home-config.js'
import { login, register } from './home-auth.js'
import { plotSelectedData } from './home-plot.js'
import { parseToConfig, parseMatrixFile } from './home-data.js'
import { isDataAvailable, getDataNew, parseTexFile, updateCacheData } from './home-data.js'
import { isInfoAvailable, getInfoNew } from './home-data.js'
import { exportCacheDataToCSV, exportCacheDataToPGF, downloadBlob } from './home-data.js'
import { isPrime } from './home-utils.js'

let timerID = null;
let mySimRequest = new Worker("home-services.js", { type: "module" });  

mySimRequest.onmessage = (e) => {
    const msg = e.data;
    if(!msg.success) {
        UI.errOut.textContent = msg.errorMsg;
        UI.polyButton.disabled = false;
        UI.runButton.disabled = false;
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
            case "GEN_INFO_EVENT":
                UI.genOut.textContent = "Done ✔";
                UI.genButton.disabled = false;
                const codeInfo = getInfoNew(msg.wasmRaw);
                UI.matHash.value = codeInfo.hash;
                UI.codeOut.textContent = codeInfo.data;                
                break;
            case "RUN_EVENT":
                const dataNew = getDataNew (msg.wasmData);
                plotSelectedData(dataNew, updateCacheData());
                stopTimer();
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

/* To give us DOM safe, Plotly script is loaded and HTML Structure exists */
window.addEventListener("load", () => {
    UI.logButton.addEventListener("click", async () => {
        UI.logPass.value = "";
        UI.logWindow.classList.remove("hidden");
        UI.okLogButton.onclick = () => {
            UI.logWindow.classList.add("hidden");
            login();
        };
        UI.exitlLogButton.onclick = () => {
            UI.logWindow.classList.add("hidden");
        };
    });
    UI.regButton.addEventListener("click", async () => {
        UI.regPass.value = "";
        UI.regWindow.classList.remove("hidden");
        UI.okRegButton.onclick = () => {
            UI.regWindow.classList.add("hidden");
            register();
        };
        UI.exitRegButton.onclick = () => {
            UI.regWindow.classList.add("hidden");
        };
    });  
    UI.outButton.addEventListener("click", async () => {  
        Config.isGrantAccess = false;
        UI.beforeLog.style.display = "flex";
        UI.afterLog.style.display = "none"; 
    });     

    UI.polyButton.addEventListener("click", async () => {
        UI.polyOut.textContent = "";

        /* Assertion input parameters */
        if (!isPrime(parseInt(UI.field.value))) {
            UI.polyOut.textContent = "Please Select Prime Field Number!";
            return;
        }
        /* Avoid multiple Runs */
        UI.polyButton.disabled = true;

        Config.code.fieldVal = parseInt(UI.field.value);
        Config.poly.deg = parseInt(UI.polyDeg.value);
        Config.poly.vec = UI.polyVec.value;
        
        UI.polyOut.textContent = "Calculating...";

        mySimRequest.postMessage({
            type: "POLY_CALC_EVENT",
            isPolyDegBoxChecked : UI.polyDegBox.checked,
            isPolyVecDecChecked : UI.polyVecBox.checked,
            Config: Config
        });
    });

    UI.genButton.addEventListener("click", async () => {  
        UI.genOut.textContent = "";

        /* Assertion input parameters */
        if (UI.code.value === "") {
            UI.genOut.textContent = "Please Select Code!";
            return;
        }
        if (!isPrime(parseInt(UI.field.value))) {
            UI.genOut.textContent = "Please Select Prime Field Number!";
            return;
        }

        /* Avoid multiple Runs */
        UI.genButton.disabled = true;

        if(parseToConfig("GEN_INFO_EVENT") === 0) return;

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
        plotSelectedData(dataNew, updateCacheData());
    });

    UI.runButton.addEventListener("click", async () => {        
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
        UI.genOut.textContent = "";
        UI.matHash.value = "xxxxxxxxx";
        UI.codeOut.textContent = "";
        UI.errOut.textContent = "";

        /* Assertion input parameters */
        if (UI.code.value === "") {
            UI.runOut.textContent = "Please Select Code!";
            return;
        }
        if (!isPrime(parseInt(UI.field.value))) {
            UI.runOut.textContent = "Please Select Prime Field Number!";
            return;
        }
        if (UI.type.value === "soft") {
            if (parseInt(UI.field.value) !== 2) {
                UI.runOut.textContent = "Soft decoding is ONLY available for Finite Field of 2^m";
                return;
            }
        } 
        else if (UI.type.value === "") {
            UI.runOut.textContent = "Please Select Simulation Type!";
            return;            
        }
        if (UI.decode.value === "") {
            UI.runOut.textContent = "Please Select Decoding Type!";
            return;
        }
        /* Avoid multiple Runs */
        UI.runButton.disabled = true;

        if(parseToConfig("RUN_EVENT") === 0) return;
      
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
            /* Plot the selected cached Data */               
            plotSelectedData(dataCache, updateCacheData());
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
