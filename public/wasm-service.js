import { SERVER } from './home-config.js'
import { dataCache } from './home-config.js'

/* "async" - enable 'await' usage inside 
 *  => The function returns a Promise, not a specific data type
*/
export async function loadWasm(fieldVal) {
    const base = `${SERVER}/wasm-files/finiteField_${fieldVal}/`;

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
    /* "locateFile" - Emscripten runtime hook, used to hook the wanted .wasm */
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

export function getWasmData(Module, Code) {
    // unique key for each run
    const key = `${Code.label}_${Code.paramVal}_${Code.powerVal}_${Code.stepVal}`;  
    let dataNew = {
        name: key,
        data: 0,
        steps: Code.stepVal
    };

    if (dataCache[key]) {
        console.log("Using webpage cached data");
        dataNew.data = dataCache[key].data;
        return dataNew;
    }

    // call WASM module
    console.log("Run new data");
    let p_err = Code.run(Module, Code.paramVal, Code.powerVal, Code.stepVal);
    dataNew.data = p_err;

    // dataCache[key] = p_err;  // store in dataCache
    dataCache[key] = {
        data: p_err,
        steps: Code.stepVal
    };
    return dataNew;
}