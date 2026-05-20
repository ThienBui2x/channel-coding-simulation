import { DecName, TypeName, fieldConfig, codeConfig, SERVER, EbNO } from './home-config.js'
import { loadWasm, getWasmData } from './wasm-service.js'
import { plotSelectedData } from './home-plot.js'
import { updateCacheData, exportCacheDataToPGF } from './home-data.js'
import { isPrime, polyVecToDeg } from './home-utils.js'

// To give us DOM safe, Plotly script is loaded and HTML Structure exists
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

        if (!isPrime(fieldVal)) {
            polyOut.textContent = "Please Select Prime Field Number!";
            return;
        }

        polyOut.textContent = "Calculating...";

        try {
            if (degBox.checked === true) {
                Module = await loadWasm(fieldVal, 1);   // Fixed polyDeg = 1
                /* "calledRun" - Internal Emscripten state flag, used to avoid double initialization */
                console.log(Object.keys(Module));

                // console.log("type:", typeof dataNew.get(0));
                // for (let i = 0; i < dataNew.size(); i++) {
                //     console.log(dataNew.get(i));
                // }
                polyVec.value = Module.get_irr_poly_coe(parseInt(polyDeg.value, 10));
            }

            // Directly convert to polyDeg without loading Wasm module
            if (vecBox.checked === true) {
                polyDeg.value = polyVecToDeg(polyVec.value);
            }

            polyOut.textContent = "Done ✔";

            /* Store to fieldConfig */
            fieldConfig.fieldVal = fieldVal;
            fieldConfig.polyDeg = parseInt(polyDeg.value, 10);
            fieldConfig.polyVec = polyVec.value;
            fieldConfig.setFlag = true;

        } catch (e) {
            /* full error msg */
            errOut.textContent = e.message;

            /* portion of error msg */
            // const shortMsg = (e.message || "")
            //     .split("\n")
            //     .slice(0, 5)
            //     .join("\n");
            // polyOut.textContent = shortMsg;
        }

    });

    document.getElementById("run-btn").addEventListener("click", async () => {
        const enExtFieldBox = document.getElementById("enExtField"); 
        const codeSelect = document.getElementById("code-select").value;
        const decSelect = document.getElementById("decoding-select").value;
        const fieldVal = parseInt(document.getElementById("field-select").value);
        const polyDeg =parseInt(document.getElementById("polyDeg-select").value);

        const runOut = document.getElementById("run-output");
        
        msgOut.textContent = "";
        runOut.textContent = "Plotting ...";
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
        }

        
        const Code = codeConfig[codeSelect];
        
        if (Code.paramLabel != "") {
            Code.paramVal = parseInt(document.getElementById(Code.paramLabel).value);
        }
        Code.goalVal = parseInt(document.getElementById("goal-select").value);
        Code.decType = parseInt(decSelect);
        Code.decName = DecName[Code.decType];
        Code.isSim = parseInt(document.getElementById("type-select").value);
        Code.typeName = TypeName[Code.isSim];

        // Load the fieldConfig
        /* Users don't care about Polynomial calculation */
        /* -> Use fieldVal directly from users           */
        let fieldValCfg = fieldVal;
        let polyDegCfg = 1;
        let polyVecCfg = "0";
        if (enExtFieldBox.checked  === true)  {// Users care about Polynomial calculation
            if (fieldConfig.setFlag === false) {
                msgOut.textContent = "";
                runOut.textContent = "Please Calculate Polynomal Vec/Deg first";
                return;
            }
            fieldValCfg = fieldConfig.fieldVal; 
            polyDegCfg = fieldConfig.polyDeg;  
            polyVecCfg = fieldConfig.polyVec;
            fieldConfig.setFlag = false;

            msgOut.textContent = `Run with Field=${fieldValCfg} & Deg=${polyDegCfg} & Vec=${polyVecCfg}`;
        }

        Code.fieldVal = fieldValCfg ** polyDegCfg;
                                  
        try {
            /* Reload again in case Finite Field changed after Calc Poly Vec/Deg */
            Module = await loadWasm(fieldValCfg, polyDegCfg, polyVecCfg);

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
        // const csvHandler = exportCacheDataToCSV();
        // let fileName = document.getElementById("file-name").value;
        // const fileOut = document.getElementById("file-output");

        // if (!fileName.endsWith(".csv")) {
        //     fileName += ".csv";
        // }

        // if (csvHandler.trim() != "") {
        //     const blob = new Blob([csvHandler], { type: "text/csv" });
        //     const url = URL.createObjectURL(blob);

        //     const a = document.createElement("a");
        //     a.href = url;
        //     a.download = fileName;
        //     document.body.appendChild(a);
        //     a.click();
        //     document.body.removeChild(a);

        //     URL.revokeObjectURL(url);
        // } else {
        //     fileOut.textContent = "No data to export!";
        // }

        const texHandler = exportCacheDataToPGF();
        let fileName = document.getElementById("file-name").value;
        const fileOut = document.getElementById("file-output");

        if (!fileName.endsWith(".tex")) {
            fileName += ".tex";
        }
        if (texHandler.trim() !== "") {
            const blob = new Blob([texHandler], { type: "text/x-tex" });
            const url = URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);

            URL.revokeObjectURL(url);
        } else {
            fileOut.textContent = "No data to export!";
        }
    });
});

