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
    const key_posfix = `(${Code.decName}) (${Code.typeName}) (Goal ${Code.goalVal}-Bit-errors)`;
    const key = `${key_prefix} ${key_infix} ${key_posfix}`;

    let dataNew = {
        bitErr: {
            name: "Bit-Err",
            value: 0.0,
            color: "",
            lineType: "solid"
        },
        wordErr: {
            name: "Word-Err",
            value: 0.0,
            color: "",
            lineType: "dash"
        },
        codeLen: 0,
        codeDim: 0,
        decType: Code.decName
    };

    /* Check the data availablity */ 
    if (dataCache[key]) {
        console.log("Using webpage cached data");
        dataNew = dataCache[key];
        return dataNew;
    }

    // call WASM module
    console.log("Run new data");
    let res = Code.run(Module, Code.paramVal, Code.goalVal, Code.decType, Code.isSim);

    const newName = `${Code.label} [F${Code.fieldVal}; ${res.codeLen}, ${res.codeDim}] ${Code.decName} (${Code.typeName})`;
    dataNew.bitErr.name = `Bit-Error ${newName}`;
    dataNew.bitErr.value = res.bitErr;
    dataNew.wordErr.name = `Word-Error ${newName}`;
    dataNew.wordErr.value = res.wordErr;
    dataNew.codeLen = res.codeLen;
    dataNew.codeDim = res.codeDim;

    /* Assign color for each dataset */
    dataNew.bitErr.color = getCodeColor(colorIndex++);
    dataNew.wordErr.color = getCodeColor(colorIndex++);

    /* store in dataCache */ 
    dataCache[key] = {
        bitErr: {
            name: dataNew.bitErr.name,
            value: dataNew.bitErr.value,
            color: dataNew.bitErr.color,
            lineType: dataNew.bitErr.lineType
        },
        wordErr: {
            name: dataNew.wordErr.name,
            value: dataNew.wordErr.value,
            color: dataNew.wordErr.color,
            lineType: dataNew.wordErr.lineType
        },
        codeLen: dataNew.codeLen,
        codeDim: dataNew.codeDim,
        decType: dataNew.decType
    };

    return dataNew;
}