import { toUnderscore, polyVecToDeg } from './home-utils.js'

const SERVER = "https://obtrusive-irritably-resonant.ngrok-free.dev"; 

onmessage = async (e) => {
    const msg = e.data;
    const fieldVal = msg.Config.code.fieldVal;
    const polyDeg = msg.Config.poly.deg;
    const polyVec = msg.Config.poly.vec; 
    let Module;  
    try {
        switch (msg.type) {
            case "POLY_CALC_EVENT":
                if (msg.isPolyDegBoxChecked === true) {
                    Module = await loadWasm(fieldVal, 1); 
                    const polyVec = Module.get_irr_poly_coe(polyDeg);
                    postMessage ({
                        type: "POLY_VEC_CALC",
                        success: true,
                        polyVec
                    }); 
                }
                if (msg.isPolyVecDecChecked === true) {
                    /* Directly convert to polyDeg without loading Wasm module */
                    const polyDec = polyVecToDeg(polyVec);
                    postMessage ({
                        type: "POLY_DEG_CALC",
                        success: true,
                        polyDec
                    }); 
                }
                break;

            case "RUN_EVENT":
                if (msg.isExtended === true) {
                    /* Field now is extended */  
                    Module = await loadWasm(fieldVal, polyDeg, polyVec);  
                } else {
                    Module = await loadWasm(fieldVal, 1);  
                }
                /* "calledRun" - Internal Emscripten state flag, 
                 * used to avoid double initialization 
                 */
                console.log(Object.keys(Module));

                const simCfg = {
                    errorBitsGoal : Number(msg.Config.sim.goalVal),
                    maxTotalBits : Number(msg.Config.sim.maxVal)
                };
                const codeCfg = {
                    type : String(msg.Config.code.type),
                    param: Number(msg.Config.code.paramVal),
                    simType: Number(msg.Config.code.simType),
                    decType : Number(msg.Config.code.decType),
                    isSim : Boolean(msg.Config.code.isSim)
                };   

                const wasmRaw = Module.getBERData(simCfg, codeCfg);  
                
                /* Convert to JS Array to be properly copied by Worker */
                const wasmData = {
                    codeLen: wasmRaw.codeLen,
                    codeDim: wasmRaw.codeDim,
                    bitErr: Array.from(wasmRaw.bitErr),
                    wordErr: Array.from(wasmRaw.wordErr)
                };

                postMessage ({
                    type: "RUN_EVENT",
                    success: true,
                    wasmData
                });  
                break;          
        }
    } catch (err) {
        /* full error msg */
        postMessage ({
            success: false,
            errorMsg: err.message
        });
    }    
};

/* "async" - enable 'await' usage inside 
 *  => The function returns a Promise, not a specific data type
*/
export async function loadWasm(extFieldVal, polyDeg, polyVec = "0") {
    const urlReqPrefix = `${SERVER}/wasm?`;
    const fieldVal = extFieldVal ** (1/polyDeg);
    console.log("Base fieldVal is: ", fieldVal);
    const fortmatPolyVec = toUnderscore(polyVec);
    const urlReqStr = `${urlReqPrefix}fieldVal=${fieldVal}&polyDeg=${polyDeg}&polyVec=${fortmatPolyVec}`;
    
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
