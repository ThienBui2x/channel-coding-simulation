// =====================================================
// 📦 1. IMPORTS (EXPRESS + NODE CORE MODULES)
// 👉 DO NOT MODIFY (standard Node.js + Express setup)
// =====================================================
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcrypt");
const db = require("./server-db");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const crypto = require("crypto");
const MAX_WAITING = 10; 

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
const wasmQueue = new Queue("wasm-queue", { connection });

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
// 🌐 4. CORS MIDDLEWARE FOR JSON FORMAT PARSING
// =====================================================
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(
  session({
    secret: "your_secret_key",
    resave: false,
    saveUninitialized: false,
  })
);

// =====================================================
// 🌐 4. MongoDB or PostgreSQL
// =====================================================
const users = [];

// =====================================================
// 🌐 4. Client-Server Authentication
// =====================================================
app.post("/api/register", async (req, res) => {
    const { username, password } = req.body; 
    if (!username || !password) {
        return res.status(400).json({ error: "Missing username or password" });
    }
    try {
        const hash = await bcrypt.hash(password, 10);

        const stmt = db.prepare(
            "INSERT INTO users (username, password) VALUES (?, ?)"
        );

        const result = stmt.run(username, hash);

        res.json({
            success: true,
            userId: result.lastInsertRowid
        });
    } catch (err) {
        if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
            return res.status(400).json({
                error: "User already exists"
            });
        }

        console.error(err);
        return res.status(500).json({
            error: "Database error"
        });
    }
});
app.post("/api/login", async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: "Missing username or password" });
    }    
    try {
        const stmt = db.prepare(
            "SELECT * FROM users WHERE username = ?"
        );

        const user = stmt.get(username);

        if (!user) {
            return res.status(400).json({
                error: "Invalid user"
            });
        }

        const ok = await bcrypt.compare(password, user.password);

        if (!ok) {
            return res.status(400).json({
                error: "Wrong password"
            });
        }

        req.session.user = {
            id: user.id,
            username: user.username,
            isGrantAccess: true, 
        };

        return res.json({
            success: true,
            isGrantAccess: true, 
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            error: "Database/Auth processing error"
        });
    }
});


// =====================================================
// ⚙️ 4. WORKER LOGIC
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
function makeJobId(rx) {
    return crypto
        .createHash("sha1")
        .update(`${rx.fieldVal}|${rx.polyVec}`)
        .digest("hex");
}

app.post("/wasm", async (req, res) => {
    console.log(`\n=========================`);
    console.log(`=========================`);
    let rx;
    try {
        rx = getWasmRequestData (req.body);
    } catch (err) {
        console.error("Wasm job creation failed:", err);
        return res.status(400).json({
            message : err.message
        });        
    } 
    try {
        /* prevents duplicate builds */
        const jobId = makeJobId(rx);
        const existing = await wasmQueue.getJob(jobId);

        if (existing) {
            const state = await existing.getState();

            if (state === "completed") {
                // cache hit only if the artifact still exists on disk
                if (fs.existsSync(existing.returnvalue.jsPath)) {
                    return res.json({ jobId, state, cached: true });
                }
                await existing.remove();              // stale -> rebuild
            } else if (state === "failed") {
                await existing.remove();              // allow retry
            } else {
                // waiting / active / delayed -> someone is already on it, just wait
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
    console.log(`=========================`);
    console.log(`=========================\n`);
    return res.sendFile(job.returnvalue.jsPath);
});

// =====================================================
// 🚀 8. START SERVER
// =====================================================
app.listen(PORT, () => {
    // Take the web-link from ~/.bashrc
    console.log(`Server running at ${process.env.CECCO_WEB_SERVER}/`);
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
function getWasmRequestData(body) {
    console.log(">>> Our Wasm Request Data <<<");
    if (!body || typeof body !== "object") {
        throw new Error("Invalid request body");
    }
    console.log("Received Data: ", body);
    const rx = {
        fieldVal    : body.fieldVal,
        polyVec     : body.polyVec,
        extFieldVal : body.extFieldVal
    };

    console.log(" + BaseFieldVal is: ", rx.fieldVal);
    console.log(" + ExtFieldVal is: ", rx.extFieldVal);
    console.log(" + PolyVec is: ", rx.polyVec);    
    return rx;
}

function getOutDir(type, rx) {
    const key = `finiteField_${rx.extFieldVal}`;
    const subKey = `polyVector_${rx.polyVec}`;
    return path.join(OUT_BASE, type, key, subKey);
}

function getBuildDefines(rx) {
    let buildCfg = {
        field_Id    : rx.fieldVal,
        extend_field: (rx.polyVec === "0") ? 0 : 1,
        poly_Vec    : toCppArray(rx.polyVec),
    };   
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

        const defines = getBuildDefines(rx);
        console.log(`-------------------------`);
        await runCommand(`make`, [`wasm`, `OUT_DIR=${outDir}`, `DEFINES=${defines}`]);

        console.log(`>>->> Done Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        console.log(`-------------------------`);
        return jsPath;

    } catch (e) {
        console.error(`>>->> Failed Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`, e.message);
        console.log(`-------------------------`);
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

function toMakeDefines(cfg) {
    return Object.entries(cfg)
        .map(([key, value]) => {
            const macroKey = key.toUpperCase(); // mapping rule
            return `-D${macroKey}=${value}`;
        })
        .join(" ");
}
function toCppArray(vecStr) {
    const nums = vecStr
        .replace(/[\[\]\(\)\{\}\s]/g, "") // optional cleanup safety
        .split("_")                      // <-- key change
        .filter(Boolean);

    return `std::array{${nums.join(",")}}`;
}