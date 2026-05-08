import { SERVER } from './home-config.js'
import { dataCache } from './home-config.js'
import { toUnderscore } from './home-utils.js'

/* "async" - enable 'await' usage inside 
 *  => The function returns a Promise, not a specific data type
*/
export async function loadWasm(fieldVal, polyDeg, polyVec = "0") {
    const urlReqPrefix = `${SERVER}/wasm?`;
    const fortmatPolyVec = toUnderscore(polyVec)
    const urlReqStr = `${urlReqPrefix}fieldVal=${fieldVal}&polyDeg=${polyDeg}&polyVec=${fortmatPolyVec}`;
    const extFieldVal = fieldVal ** polyDeg;

    // Locate the matching 'wasm-files' (a.k.a 'output') directory 
    const base = `${SERVER}/wasm-files/finiteField_${extFieldVal}/polyVector_${fortmatPolyVec}/`;

    // 1) fetch loader with forwarded error messages  
    const res = await fetch(urlReqStr);

    if (!res.ok) {
        const errData = await res.json(); 

        // throw error to the try..catch
        throw new Error(errData.error || errData.message);
    }
    const jsCode = await res.text();

    // 2) evaluate loader → factory (use exact EXPORT_NAME here)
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
    const key = `${Code.label}<${Code.fieldVal}> (${Code.paramVal}_${Code.powerVal}_${Code.stepVal})`;  
    let dataNew = {
        data: {
            bitErr: {
                name: "Bit-Err",
                value: 0.0,
            },
            wordErr: {
                name: "Word-Err",
                value: 0.0,
            },
        },
        power: Code.powerVal,
        steps: Code.stepVal
    };

    if (dataCache[key]) {
        console.log("Using webpage cached data");
        dataNew.data = dataCache[key].data;
        return dataNew;
    }

    // call WASM module
    console.log("Run new data");
    let res = Code.run(Module, Code.paramVal, Code.powerVal, Code.stepVal);

    const newName = `${Code.label} [F${Code.fieldVal}; ${res.codeLen}, ${res.codeDim}]`;
    dataNew.data.bitErr.name = `Bit-Error ${newName}`;
    dataNew.data.bitErr.value = res.bitErr;
    dataNew.data.wordErr.name = `Word-Error ${newName}`;
    dataNew.data.wordErr.value = res.wordErr;

    console.log("Code Length: ", res.codeLen);
    console.log("Code Dim: ", res.codeDim);
    console.log("Bit error: ", res.bitErr);
    console.log("Word error: ", res.wordErr);

    // store in dataCache  
    dataCache[key] = {
        data: {
            bitErr: {
                name: dataNew.data.bitErr.name,
                value: dataNew.data.bitErr.value,
            },
            wordErr: {
                name: dataNew.data.wordErr.name,
                value: dataNew.data.wordErr.value 
            },
        },
        power: dataNew.power,
        steps: dataNew.steps
    };
    return dataNew;
}