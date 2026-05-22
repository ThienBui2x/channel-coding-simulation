import { SERVER, UI, Config } from './home-config.js'
import { dataCache } from './home-config.js'
import { toUnderscore } from './home-utils.js'
import { getCodeColor } from './home-plot.js'

let colorIndex = 1;     /* Global Color Index Counter */

/* "async" - enable 'await' usage inside 
 *  => The function returns a Promise, not a specific data type
*/
export async function loadWasm(fieldVal, polyDeg, polyVec = "0") {
    const urlReqPrefix = `${SERVER}/wasm?`;
    const fortmatPolyVec = toUnderscore(polyVec)
    const urlReqStr = `${urlReqPrefix}fieldVal=${fieldVal}&polyDeg=${polyDeg}&polyVec=${fortmatPolyVec}`;
    const extFieldVal = fieldVal ** polyDeg;

    /* Locate the matching 'wasm-files' (a.k.a 'output') directory */
    const base = `${SERVER}/wasm-files/finiteField_${extFieldVal}/polyVector_${fortmatPolyVec}/`;

    /* Fetch loader with forwarded error messages */
    const res = await fetch(urlReqStr);

    if (!res.ok) {
        const errData = await res.json(); 
        /* Error is thrown to outer try..catch */
        throw new Error(errData.error || errData.message);
    }
    const jsCode = await res.text();

    /* Evaluate loader → factory (use exact EXPORT_NAME here) */
    const ModuleFactory = new Function(jsCode + "; return createModule;")();

    /* Instantiate with custom wasm path */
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

export function getWasmData(Module) {
    /* Construct unique key for each run */
    const key_prefix = `${Config.code.type}<F${Config.code.fieldVal}>`;  
    let key_infix = ``;
    if (Config.code.type != "Gol") key_infix = `(Param: ${Config.code.paramVal})`;
    const key_posfix = `(${UI.decode.value}) (${UI.typeRunning.value}) (Goal ${Config.sim.goalVal}-Bit-errors)`;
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
        decType: UI.decode.value
    };

    /* Check the data availablity */ 
    if (dataCache[key]) {
        console.log("Using webpage cached data");
        dataNew = dataCache[key];
        return dataNew;
    }

    /* Call binded WASM module */
    console.log("Run new data");
    const simCfg = {
        errorBitsGoal : Number(Config.sim.goalVal),
        maxTotalBits : Number(Config.sim.maxVal)
    };
    const codeCfg = {
        type : String(Config.code.type),
        param: Number(Config.code.paramVal),
        decType : Number(Config.code.decType),
        isSim : Boolean(Config.code.isSim)
    };
    // console.log(simCfg.errorBitsGoal);
    // console.log(simCfg.maxTotalBits);
    // console.log(codeCfg.type);
    // console.log(codeCfg.param);
    // console.log(codeCfg.decType);
    // console.log(codeCfg.isSim);

    let res = Module.getBERData(simCfg, codeCfg);

    const newName = `${Config.code.type} [F${Config.code.fieldVal}; ${res.codeLen}, ${res.codeDim}] ${UI.decode.value} (${UI.typeRunning.value})`;
    dataNew.bitErr.name = `Bit-Error ${newName}`;
    dataNew.bitErr.value = res.bitErr;
    /* Bhattacharyya Bound as wordErr in Binary field - ML Decoding */
    if (Config.code.fieldVal === 2 && Config.code.decType === 0 && Boolean(Config.code.isSim) === false) {     
        dataNew.wordErr.name = `Bhattacharyya Bound of ${Config.code.type} [F${Config.code.fieldVal}; ${res.codeLen}, ${res.codeDim}]`;
    }
    else dataNew.wordErr.name = `Word-Error ${newName}`;
    dataNew.wordErr.value = res.wordErr;
    dataNew.codeLen = res.codeLen;
    dataNew.codeDim = res.codeDim;

    /* Assign color for each dataset */
    dataNew.bitErr.color = getCodeColor(colorIndex++);
    dataNew.wordErr.color = getCodeColor(colorIndex++);

    /* Store in dataCache */ 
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