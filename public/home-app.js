const SERVER = "https://obtrusive-irritably-resonant.ngrok-free.dev"; 
// later: replace with your ngrok / VPS URL

async function loadWasmForUser(fieldVal) {
    const base = `${SERVER}/wasm-files/hello-code/user_${fieldVal}/`;

    // 1) fetch loader with forwarded error messages  
    const res = await fetch(`${SERVER}/wasm?fieldVal=${fieldVal}`);

    if (!res.ok) {
        const errData = await res.json(); 

        // throw error to the try..catch
        throw new Error(errData.error || errData.message);
    }
    const jsCode = await res.text();

    // 2) evaluate loader → factory
    const ModuleFactory = new Function(jsCode + "; return createModule;")();

    // 3) instantiate with custom wasm path
    const Module = await ModuleFactory({
        locateFile: (path) => {
            if (path.endsWith(".wasm")) {
                return base + path;
            }
            return path;
        }
    });

    return Module;
}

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