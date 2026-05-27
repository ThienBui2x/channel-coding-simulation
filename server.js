// =====================================================
// 📦 1. IMPORTS (EXPRESS + NODE CORE MODULES)
// 👉 DO NOT MODIFY (standard Node.js + Express setup)
// =====================================================
const express = require("express");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const { Queue, Worker } = require("bullmq");
const IORedis = require("ioredis");

// =====================================================
// 🚀 2. APP INITIALIZATION
// 👉 DO NOT MODIFY (core Express setup)
// =====================================================
const app = express();
const PORT = 3000;

const connection = new IORedis({
    host: "127.0.0.1",
    port: 6379,
    maxRetriesPerRequest: null      /* Required by BullMQ */
});

const wasmQueue = new Queue("wasm-compile", {
    connection
});

// =====================================================
// 📁 3. PATH CONFIGURATION
// =====================================================
const ROOT = __dirname;

/* Output directory for compiled WASM modules */
const OUT_BASE = path.join(ROOT, "output");

/* FOR DEBUGGING via Server-Terminal */
console.log("=== SERVER DEBUG INFO ===");
console.log("ROOT:", __dirname);
console.log("OUT_BASE:", OUT_BASE);
console.log("Current working dir:", process.cwd());
console.log("=========================");

// =====================================================
// 🌐 4. CORS MIDDLEWARE
// 👉 KEEP (needed if frontend is on GitHub Pages)
// =====================================================
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  next();
});

// =====================================================
// ⚙️ 4. WORKER LOGIC
// =====================================================
const worker = new Worker(
    "wasm-compile",
    async job => {
        const { rx } = job.data;
        const jsPath = await emccCompilation(rx);
        return {
            success: true,
            jsPath
        };
    },
    {
        connection,
        concurrency: 4       // controls parallel jobs
    }
);
worker.on("completed", job => {
    console.log(`JOB ${job.id} COMPLETED`);
});

worker.on("failed", (job, err) => {
    console.error(`JOB ${job.id} FAILED`);
    console.error(err.message);
});

// =====================================================
// 🌐 5. STATIC FILE SERVER (FRONTEND)
// 👉 IMPORTANT: THIS ENABLES UI.HTML / INDEX.HTML
// =====================================================

/* Uses default name: index.html */
app.use(express.static(path.join(ROOT, "public")));    

/* To use customized name */
app.get("/", (req, res) => {
  res.sendFile(path.join(ROOT, "public/home.html"));
});

// =====================================================
// 📦 6. STATIC SERVER FOR COMPILED WASM FILES
// =====================================================
app.use("/output", express.static(path.join(ROOT, "output")));

// =====================================================
// ⚙️ 7. API ENDPOINT (WASM COMPILATION LOGIC)
// =====================================================
app.get("/job", async (req, res) => {
    const rx = getRequestData (req);

    // try {
    //     const jsPath = await emccCompilation(rx);

    //     return res.sendFile(jsPath);
    // } catch (err) {
    //     return res.status(500).json({
    //         message: `Compilation failed ${err.message}`
    //     });        
    // }

    try {
        /* prevents duplicate builds */
        const jobKey = `${rx.fieldVal}-${rx.polyVec}`;
        const job = await wasmQueue.add(
            "compile",
            { rx },
            {
                jobId: jobKey,
                removeOnComplete: false,
                removeOnFail: false
            }
        );
        return res.json({
            jobId: job.id
        });

    } catch (err) {
        return res.status(500).json({
            message: err.message
        });
    }    
});    

app.get("/job/:id", async (req, res) => {
    const job = await wasmQueue.getJob(req.params.id);

    if (!job) {
        return res.status(404).json({
            message: "Job not found"
        });
    }

    const state = await job.getState();

    if (state !== "completed") {

        return res.json({
            state
        });
    }

    return res.sendFile(job.returnvalue.jsPath);
});
// =====================================================
// 🚀 8. START SERVER
// =====================================================
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

// =====================================================
// 🚀 9. DEBUGGING
// =====================================================
app.use((req, res, next) => {
  console.log("Request:", req.url);
  next();
});

// =====================================================
// 📦 10. ADD-ONs FUNCTIONs
// =====================================================
function getRequestData(req) {
    let rx = {
        fieldVal    : parseInt(req.query.fieldVal, 10),
        polyDeg     : parseInt(req.query.polyDeg, 10),
        polyVec     : req.query.polyVec,
        extFieldVal : 2
    };
    rx.extFieldVal = rx.fieldVal ** rx.polyDeg;
    console.log(">>> Our incoming PolyVec is: ", rx.polyVec);   
    return rx;
}

function getOutDir (type, rx) {
    const key = `finiteField_${rx.extFieldVal}`;
    const subKey = `polyVector_${rx.polyVec}`;
    const outDir = path.join(OUT_BASE, type, key, subKey);
    return outDir;
}

function getBuildDefines(rx) {
    let buildCfg = {
        field_Id: rx.fieldVal
    }; 
    if (rx.polyVec === "0") {
        /* Include also Polynominal Calculation */
        console.log(">>> Request Binding with Base Fields");
        buildCfg["extend_field"] = 0;      
    } else { 
        console.log(">>> Request Biding with Extended Fields");
        buildCfg["extend_field"] = 1;
        buildCfg["poly_Vec"] = toCppArray(rx.polyVec) ;
    }
    const defines = toMakeDefines(buildCfg);
    console.log("+ DEFINEs are: ", defines);  
    return defines; 
}

async function emccCompilation (rx) {
    const outDir = getOutDir("wasm", rx);
    const jsPath = path.join(outDir, "module.js");

    if (fs.existsSync(jsPath)) {
        console.log(`>>->> Cache available for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        return jsPath;
    }

    fs.mkdirSync(outDir, { recursive: true });

    try {
        console.log(`>>->> Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);

        const src = path.join(ROOT, "app_bind.cpp");
        console.log("+ SRC:", src);
        const defines = getBuildDefines(rx);
        console.log(`-------------------------------------------------------------------------`);
        await runCommand(`make`, [`SRC=${src}`, `ROOT=${ROOT}`, `OUT_DIR=${outDir}`, `DEFINES=${defines}`]);

        console.log(`>>->> Done Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        console.log(`-------------------------------------------------------------------------`);
        return jsPath;

    } catch (e) {
        // const errorStderr = e.stderr?.toString() || "";
        console.error(`>>->> Failed Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`, e.message);
        console.log(`-------------------------------------------------------------------------`);
        
        throw new Error (e.message.slice(-3000));
    }    
}

function runCommand(command, args) {
    return new Promise((resolve, reject) => {
        const options = {stdio: ["ignore", "pipe", "pipe"]};
        const proc = spawn(command, args, options);

        let stdout = "";
        let stderr = "";

        proc.stdout.on("data", data => {
            stdout += data.toString();
        });

        proc.stderr.on("data", data => {
            stderr += data.toString();
        });

        proc.on("close", (code) => {
            if (code === 0) {
                resolve({
                    code,
                    stdout,
                    stderr
                });
            } else {
                reject(new Error(stderr || `Exit code ${code}`));
            }
        });

        proc.on("error", reject);
    });
}

/* Convert to standard array for Polynomial Vector */
function toCppArray(vecStr) {
    const nums = vecStr
        .replace(/[\[\]\(\)\{\}\s]/g, "") // optional cleanup safety
        .split("_")                      // <-- key change
        .filter(Boolean);

    return `std::array{${nums.join(",")}}`;
}
function toMakeDefines(cfg) {
    return Object.entries(cfg)
        .map(([key, value]) => {
            const macroKey = key.toUpperCase(); // mapping rule
            return `-D${macroKey}=${value}`;
        })
        .join(" ");
}