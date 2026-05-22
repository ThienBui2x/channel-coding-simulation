import { UI, Type, Config } from './home-config.js'
import { loadWasm, getWasmData } from './wasm-service.js'
import { plotSelectedData } from './home-plot.js'
import { updateCacheData, exportCacheDataToCSV, exportCacheDataToPGF } from './home-data.js'
import { isPrime, polyVecToDeg } from './home-utils.js'

/* To give us DOM safe, Plotly script is loaded and HTML Structure exists */
window.addEventListener("load", () => {
    let Module;    
    UI.polyButton.addEventListener("click", async () => {
        UI.polyOut.textContent = "";
        
        /* Assertion input parameters */
        if (!isPrime(parseInt(UI.field.value))) {
            UI.polyOut.textContent = "Please Select Prime Field Number!";
            return;
        }
        UI.polyOut.textContent = "Calculating...";
        try {
            if (UI.polyDegBox.checked === true) {
                Module = await loadWasm(parseInt(UI.field.value), 1);   // Fixed polyDeg = 1
                UI.polyVec.value = Module.get_irr_poly_coe(parseInt(UI.polyDeg.value));
            }
            /* Directly convert to polyDeg without loading Wasm module */
            if (UI.polyVecBox.checked === true) {
                UI.polyDeg.value = polyVecToDeg(UI.polyVec.value);
            }
            UI.polyOut.textContent = "Done ✔";
        } catch (e) {
            /* portion of error msg */
            const shortMsg = (e.message || "")
                .split("\n")
                .slice(0, 5)
                .join("\n");
            UI.errOut.textContent = shortMsg;
        }
    });

    UI.runButton.addEventListener("click", async () => {        
        UI.msgOut.textContent = "";
        UI.runOut.textContent = "";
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
        if (UI.decode.value === "") {
            UI.runOut.textContent = "Please Select Decoding Type!";
            return;
        }
        if (UI.typeRunning.value === "calc")  {
            /* Calc type for only F2 */
            if (UI.extFieldBox.checked === true || UI.field.value != 2) {
                UI.runOut.textContent = "Calculation type is now only for Binary field!";
                return;
            }
        }
        const fieldVal = parseInt(UI.field.value);
        const polyDeg = parseInt(UI.polyDeg.value);
        const polyVec = UI.polyVec.value;

        Config.sim.goalVal = parseInt(UI.goal.value);
        Config.sim.maxVal = parseInt(UI.max.value);
        Config.code.type = UI.code.value;
        Config.code.paramVal = parseInt(UI.param[UI.code.value].value);
        Config.code.decType = Type.decoding[UI.decode.value];
        Config.code.isSim = Type.running[UI.typeRunning.value];
         
        try {
            /* 
             * Assume the input Polynomal data is correct 
             * Inpropriated data will trigger error msg from library 
             */
            UI.runOut.textContent = "Plotting ...";
            if (UI.extFieldBox.checked  === true) {
                /* Field now is extended */
                UI.msgOut.textContent = `Run with Base-Field=${fieldVal} & Deg=${polyDeg} & Vec=${polyVec}`;
                Config.code.fieldVal = fieldVal ** polyDeg;    
                Module = await loadWasm(fieldVal, polyDeg, polyVec);  
            } else {
                UI.msgOut.textContent = `Run with Base-Field=${fieldVal}`;
                Config.code.fieldVal = fieldVal;
                Module = await loadWasm(fieldVal, 1);  
            }
            /* "calledRun" - Internal Emscripten state flag, used to avoid double initialization */
            console.log(Object.keys(Module));
            const dataNew = getWasmData(Module);
            const dataCacheKeys = updateCacheData();
            plotSelectedData(dataNew, dataCacheKeys);

            UI.runOut.textContent = "Done ✔";

        } catch (e) {
            /* full error msg */
            UI.errOut.textContent = e.message;
        }
    });

    UI.exportButton.addEventListener("click", () => {
        const fileName = UI.fileName.value;
        let fileHandler;
        let fileHandlerTypeFormat = "";

        UI.fileOut.textContent = "";
        /* Assertion for name file */
        if (!fileName.endsWith(".csv") && !fileName.endsWith(".tex")) {
            UI.fileOut.textContent = "Please rename with format .csv or .tex";
        }

        if (fileName.endsWith(".csv")) {
            fileHandler = exportCacheDataToCSV();
            fileHandlerTypeFormat = "text/csv";
        } else if (fileName.endsWith(".tex")) {
            fileHandler = exportCacheDataToPGF();
            fileHandlerTypeFormat = "text/x-tex";
        }
        const blob = new Blob([fileHandler], { type: fileHandlerTypeFormat });    
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });
});

