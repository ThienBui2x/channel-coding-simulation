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
        const codeCfg = {
            type            : String(msg.Config.code.type),
            isDual          : Boolean(msg.Config.code.isDual),
            isSys           : Boolean(msg.Config.code.isSys),
            param           : Number(msg.Config.code.paramVal),
            matType         : String(msg.Config.code.matrix.type),
            // matHash         : String(msg.Config.code.matrix.hash),      // For native-build
            matrix          : String(msg.Config.code.matrix.value),    
            order           : Number(msg.Config.code.orderVal),
            alpha           : Number(msg.Config.code.alpha),
            beta            : Number(msg.Config.code.beta),
            locator         : String(msg.Config.code.locator),
            multiplier      : String(msg.Config.code.multiplier),
            octal           : String(msg.Config.code.octalList)
        }; 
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
            dec             : decCfg
        };     
        switch (msg.type) {
            case "POLY_CALC_EVENT":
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

            case "LUT_TABLE_EXP_EVENT":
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

            case "GEN_INFO_EVENT":
                /* Always run with non-extend mode */
                Module = await loadWasm(msg.Config);  
                wasmRaw = Module.getBERData(berCfgs);  

                postMessage ({
                    type: "GEN_INFO_EVENT",
                    success: true,
                    wasmRaw
                }); 
                break;
            
            case "RUN_EVENT":
                Module = await loadWasm(msg.Config);  
                /* "calledRun" - Internal Emscripten state flag, 
                 * used to avoid double initialization 
                 */
                console.log("RUN_EVENT");
                console.log(Object.keys(Module));

                wasmRaw = Module.getBERData(berCfgs);  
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
                // console.log(
                //     "wasmData =",
                //     JSON.stringify(wasmData, null, 2)
                // );
                
                postMessage ({
                    type: "RUN_EVENT",
                    success: true,
                    wasmData
                });  
                break;  
                
            case "SCHEDULE_EVENT":
                const jobId = await scheduleNative (msg.Config, simCfg, codeCfg);
                postMessage ({
                    type: "SCHEDULE_EVENT",
                    success: true,
                    jobId
                });  
                break;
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
        throw new Error(`Wasm job creation failed: HTTP ${reqJob.status}`);
    }
    const resJob = await reqJob.json();
    const jobId = resJob.jobId;
    
    /* 2nd Fetch to poll Job's results from server */
    let res;
    while (true) {
        res = await fetch(`${Config.SERVER}/wasm/${jobId}`);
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
    let base =  `${Config.SERVER}/output/wasm/` +
                `finiteField_${Config.code.fieldVal}/` +
                `polyVector_${Config.poly.vec}/`;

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