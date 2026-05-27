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
    const urlReqPrefix = `${SERVER}/job?`;
    const fieldVal = extFieldVal ** (1/polyDeg);
    console.log("Base fieldVal is: ", fieldVal);
    const fortmatPolyVec = toUnderscore(polyVec);
    const urlReqStr = `${urlReqPrefix}fieldVal=${fieldVal}&polyDeg=${polyDeg}&polyVec=${fortmatPolyVec}`;
    
    /* 1st Fetch to create Job from server */
    const reqJob = await fetch(urlReqStr);
    const resJob = await reqJob.json();
    const jobId = resJob.jobId;
    
    /* 2nd Fetch to poll Job's results from server */
    let res;
    while (true) {
        res = await fetch(`${SERVER}/job/${jobId}`);
        const contentType = res.headers.get("content-type") || "";
        /* compilation finished -> got JS file */
        if (contentType.includes("javascript")) {
            break;
        }
        /* otherwise job state JSON */
        const stateData = await res.json();
        // console.log("Job state:", stateData.state);

        /* Job failure capture */
        if (stateData.state === "failed") {
            throw new Error("Compilation failed" || stateData.error);
        }
        /* wait 1 second before polling again */
        await new Promise(r => setTimeout(r, 1000));
    }

    /* Locate the matching 'output' (a.k.a 'output') directory */
    const base = `${SERVER}/output/wasm/finiteField_${extFieldVal}/polyVector_${fortmatPolyVec}/`;

    /* HTTP failure capture */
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
