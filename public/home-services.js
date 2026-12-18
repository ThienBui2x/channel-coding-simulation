/** --------------------------------------------------------------------------------- *
 *  @file home-services.js                                                            *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Web Worker: WASM loading and simulation.                                   *
 *  @note Runs inside a Worker: no access to the DOM, to UI or to                     *
 *        the page globals (home-config.js). Only pure helpers                        *
 *        (home-utils.js) can be imported; all data arrives through                   *
 *        the message and results go back with postMessage.                           *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Imports and constants                                                        *
 *    2. Message handler (one case per event type)                                    *
 *    3. Config -> WASM data helpers                                                  *
 *    4. WASM module loading (job request, polling, instantiation)                    *
 *    5. Error conversion                                                             *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Imports and constants                                                          *
 * ---------------------------------------------------------------------------------- */
import { toSimCfg, toCodeCfg, toDecCfg, polyVecToDeg } from './home-utils.js'

const POLL_MS    = 1000;                /* period of polling the compilation job */
const TIMEOUT_MS = 10 * 60 * 1000;      /* give up waiting for the compilation */

/* ---------------------------------------------------------------------------------- *
 *  2. Message handler                                                                *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Handle one message from the page, one case per event type.
 * @note POLY_CALC_EVENT: irreducible polynomial (WASM, always
 *       non-extended mode) and/or direct polyVec -> polyDeg.
 *       LUT_TABLE_EXP_EVENT: the four field-operation LUTs.
 *       GEN_INFO_EVENT: info-only run. RUN_EVENT: full simulation,
 *       converted to plain arrays for postMessage. Any error is
 *       reported back as { success: false, errorMsg }.
 */
onmessage = async (e) => {
    const msg = e.data;
    try {
        switch (msg.type) {
            case "POLY_CALC_EVENT": {
                if (msg.isPolyDegBoxChecked === true) {
                    /* Always run with non-extend mode */
                    const Module = await loadWasm(msg.Config);
                    const polyVec = Module.get_irr_poly_coe(msg.Config.poly.deg);
                    postMessage({
                        type: "POLY_VEC_CALC",
                        success: true,
                        polyVec
                    });
                }
                if (msg.isPolyVecDecChecked === true) {
                    /* Directly convert to polyDeg without loading Wasm module */
                    const polyDeg = polyVecToDeg(msg.Config.poly.vec);
                    postMessage({
                        type: "POLY_DEG_CALC",
                        success: true,
                        polyDeg
                    });
                }
                break;
            }
            case "LUT_TABLE_EXP_EVENT": {
                const Module = await loadWasm(msg.Config);
                console.log("LUT_TABLE_EXP_EVENT");
                console.log(Object.keys(Module));
                const lutTable = {};
                for (const op of ["add", "sub", "mul", "div"])
                    lutTable[op] = Array.from(Module.get_lut_table(op));
                /* DEBUGGING ONLY */
                /* console.log(JSON.stringify(lutTable, null, 2)); */

                postMessage({
                    type: "LUT_TABLE_EXP_EVENT",
                    success: true,
                    lutTable
                });
                break;
            }
            case "GEN_INFO_EVENT": {
                const serCfgs = toSerCfgs(msg.Config);
                /* DEBUGGING ONLY */
                /* console.log("JS serCfgs:", JSON.stringify(serCfgs, null, 2)); */

                /* Always run with non-extend mode */
                const Module = await loadWasm(msg.Config);
                console.log("GEN_INFO_EVENT");

                /* Get Simulation (info only) */
                const wasmRaw = runSimulation(Module, serCfgs);
                postMessage({
                    type: "GEN_INFO_EVENT",
                    success: true,
                    wasmRaw
                });
                break;
            }
            case "RUN_EVENT": {
                const serCfgs = toSerCfgs(msg.Config);
                /* DEBUGGING ONLY */
                console.log("JS serCfgs:", JSON.stringify(serCfgs, null, 2));

                /* "calledRun" - Internal Emscripten state flag,
                 * used to avoid double initialization
                 */
                const Module = await loadWasm(msg.Config);
                console.log("RUN_EVENT");
                console.log(Object.keys(Module));

                /* Get Simulation */
                const wasmRaw = runSimulation(Module, serCfgs);
                const wasmData = toPlainSimData(wasmRaw);
                /* DEBUGGING ONLY */
                console.log(
                    "wasmData =",
                    JSON.stringify(wasmData, null, 2)
                );
                postMessage({
                    type: "RUN_EVENT",
                    success: true,
                    wasmData
                });
                break;
            }
        }
    } catch (err) {
        console.log("ERRORS: ", err);
        /* full error msg */
        postMessage({
            success: false,
            errorMsg: wasmErrorToString(err)
        });
    }
};

/* ---------------------------------------------------------------------------------- *
 *  3. Config -> WASM data helpers                                                    *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Convert the webpage Config to the structures the module expects.
 * @note Component codes are converted one by one; pos fields stay
 *       JS arrays until runSimulation().
 */
function toSerCfgs(Config) {
    return {
        sim   : toSimCfg(Config.sim),
        code  : toCodeCfg(Config.code),
        dec   : toDecCfg(Config.dec),
        comps : Config.comps.map(c => toCodeCfg(c))     /* Still JS array */
    };
}

/**
 * @brief Run getSERData of the WASM module.
 * @note Embind does not convert JS arrays to C++ vectors, not even
 *       empty ones, so every array field (pos of the code and of
 *       each component, the component list) is converted by hand
 *       and freed afterwards, also on error (finally).
 */
function runSimulation(Module, serCfgs) {
    const convertPosMod = new Module.VectorSizet();
    const convertComps = new Module.VectorCodeConfig();
    const compPosVecs = [];             /* C++ vectors of the components (freed afterwards) */
    try {
        /* At this stage, this posMod is a JS array (empty if no code modification) */
        for (const p of serCfgs.code.pos) convertPosMod.push_back(p);

        /* At this stage, each comp still holds its own JS array of posMod */
        for (const c of serCfgs.comps) {
            const posVec = new Module.VectorSizet();
            compPosVecs.push(posVec);
            for (const p of c.pos) posVec.push_back(p);
            convertComps.push_back({
                ...c,
                pos : posVec
            });
        }

        /* Copy the config and swap in the C++ vectors */
        const convertSerCfgs = {
            ...serCfgs,
            code  : { ...serCfgs.code, pos: convertPosMod },    /* C++ vector for posMod */
            comps : convertComps                                /* C++ vector for comps */
        };
        return Module.getSERData(convertSerCfgs);
    }
    finally {
        convertComps.delete();
        compPosVecs.forEach(v => v.delete());
        convertPosMod.delete();
    }
}

/**
 * @brief Convert the WASM result to plain JS arrays.
 * @note Only plain data survives postMessage back to the page, so
 *       every Embind vector is copied with Array.from().
 */
function toPlainSimData(wasmRaw) {
    return {
        codeLen: wasmRaw.codeLen,
        codeDim: wasmRaw.codeDim,
        lenPerr: wasmRaw.lenPerr,

        perr: Array.from(wasmRaw.perr).map(p => ({
            px: p.px,
            symErr: Array.from(p.symErr),
            wordErr: Array.from(p.wordErr),
            wordFail: Array.from(p.wordFail)
        })),
        EbN0_const: Array.from(wasmRaw.EbN0_const),
        peVals: Array.from(wasmRaw.peVals),
        Shannons: Array.from(wasmRaw.Shannons),
    };
}

/* ---------------------------------------------------------------------------------- *
 *  4. WASM module loading                                                            *
 *     (server compiles the module for the requested field as a job;                  *
 *     Worker polls it, receives the Emscripten loader (.js)                          *
 *     and instantiates it)                                                           *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Load the WASM module for the configured field.
 * @note Throws if the server address is missing (static-configs.json
 *       not loaded / not passed in the message).
 * @return the instantiated Emscripten module (a promise).
 */
async function loadWasm(Config) {
    if (!Config.SERVER) throw new Error("Server address is not available (static-configs.json)");
    const jobId = await createWasmJob(Config);
    const jsCode = await waitForWasmJob(Config, jobId);
    return instantiateWasm(Config, jsCode);
}

/**
 * @brief First fetch: create the compilation job on the server.
 * @note The job is compiled for the base field: the integer root of
 *       the extension-field size (rounded, e.g. 125 ** (1/3) is
 *       4.999...), or the field itself in non-extended mode
 *       (poly.vec == "0"). A busy server (HTTP 429) reports how
 *       many jobs are waiting and when to retry.
 * @return the job id from the server.
 */
async function createWasmJob(Config) {
    const urlReqStr = `${Config.SERVER}/wasm?`;
    /* Integer root of the extension field size (rounded: 125 ** (1/3) = 4.999...) */
    let baseFieldVal = Math.round(Config.code.fieldVal ** (1/Config.poly.deg));
    /* Force to compile with base finite field */
    if (Config.poly.vec == "0")
        baseFieldVal = Config.code.fieldVal;

    const req = {
        fieldVal    : baseFieldVal,
        polyVec     : Config.poly.vec,
        extFieldVal : Config.code.fieldVal
    }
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
    return jobId;
}

/**
 * @brief Second fetch: poll the job until the loader JS arrives.
 * @note Polls every POLL_MS and gives up after TIMEOUT_MS. A finished
 *       job answers with JavaScript; an HTTP failure (e.g. 404, job
 *       not found) stops at once instead of looping forever, and a
 *       "failed" job state throws with the server reason.
 * @return the Emscripten loader code as text.
 */
async function waitForWasmJob(Config, jobId) {
    const t0 = Date.now();
    while (true) {
        if (Date.now() - t0 > TIMEOUT_MS) {
            throw new Error("Timed out waiting for the compilation");
        }
        const res = await fetch(`${Config.SERVER}/wasm/${jobId}`);
        const contentType = res.headers.get("content-type") || "";

        /* compilation finished -> got JS file */
        if (res.ok && contentType.includes("javascript")) {
            return res.text();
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
}

/**
 * @brief Instantiate the module from the received loader code.
 * @note The .wasm file is located in the matching output directory
 *       (finiteField_<q>/polyVector_<vec>/ on the server) through
 *       the Emscripten locateFile hook; print / printErr redirect
 *       the C++ cout / cerr to the page as LOG_EVENT messages.
 * @param jsCode loader text from waitForWasmJob(); evaluating it must
 *               define the createModule factory.
 */
function instantiateWasm(Config, jsCode) {
    /* Locate the matching 'output' directory */
    const base = `${Config.SERVER}/output/wasm/` +
                 `finiteField_${Config.code.fieldVal}/` +
                 `polyVector_${Config.poly.vec}/`;

    /* Evaluate loader -> factory (use exact EXPORT_NAME here) */
    const ModuleFactory = new Function(jsCode + "; return createModule;")();

    const postLog = (text) => postMessage({
        type: "LOG_EVENT",
        success: true,
        text
    });

    /* Instantiate with custom wasm path
     * "locateFile" | "print" | "printErr" - Emscripten runtime hook, used to hook the wanted
     * .wasm and to redirect "cout" / "cerr" of C++ */
    return ModuleFactory({
        locateFile: (path) => path.endsWith(".wasm") ? base + path : path,
        print: postLog,         /* redirect "cout" in C++ */
        printErr: postLog       /* redirect "cerr" in C++ */
    });
}

/* ---------------------------------------------------------------------------------- *
 *  5. Error conversion                                                               *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Convert a thrown value to a readable error message.
 * @note A WebAssembly.Exception carries e.message as a pair
 *       ["std::invalid_argument", "ERROR: ..."], joined here;
 *       anything else falls back to e.message or String(e).
 */
function wasmErrorToString(e) {
    if (typeof WebAssembly !== "undefined" && e instanceof WebAssembly.Exception) {
        /* e.message is ['std::invalid_argument', 'ERROR: ...'] */
        if (Array.isArray(e.message)) return `${e.message[0]}: ${e.message[1]}`;
    }
    return e?.message ?? String(e);
}
