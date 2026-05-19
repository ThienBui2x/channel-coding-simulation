import { SERVER } from './home-config.js'
import { dataCache } from './home-config.js'
import { toUnderscore } from './home-utils.js'
import { getCodeColor } from './home-plot.js'

let colorIndex = 1;     /* Global Color Index Counter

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
    // Construct unique key for each run
    const key_prefix = `${Code.label}<F${Code.fieldVal}>`;  
    let key_infix = ``;
    if (Code.paramVal != 0) key_infix = `(${Code.paramName} ${Code.paramVal})`;
    const key_posfix = `(${Code.decTypeName}) (Goal ${Code.goalVal}-Bit-errors)`;
    const key = `${key_prefix} ${key_infix} ${key_posfix}`;

    let dataNew = {
        data: {
            bitErr: {
                name: "Bit-Err",
                value: 0.0,
                color: ""
            },
            wordErr: {
                name: "Word-Err",
                value: 0.0,
                color: ""
            },
            codeLen: 0,
            codeDim: 0
        }
    };

    if (dataCache[key]) {
        console.log("Using webpage cached data");
        dataNew.data = dataCache[key].data;
        return dataNew;
    }

    // call WASM module
    console.log("Run new data");
    let res = Code.run(Module, Code.paramVal, Code.goalVal, Code.decType);

    const newName = `${Code.label} [F${Code.fieldVal}; ${res.codeLen}, ${res.codeDim}]_${Code.decTypeName}`;
    dataNew.data.bitErr.name = `Bit-Error ${newName}`;
    dataNew.data.bitErr.value = res.bitErr;
    dataNew.data.wordErr.name = `Word-Error ${newName}`;
    dataNew.data.wordErr.value = res.wordErr;
    dataNew.data.codeLen = res.codeLen;
    dataNew.data.codeDim = res.codeDim;

    // Assign color for each dataset
    dataNew.data.bitErr.color = getCodeColor(colorIndex++);
    dataNew.data.wordErr.color = getCodeColor(colorIndex++);

    // store in dataCache  
    dataCache[key] = {
        data: {
            bitErr: {
                name: dataNew.data.bitErr.name,
                value: dataNew.data.bitErr.value,
                color: dataNew.data.bitErr.color
            },
            wordErr: {
                name: dataNew.data.wordErr.name,
                value: dataNew.data.wordErr.value,
                color: dataNew.data.wordErr.color
            },
            codeLen: dataNew.data.codeLen,
            codeDim: dataNew.data.codeDim
        },
    };
    return dataNew;
}