import { codeConfig, SERVER, EbNO,  } from './home-config.js'
import { loadWasm, getWasmData } from './wasm-service.js'
import { plotSelectedData } from './home-plot.js'
import { updateCacheData, exportCacheDataToCSV } from './home-data.js'

// To give us DOM safe, Plotly script is loaded and HTML Structure exists
window.addEventListener("load", () => {

    const out = document.getElementById("output");

    document.getElementById("run-btn").addEventListener("click", async () => {
        const fieldVal = parseInt(document.getElementById("field-select").value);
        const Code = codeConfig[document.getElementById("code-select").value];

        if (Code.labelParam != "") {
            Code.paramVal = parseInt(document.getElementById(Code.labelParam).value);
        }
        Code.powerVal = parseInt(document.getElementById("power-select").value);
        Code.stepVal = parseInt(document.getElementById("step-select").value);

        out.textContent = "Loading...";

        try {
            const Module = await loadWasm(fieldVal);

            /* "calledRun" - Internal Emscripten state flag, used to avoid double initialization */
            console.log(Object.keys(Module));

            const dataNew = getWasmData(Module, Code);

            // console.log("type:", typeof dataNew.data.get(0));
            // for (let i = 0; i < dataNew.data.size(); i++) {
            //     console.log(dataNew.data.get(i));
            // }

            const dataCacheKeys = updateCacheData();
            plotSelectedData(dataNew, dataCacheKeys);

            out.textContent = "Done ✔";

        } catch (e) {
            /* full error msg */
            out.textContent = e.message;

            /* portion of error msg */
            // const shortMsg = (e.message || "")
            //     .split("\n")
            //     .slice(0, 5)
            //     .join("\n");
            // out.textContent = shortMsg;
        }
    });

    document.getElementById("export-btn").addEventListener("click", () => {
        const csvHandler = exportCacheDataToCSV();
        const fileName = document.getElementById("csv-name").value;

        if (!fileName.endsWith(".csv")) {
            fileName += ".csv";
        }

        if (csvHandler != "") {
            const blob = new Blob([csvHandler], { type: "text/csv" });
            const url = URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = url;
            a.download = fileName;
            a.click();

            URL.revokeObjectURL(url);
        } else {
            out.textContent = "No data to export!";
        }
    });
});

