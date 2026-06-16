import { toUnderscore, polyVecToDeg } from './home-utils.js'

const SERVER = "https://obtrusive-irritably-resonant.ngrok-free.dev"; 

onmessage = async (e) => {
    const msg = e.data;
    // const fieldVal = msg.Config.code.fieldVal;
    // const polyDeg = msg.Config.poly.deg;
    // const polyVec = msg.Config.poly.vec; 
    let Module;  
    try {
        switch (msg.type) {
            case "POLY_CALC_EVENT":
                if (msg.isPolyDegBoxChecked === true) {
                    /* Always run with non-extend mode */
                    Module = await loadWasm(false, msg.Config); 
                    const polyVec = Module.get_irr_poly_coe(msg.Config.poly.deg);
                    postMessage ({
                        type: "POLY_VEC_CALC",
                        success: true,
                        polyVec
                    }); 
                }
                if (msg.isPolyVecDecChecked === true) {
                    /* Directly convert to polyDeg without loading Wasm module */
                    const polyDeg = polyVecToDeg(msg.Config.poly.vec);
                    postMessage ({
                        type: "POLY_DEG_CALC",
                        success: true,
                        polyDeg
                    }); 
                }
                break;

            case "RUN_EVENT":
                Module = await loadWasm(msg.isExtended, msg.Config);  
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
                    order: Number(msg.Config.code.orderVal),
                    matType: String(msg.Config.code.matrix.type),
                    matrix: String(msg.Config.code.matrix.value),                    
                    simType: Number(msg.Config.code.simType),
                    decType : Number(msg.Config.code.decType),
                    isSys: Boolean(msg.Config.code.isSys),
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
                
            case "SCHEDULE_EVENT":
                const jobId = await scheduleNative (msg.isExtended, msg.Config, msg.email);
                postMessage ({
                    type: "SCHEDULE_EVENT",
                    success: true,
                    jobId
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

async function loadWasm(isExtended, Config) {    
    const urlReqPrefix = `${SERVER}/wasm?`;

    let urlReqStr = `${urlReqPrefix}fieldVal=${Config.code.fieldVal}&polyDeg=${1}&polyVec=${"0"}`;
    let fortmatPolyVec = toUnderscore("0");
    if (isExtended === true) {
        const baseFieldVal = Config.code.fieldVal ** (1/Config.poly.deg);
        fortmatPolyVec = toUnderscore(Config.poly.vec);
        urlReqStr = `${urlReqPrefix}fieldVal=${baseFieldVal}&polyDeg=${Config.poly.deg}&polyVec=${fortmatPolyVec}`;
    }
   
    /* 1st Fetch to create Job from server */
    const reqJob = await fetch(urlReqStr);
    const resJob = await reqJob.json();
    const jobId = resJob.jobId;
    
    /* 2nd Fetch to poll Job's results from server */
    let res;
    while (true) {
        res = await fetch(`${SERVER}/wasm/${jobId}`);
        const contentType = res.headers.get("content-type") || "";
        /* compilation finished -> got JS file */
        if (contentType.includes("javascript")) {
            break;
        }
        /* otherwise job state JSON */
        const stateData = await res.json();
        console.log("Job state:", stateData.state);

        /* Job failure capture */
        if (stateData.state === "failed") {
            throw new Error("Compilation failed" || stateData.error);
        }
        /* wait 1 second before polling again */
        await new Promise(r => setTimeout(r, 1000));
    }

    /* Locate the matching 'output' (a.k.a 'output') directory */
    const base = `${SERVER}/output/wasm/finiteField_${Config.code.fieldVal}/polyVector_${fortmatPolyVec}/`;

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

async function scheduleNative (isExtended, Config, email) {
    const urlReqStr = `${SERVER}/native?`;
    const simCfg = {
        errorBitsGoal : Number(Config.sim.goalVal),
        maxTotalBits : Number(Config.sim.maxVal)
    };
    const codeCfg = {
        type : String(Config.code.type),
        param: Number(Config.code.paramVal),
        order: Number(Config.code.orderVal),
        matType: String(Config.code.matrix.type),
        matrix: String(Config.code.matrix.value),
        simType : Number(Config.code.simType),
        decType : Number(Config.code.decType),
        isSys: Boolean(Config.code.isSys),
        isSim : Boolean(Config.code.isSim)
    }; 
    if (isExtended === false) {
        Config.poly.deg = 1;
        Config.poly.vec = "0";
    }
    const baseFieldVal = Config.code.fieldVal ** (1/Config.poly.deg);
    const fortmatPolyVec = toUnderscore(Config.poly.vec);
    const req = {
        fieldVal: baseFieldVal,
        polyDeg: Config.poly.deg,
        polyVec: fortmatPolyVec,
        extFieldVal : Config.code.fieldVal,
        matrixHash : Config.code.matrix.hash,
        simCfg: simCfg,
        codeCfg: codeCfg,
        email: email
    }
    /* 1st Fetch -> Create Job */
    /* Header indicates JSON fortmat is requested */
    const reqJob = await fetch (
        urlReqStr, 
        {
            method: "POST",
            headers: {"content-type": "application/json"},
            body: JSON.stringify(req)
        }
    );
    if (!reqJob.ok) {
        throw new Error(`Native job creation failed: HTTP ${reqJob.status}`);
    }
    const resJob = await reqJob.json();
    return resJob.jobId;
}