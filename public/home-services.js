import { polyVecToDeg } from './home-utils.js'

onmessage = async (e) => {
    const msg = e.data;
    let Module;  
    let wasmRaw;
    try {
        const simCfg = {
            errorBitsGoal   : Number(msg.Config.sim.goalVal),
            maxTotalBits    : Number(msg.Config.sim.maxVal),
            startEbNO       : Number(msg.Config.sim.startVal),
            stopEbNO        : Number(msg.Config.sim.stopVal),
            stepEbNO        : Number(msg.Config.sim.stepVal),
            seed            : Number(msg.Config.sim.seedVal),
            stopPx          : Number(msg.Config.sim.stopPxVal),
            stepPx          : Number(msg.Config.sim.stepPxVal),
            isInfoOnly      : Boolean(msg.Config.sim.isInfoOnly)
        };
        const codeCfg = toCodeCfg(msg.Config.code);
        const lc_osd = {
            delta           : Number(msg.Config.code.lc_os_dec.delta),
            ellMax          : Number(msg.Config.code.lc_os_dec.ellMax)
        };
        const GSA = {
            mul             : Number(msg.Config.code.GSA_list_dec.mul),
            size            : Number(msg.Config.code.GSA_list_dec.size)
        };
        const KVA = {
            strength        : Number(msg.Config.code.KVA_list_dec.strength),
            size            : Number(msg.Config.code.KVA_list_dec.size)
        };        
        const decCfg = {
            channel         : Number(msg.Config.code.simType),
            type            : Number(msg.Config.code.decType),
            isSim           : Boolean(msg.Config.code.isSim),
            lc_osd          : lc_osd,
            GSA             : GSA,
            KVA             : KVA
        };  
        const berCfgs = {
            sim             : simCfg,
            code            : codeCfg,
            dec             : decCfg,
            comps           : {}        // Init after loading WASM Module
        };     
        switch (msg.type) {
            case "POLY_CALC_EVENT": {
                if (msg.isPolyDegBoxChecked === true) {
                    /* Always run with non-extend mode */
                    Module = await loadWasm(msg.Config); 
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
            }
            case "LUT_TABLE_EXP_EVENT": {
                Module = await loadWasm(msg.Config); 
                console.log("LUT_TABLE_EXP_EVENT");
                console.log(Object.keys(Module));
                const lutTable = {
                    add: Array.from(Module.get_lut_table("add")),
                    sub: Array.from(Module.get_lut_table("sub")),
                    mul: Array.from(Module.get_lut_table("mul")),
                    div: Array.from(Module.get_lut_table("div"))
                };
                /* DEBUGGING ONLY */
                // console.log(JSON.stringify(lutTable, null, 2));
              
                postMessage ({
                    type: "LUT_TABLE_EXP_EVENT",
                    success: true,
                    lutTable
                });
                break;
            }    
            case "GEN_INFO_EVENT": {
                /* Always run with non-extend mode */
                Module = await loadWasm(msg.Config); 
                console.log("GET_INFO_EVENT"); 
                
                /* Initialize comps as JS array */
                const comps = (msg.Config.code.type === "Prod")
                    ? [toCodeCfg(msg.Config.codeA), toCodeCfg(msg.Config.codeB)]
                    : [];   
                /* Create the C++ vector and fill it from the JS array */
                const convertComps = new Module.VectorCodeConfig();
                for (const c of comps) convertComps.push_back(c);
                /* Copy the config and swap in the C++ vector */
                const convertBerCfgs = { ...berCfgs, comps: convertComps };
                /* Get Simulation */
                try { wasmRaw = Module.getBERData(convertBerCfgs); }
                finally { convertComps.delete(); }

                postMessage ({
                    type: "GEN_INFO_EVENT",
                    success: true,
                    wasmRaw
                }); 
                break;
            }
            case "RUN_EVENT": {
                /* "calledRun" - Internal Emscripten state flag, 
                 * used to avoid double initialization 
                 */                
                Module = await loadWasm(msg.Config);
                console.log("RUN_EVENT");
                console.log(Object.keys(Module));  

                /* Initialize comps as JS array */
                const comps = (msg.Config.code.type === "Prod")
                    ? [toCodeCfg(msg.Config.codeA), toCodeCfg(msg.Config.codeB)]
                    : [];   
                /* Create the C++ vector and fill it from the JS array */
                const convertComps = new Module.VectorCodeConfig();
                for (const c of comps) convertComps.push_back(c);
                /* Copy the config and swap in the C++ vector */
                const convertBerCfgs = { ...berCfgs, comps: convertComps };
                /* Get Simulation */
                try { wasmRaw = Module.getBERData(convertBerCfgs); }
                finally { convertComps.delete(); }

                /* Convert to JS Array to be properly copied by Worker */
                const wasmData = {
                    codeLen: wasmRaw.codeLen,
                    codeDim: wasmRaw.codeDim,
                    lenPerr: wasmRaw.lenPerr,

                    perr: Array.from(wasmRaw.perr).map(p => ({
                        px: p.px,
                        bitErr: Array.from(p.bitErr),
                        wordErr: Array.from(p.wordErr),
                        wordFail: Array.from(p.wordFail)
                    })),
                    EbNO_const: Array.from(wasmRaw.EbNO_const),
                    peVals: Array.from(wasmRaw.peVals),
                };
                /* DEBUGGING ONLY */
                console.log(
                    "wasmData =",
                    JSON.stringify(wasmData, null, 2)
                );
                
                postMessage ({
                    type: "RUN_EVENT",
                    success: true,
                    wasmData
                });  
                break;  
            }  
            case "SCHEDULE_EVENT": {
                const jobId = await scheduleNative (msg.Config, simCfg, codeCfg);
                postMessage ({
                    type: "SCHEDULE_EVENT",
                    success: true,
                    jobId
                });  
                break;
            }
        }
    } catch (err) {
        console.log("ERRORS: ", err);
        /* full error msg */
        postMessage ({
            success: false,
            errorMsg: String(err)
        });
    }     
};

async function loadWasm(Config) {    
    const urlReqStr = `${Config.SERVER}/wasm?`;
    let baseFieldVal = Config.code.fieldVal ** (1/Config.poly.deg);
    /* Force to compile with base finite field */
    if (Config.poly.vec == "0")
        baseFieldVal = Config.code.fieldVal;

    const req = {
        fieldVal    : baseFieldVal,
        polyVec     : Config.poly.vec,
        extFieldVal : Config.code.fieldVal
    }   
    /* 1st Fetch to create Job from server */
    const reqJob = await fetch(
        urlReqStr,
        {
            method: "POST",
            headers: {"content-type": "application/json"},
            body: JSON.stringify(req)
        }
    );
    if (!reqJob.ok) {
        const info = await reqJob.json().catch(() => ({}));
        if (reqJob.status === 429) {
            const wait = reqJob.headers.get("Retry-After") || 30;
            throw new Error(
                `Server is busy (${info.waiting} jobs waiting). Try again in ${wait}s.`
            );
        }
        throw new Error(info.message || `Wasm job creation failed: HTTP ${reqJob.status}`);
    }
    const { jobId } = await reqJob.json();
    
    /* 2nd Fetch to poll Job's results from server */
    const POLL_MS    = 1000;
    const TIMEOUT_MS = 10 * 60 * 1000;
    const t0 = Date.now();
    let res;
    while (true) {
        if (Date.now() - t0 > TIMEOUT_MS) {
            throw new Error("Timed out waiting for the compilation");
        }
        res = await fetch(`${Config.SERVER}/wasm/${jobId}`);
        const contentType = res.headers.get("content-type") || "";

        /* compilation finished -> got JS file */
        if (res.ok && contentType.includes("javascript")) {
            break;
        }
        /* HTTP failure (e.g. 404 job not found) -> stop, don't loop forever */
        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.message || `Polling failed: HTTP ${res.status}`);
        }
        /* otherwise job state JSON */
        const stateData = await res.json();
        console.log("Job state:", stateData.state);

        /* Job failure capture */
        if (stateData.state === "failed") {
            throw new Error(stateData.reason || "Compilation failed");
        }
        /* wait before polling again */
        await new Promise(r => setTimeout(r, POLL_MS));
    }

    /* Locate the matching 'output' (a.k.a 'output') directory */
    let base =  `${Config.SERVER}/output/wasm/` +
                `finiteField_${Config.code.fieldVal}/` +
                `polyVector_${Config.poly.vec}/`;
    const jsCode = await res.text();

    /* Evaluate loader → factory (use exact EXPORT_NAME here) */
    const ModuleFactory = new Function(jsCode + "; return createModule;")();

    /* Instantiate with custom wasm path */
    /* "locateFile" | "print" | "printErr" - Emscripten runtime hook, used to hook the wanted .wasm */
    const Module = await ModuleFactory({
        locateFile: (path) => {
            if (path.endsWith(".wasm")) {
                return base + path;
            }
            return path;
        },
        print: (text) => {      // redirect "cout" in C++
            postMessage({
                type: "LOG_EVENT",
                success: true,
                text
            });
        },
        printErr: (text) => {   // redirect "cerr" in C++
            postMessage({
                type: "LOG_EVENT",
                success: true,
                text
            });
        }
    });
    return Module;
}

async function scheduleNative (Config, simCfg, codeCfg) {
    const urlReqStr = `${Config.SERVER}/native?`;
    const baseFieldVal = Config.code.fieldVal ** (1/Config.poly.deg);
    const req = {
        fieldVal: baseFieldVal,
        polyVec: Config.poly.vec,
        extFieldVal : Config.code.fieldVal,
        matrixHash : Config.code.matrix.hash,
        simCfg: simCfg,
        codeCfg: codeCfg,
        email: Config.email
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

function toCodeCfg(code) {
    return {
        type            : String(code.type),
        isDual          : Boolean(code.isDual),
        isSys           : Boolean(code.isSys),
        param           : Number(code.paramVal),
        matType         : String(code.matrix.type),
        // matHash         : String(code.matrix.hash),      // For native-build
        matrix          : String(code.matrix.value),    
        order           : Number(code.orderVal),
        alpha           : Number(code.alpha),
        beta            : Number(code.beta),
        locator         : String(code.locator),
        multiplier      : String(code.multiplier),
        octal           : String(code.octalList)        
    };
}