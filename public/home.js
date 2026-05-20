import { DecName, TypeName, codeConfig, SERVER, EbNO } from './home-config.js'
import { loadWasm, getWasmData } from './wasm-service.js'
import { plotSelectedData } from './home-plot.js'
import { updateCacheData, exportCacheDataToCSV, exportCacheDataToPGF } from './home-data.js'
import { isPrime, polyVecToDeg } from './home-utils.js'

/* To give us DOM safe, Plotly script is loaded and HTML Structure exists */
window.addEventListener("load", () => {

    let Module;
    const errOut = document.getElementById("error-output");
    const msgOut = document.getElementById("msg-output");
    
    document.getElementById("poly-btn").addEventListener("click", async () => {
        const fieldVal = parseInt(document.getElementById("field-select").value);
        const polyDeg = document.getElementById("polyDeg-select");
        const polyVec = document.getElementById("polyVec-select");
        const vecBox = document.getElementById("polyVecBox");
        const degBox = document.getElementById("polyDegBox");
        const polyOut = document.getElementById("poly-output");

        polyOut.textContent = "";
        
        /* Assertion input parameters */
        if (!isPrime(fieldVal)) {
            polyOut.textContent = "Please Select Prime Field Number!";
            return;
        }

        polyOut.textContent = "Calculating...";

        try {
            if (degBox.checked === true) {
                Module = await loadWasm(fieldVal, 1);   // Fixed polyDeg = 1
                polyVec.value = Module.get_irr_poly_coe(parseInt(polyDeg.value, 10));
            }

            // Directly convert to polyDeg without loading Wasm module
            if (vecBox.checked === true) {
                polyDeg.value = polyVecToDeg(polyVec.value);
            }

            polyOut.textContent = "Done ✔";
        } catch (e) {
            /* portion of error msg */
            const shortMsg = (e.message || "")
                .split("\n")
                .slice(0, 5)
                .join("\n");
            polyOut.textContent = shortMsg;
        }

    });

    document.getElementById("run-btn").addEventListener("click", async () => {
        const enExtFieldBox = document.getElementById("enExtField"); 
        const codeSelect = document.getElementById("code-select").value;
        const decSelect = document.getElementById("decoding-select").value;
        const fieldVal = parseInt(document.getElementById("field-select").value);
        const polyDeg = parseInt(document.getElementById("polyDeg-select").value);
        const polyVec = document.getElementById("polyVec-select").value;
        const typeVal = parseInt(document.getElementById("type-select").value);

        const runOut = document.getElementById("run-output");
        
        msgOut.textContent = "";
        runOut.textContent = "";
        errOut.textContent = "";

        /* Assertion input parameters */
        if (codeSelect === "") {
            runOut.textContent = "Please Select Code!";
            return;
        }
        if (!isPrime(fieldVal)) {
            runOut.textContent = "Please Select Prime Field Number!";
            return;
        }
        if (decSelect === "") {
            runOut.textContent = "Please Select Decoding Type!";
            return;
        }
        /* Calc type for only F2 */
        if (typeVal === 0)  {
            if (enExtFieldBox.checked === true || fieldVal != 2) {
                runOut.textContent = "Calculation type is now only for Binary field";
                return;
            }
        }

        
        const Code = codeConfig[codeSelect];
        if (Code.paramLabel != "") {
            Code.paramVal = parseInt(document.getElementById(Code.paramLabel).value);
        }
        Code.goalVal = parseInt(document.getElementById("goal-select").value);
        Code.decType = parseInt(decSelect);
        Code.decName = DecName[Code.decType];
        Code.isSim = typeVal;
        Code.typeName = TypeName[Code.isSim];
                    
        try {
            /* 
             * Assume the input Polynomal data is correct 
             * Inpropriated data will trigger error msg from library 
             */
            runOut.textContent = "Plotting ...";
            if (enExtFieldBox.checked  === true) {
                msgOut.textContent = `Run with Base-Field=${fieldVal} & Deg=${polyDeg} & Vec=${polyVec}`;
                Code.fieldVal = fieldVal ** polyDeg;    /* Field now is extended */
                Module = await loadWasm(fieldVal, polyDeg, polyVec);  
            } else {
                msgOut.textContent = `Run with Base-Field=${fieldVal}`;
                Code.fieldVal = fieldVal;
                Module = await loadWasm(fieldVal, 1);  
            }
            /* "calledRun" - Internal Emscripten state flag, used to avoid double initialization */
            console.log(Object.keys(Module));
            const dataNew = getWasmData(Module, Code);
            const dataCacheKeys = updateCacheData();
            plotSelectedData(dataNew, dataCacheKeys);

            runOut.textContent = "Done ✔";

        } catch (e) {
            /* full error msg */
            errOut.textContent = e.message;
        }
    });

    document.getElementById("export-btn").addEventListener("click", () => {
        let fileName = document.getElementById("file-name").value;
        const fileOut = document.getElementById("file-output");
        let fileHandler;
        let fileHandlerTypeFormat = "";

        fileOut.textContent = "";
        /* Assertion for name file */
        if (!fileName.endsWith(".csv") && !fileName.endsWith(".tex")) {
            fileOut.textContent = "Please rename with format .csv or .tex";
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

