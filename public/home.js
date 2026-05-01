import { codeConfig, SERVER, EbNO } from './home-config.js'
import { loadWasmForUser } from './wasm-service.js'

document.getElementById("run-btn").addEventListener("click", async () => {
    const fieldVal = document.getElementById("user-select").value;
    const out = document.getElementById("output");

    out.textContent = "Loading...";

    try {
        const Module = await loadWasmForUser(fieldVal);
        const result = Module.hello_user();
        out.textContent = result;
    } catch (e) {
        // console.error(e);
        /* full error msg */
        // out.textContent = e.message;

        /* portion of error msg */
        const shortMsg = (e.message || "")
            .split("\n")
            .slice(0, 5)
            .join("\n");
        out.textContent = shortMsg;
    }
});