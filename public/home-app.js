const SERVER = "http://localhost:3000"; 
// later: replace with your ngrok / VPS URL

async function loadWasmForUser(x) {
    const base = `${SERVER}/wasm-files/hello-code/user_${x}/`;

    // 1) fetch loader
    /* fetch() - to request data to server */
    /* '${SERVER}/wasm' - is the URL prefix route path - see Step 7 in server.js */
    /* '?' - everything after this is query parameter */
    /* 'x=${x} - key-value pair */
    /* '&' - to chain multiple key-value pairs */
    
    const res = await fetch(`${SERVER}/wasm?x=${x}`);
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
    const x = document.getElementById("user-select").value;
    const out = document.getElementById("output");

    out.textContent = "Loading...";

    try {
        const Module = await loadWasmForUser(x);
        const result = Module.hello_user();
        out.textContent = result;
    } catch (e) {
        console.error(e);
        out.textContent = "Error";
    }
});