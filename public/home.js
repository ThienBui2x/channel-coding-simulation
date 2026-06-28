import { UI, Type, Config } from './home-config.js'
import { plotSelectedData } from './home-plot.js'
import { isDataAvailable, getDataNew, updateCacheData } from './home-data.js'
import { parseMatrixFile, getMatrix, getHashMatrix } from './home-data.js'
import { isInfoAvailable, getInfoNew } from './home-data.js'

import { exportCacheDataToCSV, exportCacheDataToPGF, downloadBlob } from './home-data.js'
import { isPrime } from './home-utils.js'

const mySimRequest = new Worker("home-services.js", { type: "module" });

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
                UI.runOut.textContent = "Done ✔";
                UI.runButton.disabled = false;
                break;
            case "SCHEDULE_EVENT":
                console.log("Scheduled with JobId: ", msg.jobId);
                UI.runOut.textContent = "Scheduled ✔";
                UI.runButton.disabled = false;             
                break;
        }
    } 
};
mySimRequest.onerror = (e) => {
    console.error("Worker error event:");
    console.error("message:", e.message);
    console.error("filename:", e.filename);
    console.error("lineno:", e.lineno);
    console.error("colno:", e.colno);
    console.error("error object:", e.error);
};

/* To give us DOM safe, Plotly script is loaded and HTML Structure exists */
window.addEventListener("load", () => { 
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

        /* Avoid multiple Runs */
        UI.genButton.disabled = true;

        const fieldVal = parseInt(UI.field.value);
        const polyDeg = parseInt(UI.polyDeg.value);
        const polyVec = UI.polyVec.value;
        const isExtended = UI.extFieldBox.checked ;
        if (isExtended === true) {
            /* Field now is extended */
            UI.msgOut.textContent = `Run with Base-Field=${fieldVal} & Deg=${polyDeg} & Vec=${polyVec}`;
            Config.code.fieldVal = fieldVal ** polyDeg;    
        } else {
            UI.msgOut.textContent = `Run with Base-Field=${fieldVal}`;
            Config.code.fieldVal = fieldVal;
        }
        Config.poly.deg = polyDeg;
        Config.poly.vec = polyVec;  

        Config.sim.isInfoOnly = true;

        Config.code.type = UI.code.value;
        if (UI.code.value === "Lin") {
            if (UI.GMatBox.checked === true) Config.code.matrix.type = "G";
            else {
                if (UI.HMatBox.checked === true) Config.code.matrix.type = "H";
                else {
                    UI.runOut.textContent = "Please choose Matrix Type";
                    return;
                }
            }
            Config.code.matrix.value = getMatrix(UI.matrix.value);
            Config.code.matrix.hash = getHashMatrix(Config.code.matrix);     
        } else {
            if (UI.code.value === "Gol") Config.code.paramVal = 0;
            else Config.code.paramVal = parseInt(UI.param[UI.code.value].value);
        }
        if (UI.code.value === "RM") Config.code.orderVal = parseInt(UI.order.value);        
        Config.code.isSys = UI.systematicBox.checked;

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
            isExtended: isExtended,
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

        const fieldVal = parseInt(UI.field.value);
        const polyDeg = parseInt(UI.polyDeg.value);
        const polyVec = UI.polyVec.value;
        const isExtended = UI.extFieldBox.checked ;
        if (isExtended === true) {
            /* Field now is extended */
            UI.msgOut.textContent = `Run with Base-Field=${fieldVal} & Deg=${polyDeg} & Vec=${polyVec}`;
            Config.code.fieldVal = fieldVal ** polyDeg;    
        } else {
            UI.msgOut.textContent = `Run with Base-Field=${fieldVal}`;
            Config.code.fieldVal = fieldVal;
        }
        Config.poly.deg = polyDeg;
        Config.poly.vec = polyVec;        

        Config.sim.goalVal = parseInt(UI.goal.value);
        Config.sim.maxVal = parseInt(UI.max.value);
        Config.sim.startVal = parseInt(UI.startEbNO.value);
        Config.sim.stopVal = parseInt(UI.stopEbNO.value);
        Config.sim.stepVal = parseFloat(UI.stepEbNO.value);

        Config.sim.isInfoOnly = false;

        Config.code.type = UI.code.value;
        if (UI.code.value === "Lin") {
            if (UI.GMatBox.checked === true) Config.code.matrix.type = "G";
            else {
                if (UI.HMatBox.checked === true) Config.code.matrix.type = "H";
                else {
                    UI.runOut.textContent = "Please choose Matrix Type";
                    return;
                }
            }
            Config.code.matrix.value = getMatrix(UI.matrix.value);
            Config.code.matrix.hash = getHashMatrix(Config.code.matrix);  
        } else {
            if (UI.code.value === "Gol") Config.code.paramVal = 0;
            else Config.code.paramVal = parseInt(UI.param[UI.code.value].value);
        }
        if (UI.code.value === "RM") Config.code.orderVal = parseInt(UI.order.value);
        Config.code.isSys = UI.systematicBox.checked;

        Config.code.simType = Type.types[UI.type.value];
        Config.code.decType = Type.decoding[UI.decode.value];
        Config.code.isSim = Type.running[UI.typeRunning.value];

        UI.runOut.textContent = "Plotting ...";
      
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
        openModal(isExtended, Config);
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

function openModal(isExtended, Config) {
    const modal = document.getElementById("runModal");
    const emailInput = document.getElementById("emailInput");

    modal.classList.remove("hidden");

    document.getElementById("waitBtn").onclick = () => {
        modal.classList.add("hidden");

        mySimRequest.postMessage({
            type: "RUN_EVENT",
            isExtended: isExtended,
            Config: Config
        });
    };

    document.getElementById("scheduleBtn").onclick = () => {
        const email = emailInput.value;

        modal.classList.add("hidden");

        mySimRequest.postMessage({
            type: "SCHEDULE_EVENT",
            isExtended: isExtended,
            Config: Config,
            email: email
        });
    };

    document.getElementById("closeModalBtn").onclick = () => {
        UI.runButton.disabled = false;
        UI.runOut.textContent = "Ready";        

        modal.classList.add("hidden");
    };
}
