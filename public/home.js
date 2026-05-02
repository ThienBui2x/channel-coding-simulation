import { codeConfig, SERVER, EbNO,  } from './home-config.js'
import { dataCache } from './home-config.js'
import { loadWasm, getWasmData } from './wasm-service.js'
import { plotSelectedData } from './home-plot.js'

// To give us DOM safe, Plotly script is loaded and HTML Structure exists
window.addEventListener("load", () => {


    document.getElementById("run-btn").addEventListener("click", async () => {
        const fieldVal = parseInt(document.getElementById("field-select").value);
        const Code = codeConfig[document.getElementById("code-select").value];

        Code.paramVal = parseInt(document.getElementById(Code.labelParam).value);
        Code.powerVal = parseInt(document.getElementById("power-select").value);
        Code.stepVal = parseInt(document.getElementById("step-select").value);
        
        const out = document.getElementById("output");

        out.textContent = "Loading...";

        try {
            const Module = await loadWasm(fieldVal);

            /* "locateFile" - Emscripten runtime hook, used to hook the wanted .wasm */
            /* "calledRun" - Internal Emscripten state flag, used to avoid double initialization */
            console.log(Object.keys(Module));

            const result = Module.hello_user();
            out.textContent = result;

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
});

function updateCacheData() {
    const dataCacheSelect = document.getElementById('data-select');
    // Select Keys before the Dropdown rebuilds 
    const dataCacheKeys = Array.from(dataCacheSelect.selectedOptions).map(opt => opt.value);
    // rebuild dropdown from cache
    dataCacheSelect.innerHTML = "";

    Object.keys(dataCache).forEach(key => {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = key;
        dataCacheSelect.appendChild(opt);
    });
    return dataCacheKeys;
}

