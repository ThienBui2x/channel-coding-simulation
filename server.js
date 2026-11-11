// =====================================================
// 1. IMPORTS
// =====================================================
const express = require("express");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Queue, Worker } = require("bullmq");
const IORedis = require("ioredis");

const MAX_WAITING = 10;

// =====================================================
// 2. APP AND QUEUE INITIALIZATION
// =====================================================
const app = express();
const PORT = 3000;

const connection = new IORedis({
    host: "127.0.0.1",
    port: 6379,
    maxRetriesPerRequest: null      /* Required by BullMQ */
});
const wasmQueue = new Queue("wasm-queue", { connection });

// =====================================================
// 3. PATH CONFIGURATION
// =====================================================
const ROOT = __dirname;

/* Output directory for compiled WASM modules */
const OUT_BASE = path.join(ROOT, "output");

console.log("=== SERVER DEBUG INFO ===");
console.log("ROOT:", __dirname);
console.log("OUT_BASE:", OUT_BASE);
console.log("Current working dir:", process.cwd());
console.log("=========================");

// =====================================================
// 4. MIDDLEWARE (CORS + BODY PARSING)
// =====================================================
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    next();
});
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// =====================================================
// 5. QUEUE WORKER
// =====================================================
const wasmWorker = new Worker(
    "wasm-queue",
    async job => {
        const { rx } = job.data;
        const jsPath = await emccCompilation(rx);
        return {
            success: true,
            jsPath
        };
    },
    { connection, concurrency: Number(process.env.WASM_CONCURRENCY) || 5 }
);
wasmWorker.on("active", job => {
    console.log(`>>> START   ${job.id}`);
});
wasmWorker.on("completed", job => {
    console.log(`>>> DONE    ${job.id}`);
});
wasmWorker.on("failed", (job, err) => {
    console.error(`>>> FAILED  ${job?.id}: ${err.message}`);
});

// =====================================================
// 6. STATIC FILE SERVERS
// =====================================================
/* Frontend files; the default name index.html is replaced by home.html */
app.use(express.static(path.join(ROOT, "public")));
app.get("/", (req, res) => {
    res.sendFile(path.join(ROOT, "public/home.html"));
});

/* Compiled WASM modules */
app.use("/output", express.static(path.join(ROOT, "output")));

// =====================================================
// 7. API ENDPOINTS
// =====================================================
function makeJobId(rx) {
    return crypto
        .createHash("sha1")
        .update(`${rx.fieldVal}|${rx.polyVec}`)
        .digest("hex");
}

app.post("/wasm", async (req, res) => {
    let rx;
    try {
        rx = getWasmRequestData(req.body);
    } catch (err) {
        console.error("Wasm job creation failed:", err);
        return res.status(400).json({
            message : err.message
        });
    }
    try {
        /* Prevent duplicate builds */
        const jobId = makeJobId(rx);
        const existing = await wasmQueue.getJob(jobId);

        if (existing) {
            const state = await existing.getState();

            if (state === "completed") {
                /* Cache hit only if the artifact still exists on disk */
                if (fs.existsSync(existing.returnvalue.jsPath)) {
                    return res.json({ jobId, state, cached: true });
                }
                await existing.remove();              // stale -> rebuild
            } else if (state === "failed") {
                await existing.remove();              // allow retry
            } else {
                /* waiting / active / delayed -> already in progress */
                return res.json({ jobId, state, deduplicated: true });
            }
        }

        /* Admission control */
        const { waiting, active } = await wasmQueue.getJobCounts("waiting", "active");
        if (waiting >= MAX_WAITING) {
            res.set("Retry-After", "30");
            return res.status(429).json({
                message: "Compile queue is full, try again later",
                waiting, active
            });
        }

        const job = await wasmQueue.add(
            "compile",
            { rx },
            { jobId, removeOnComplete: { age: 86400, count: 500 }, removeOnFail: { age: 300 } }
        );
        return res.json({ jobId: job.id, state: "waiting" });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

app.get("/wasm/:id", async (req, res) => {
    const job = await wasmQueue.getJob(req.params.id);
    if (!job) return res.status(404).json({ message: "Job not found" });

    const state = await job.getState();
    if (state === "failed") {
        return res.json({ state, reason: job.failedReason });
    }
    if (state !== "completed") {
        const counts = await wasmQueue.getJobCounts("waiting", "active");
        return res.json({ state, ...counts });
    }
    console.log(">>> WASM JOB KEY AVAILABLE: ", req.params.id);
    return res.sendFile(job.returnvalue.jsPath);
});

// =====================================================
// 8. START SERVER
// =====================================================
app.listen(PORT, () => {
    /* CECCO_WEB_SERVER is defined in the global environment of the host (~/.bashrc) */
    console.log(`Server running at ${process.env.CECCO_WEB_SERVER}/`);
});

// =====================================================
// 9. HELPER FUNCTIONS
// =====================================================
function getWasmRequestData(body) {
    if (!body || typeof body !== "object") {
        throw new Error("Invalid request body");
    }
    const rx = {
        fieldVal    : body.fieldVal,
        polyVec     : body.polyVec,
        extFieldVal : body.extFieldVal
    };
    console.log(">>> Wasm request: BaseFieldVal =", rx.fieldVal,
                "| ExtFieldVal =", rx.extFieldVal,
                "| PolyVec =", rx.polyVec);
    return rx;
}

function getOutDir(type, rx) {
    const key = `finiteField_${rx.extFieldVal}`;
    const subKey = `polyVector_${rx.polyVec}`;
    return path.join(OUT_BASE, type, key, subKey);
}

function getBuildDefines(rx) {
    const buildCfg = {
        field_Id    : rx.fieldVal,
        extend_field: (rx.polyVec === "0") ? 0 : 1,
        poly_Vec    : toCppArray(rx.polyVec),
    };
    const defines = toMakeDefines(buildCfg);
    console.log("+ DEFINEs are: ", defines);
    return defines;
}

async function emccCompilation(rx) {
    const outDir = getOutDir("wasm", rx);
    const jsPath = path.join(outDir, "module.js");

    if (fs.existsSync(jsPath)) {
        console.log(`>>->> Cache available for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        return jsPath;
    }
    fs.mkdirSync(outDir, { recursive: true });

    try {
        console.log(`>>->> Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        const defines = getBuildDefines(rx);
        await runCommand(`make`, [`wasm`, `OUT_DIR=${outDir}`, `DEFINES=${defines}`]);
        console.log(`>>->> Done Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        return jsPath;
    } catch (e) {
        console.error(`>>->> Failed Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`, e.message);
        throw new Error(e.message.slice(-3000));
    }
}

function runCommand(command, args) {
    return new Promise((resolve, reject) => {
        const proc = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });

        let stdout = "";
        let stderr = "";
        proc.stdout.on("data", data => { stdout += data.toString(); });
        proc.stderr.on("data", data => { stderr += data.toString(); });

        proc.on("close", code => {
            if (code === 0) {
                resolve({ code, stdout, stderr });
            } else {
                reject(new Error(stderr || `Exit code ${code}`));
            }
        });
        proc.on("error", reject);
    });
}

function toMakeDefines(cfg) {
    return Object.entries(cfg)
        .map(([key, value]) => `-D${key.toUpperCase()}=${value}`)
        .join(" ");
}

function toCppArray(vecStr) {
    const nums = vecStr
        .replace(/[\[\]\(\)\{\}\s]/g, "")
        .split("_")
        .filter(Boolean);
    return `std::array{${nums.join(",")}}`;
}