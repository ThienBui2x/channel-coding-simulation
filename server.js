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

const { Queue, Worker } = require("bullmq");
const IORedis = require("ioredis");

const nodemailer = require("nodemailer");
const MAIL_USER = "thienbui25072000@gmail.com";
const MAIL_PASS = "zvtd ytzo rulp uuug";
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: MAIL_USER,
        pass: MAIL_PASS
    }
});

const EbNO = {
    min :   -2.0,
    max :   8.0,
    steps:  10         
};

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
const nativeQueue = new Queue("native-queue", { connection });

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
    { connection, concurrency: 2 }
);
wasmWorker.on("completed", job => {
    console.log(`-------------------WASM COMPILE ${job.id} COMPLETED----------------------`);
});
wasmWorker.on("failed", (job, err) => {
    console.error(`----------------------WASM COMPILE ${job.id} FAILED----------------------`);
    console.error(err.message);
});

const nativeWorker = new Worker(
    "native-queue",
    async job => {
        const { rx } = job.data;
        const binPath = await nativeCompilation(rx);
        await nativeExecution (binPath, rx);
        const resultPath = path.join(path.dirname(binPath), "result.json");
        return {
            success: true,
            resPath: resultPath,
            rx: rx
        };
    },
    { connection, concurrency: 4 }
);
nativeWorker.on("completed", async job => {
    console.log(`------------------NATIVE RUN ${job.id} COMPLETED-------------------------`);
    /* Send Email for notification */
    try {
        const rx = job.returnvalue.rx;
        const resPath = job.returnvalue.resPath;
        const resJSON = JSON.parse(fs.readFileSync(resPath, "utf8"));
        const texContent = exportToPGF(rx, resJSON[rx.simKey]);
        const texPath = path.join(path.dirname(resPath), `result_${rx.simKey}.tex`);
        fs.writeFileSync(texPath, texContent, "utf8");
        const info = await transporter.sendMail ({
            from: MAIL_USER,
            to: rx.email,
            subject: "Requested Simulation Completed",
            text:
            `
                Your Simulation completed successfully.
                Job ID: ${job.id}
                Sim Key: ${rx.simKey}
            `,
            attachments: [
                {
                    filename: `result_${rx.simKey}.tex`,
                    path: texPath
                }
            ]
        });  
        console.log(`EMAIL SENT SUCCESSFULLY TO → ${rx.email}`);
        console.log(`#########################################################################`); 
    } catch (err) {
        console.error("EMAIL ERROR:", err);
        console.log(`#########################################################################`); 
    }      
});

nativeWorker.on("failed", (job, err) => {
    console.error(`---------------------NATIVE RUN ${job.id} FAILED-------------------------`);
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
app.get("/wasm", async (req, res) => {
    console.log(`#########################################################################`);
    const rx = getWasmRequestData (req);
    try {
        /* prevents duplicate builds */
        const jobKey = `${rx.fieldVal}-${rx.polyVec}`;
        const timeInfo = new Date(Date.now()).toISOString();
        const job = await wasmQueue.add(
            "compile",
            { rx },
            {
                jobId: `${jobKey} (${timeInfo})`,
                removeOnComplete: false,
                removeOnFail: true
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

app.get("/wasm/:id", async (req, res) => {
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
    console.log(">>> WASM JOB KEY AVAILABLE: ", req.params.id);
    console.log(`#########################################################################`);
    return res.sendFile(job.returnvalue.jsPath);
});

// =====================================================
// ⚙️ 7. API ENDPOINT (NATIVE RUN LOGIC)
// =====================================================
/* POST here for heavy workload JSON */
app.post("/native", async (req, res) => {
    console.log(`#########################################################################`);
    let rx;
    try {
        rx = getNativeRequestData (req.body);
    } catch (err) {
        console.error("Native job creation failed:", err);
        return res.status(400).json({
            message : err.message
        });
    }
    try {
        /* Distinct JobKeys to prevent duplicating compile and run */
        const keyPrefix = `${rx.fieldVal}-${rx.polyVec}`;
        const keySimCfg = `${rx.simCfg.errorBitsGoal}-${rx.simCfg.maxTotalBits}-${rx.simCfg.startEbNO}-${rx.simCfg.stopEbNO}-${rx.simCfg.stepEbNO}`;
        const keyCodeCfg = `${rx.codeCfg.type}-${rx.codeCfg.param}-${rx.codeCfg.order}-${rx.codeCfg.decType}-${rx.codeCfg.isSim}`;    
        const jobKey = `${keyPrefix}-${keySimCfg}-${keyCodeCfg}`;
        const timeInfo = new Date(Date.now()).toISOString();

        const job = await nativeQueue.add(
            "compile-and-run",
            { rx },
            {
                jobId: `${jobKey} (${timeInfo})`,
                removeOnComplete: false,
                removeOnFail: true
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
function getWasmRequestData(req) {
    let rx = {
        fieldVal    : parseInt(req.query.fieldVal, 10),
        polyDeg     : parseInt(req.query.polyDeg, 10),
        polyVec     : req.query.polyVec,
        extFieldVal : 2
    };
    rx.extFieldVal = rx.fieldVal ** rx.polyDeg;
    console.log(">>> Our incomming Data <<<");
    console.log(" + BaseFieldVal is: ", rx.fieldVal);
    console.log(" + ExtFieldVal is: ", rx.extFieldVal);
    console.log(" + PolyDeg is: ", rx.polyDeg);
    console.log(" + PolyVec is: ", rx.polyVec); 
    console.log(">>> ------------------ <<<");  
    return rx;
}

function getNativeRequestData(body) {
    console.log(">>> Our Native Request Data <<<");
    if (!body || typeof body !== "object") {
        throw new Error("Invalid request body");
    }

    const simKey = getUniqueSimKey (body);
    const rx = {
        fieldVal    : body.fieldVal,
        polyVec     : body.polyVec,
        extFieldVal : body.extFieldVal,
        matrixHash  : body.matrixHash,
        simCfg      : body.simCfg,
        codeCfg     : body.codeCfg,
        simKey      : simKey,
        email       : body.email
    }
    EbNO.min = rx.simCfg.startEbNO;
    EbNO.max = rx.simCfg.stopEbNO;
    EbNO.steps = rx.simCfg.stepEbNO;

    console.log(" + BaseFieldVal is: ", rx.fieldVal);
    console.log(" + ExtFieldVal is: ", rx.extFieldVal);
    console.log(" + PolyVec is: ", rx.polyVec);
    console.log(" + SimgCfg is:");
    console.log("   * ErrorBitsGoal is: ", rx.simCfg.errorBitsGoal);
    console.log("   * MaxTotalBits is: ", rx.simCfg.maxTotalBits);
    console.log("   * StartEbNO is: ", rx.simCfg.startEbNO);
    console.log("   * StopEbNO is: ", rx.simCfg.stopEbNO);
    console.log("   * StepEbNO is: ", rx.simCfg.stepEbNO);
    console.log(" + CodeCfg is:");
    console.log("   * CodeType is: ", rx.codeCfg.type);
    console.log("   * Param is: ", rx.codeCfg.param);
    console.log("   * Order is: ", rx.codeCfg.order);
    console.log("   * MatType is: ", rx.codeCfg.matType);
    console.log("   * MatHash is: ", rx.codeCfg.matHash);
    console.log("   * Matrix is: ", rx.codeCfg.matrix);
    console.log("   * SimType is: ", rx.codeCfg.simType);
    console.log("   * DecType is: ", rx.codeCfg.decType);
    console.log("   * IsSystematic ? ", rx.codeCfg.isSys);
    console.log("   * IsSimulation ? ", rx.codeCfg.isSim);
    console.log(" + Unique SimKey is: ", rx.simKey);
    console.log(" + Response Email is: ", rx.email);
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

        const defines = getBuildDefines(rx);
        console.log(`-------------------------------------------------------------------------`);
        await runCommand(`make`, [`wasm`, `OUT_DIR=${outDir}`, `DEFINES=${defines}`]);

        console.log(`>>->> Done Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        console.log(`-------------------------------------------------------------------------`);
        return jsPath;

    } catch (e) {
        console.error(`>>->> Failed Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`, e.message);
        console.log(`-------------------------------------------------------------------------`);
        throw new Error (e.message.slice(-3000));
    }    
}

async function nativeCompilation (rx) {
    const outDir = getOutDir("native", rx);
    const binPath = path.join(outDir, "build.out");

    if (fs.existsSync(binPath)) {
        console.log(`>>->> Cache available for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        return binPath;
    }
    fs.mkdirSync(outDir, { recursive: true });

    try {
        console.log(`>>->> Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);

        const defines = getBuildDefines(rx);
        console.log(`-------------------------------------------------------------------------`);
        await runCommand(`make`, [`native`, `OUT_DIR=${outDir}`, `DEFINES=${defines}`]);

        console.log(`>>->> Done Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`);
        console.log(`-------------------------------------------------------------------------`);
        return binPath;

    } catch (e) {
        console.error(`>>->> Failed Compiling for FIELD_ID=${rx.extFieldVal} with POLY_VEC=${rx.polyVec}`, e.message);
        console.log(`-------------------------------------------------------------------------`);
        throw new Error (e.message.slice(-3000));
    }    
}

async function nativeExecution (binPath, rx) {
    const req = {
        simKey      : rx.simKey,
        simCfg      : rx.simCfg,
        codeCfg     : rx.codeCfg
    }
    return new Promise((resolve, reject) => {

        const proc = spawn(binPath, [], {
            stdio: ["pipe", "pipe", "pipe"]
        });

        let stdout = "";
        let stderr = "";

        proc.stdout.on("data", d => {
            const msg = d.toString();
            process.stdout.write(msg);   /* show in server terminal */
            stdout += msg;
        });

        proc.stderr.on("data", d => {
            const msg = d.toString();
            process.stderr.write(msg);   /* show errors in terminal */
            stderr += msg;
        });

        proc.on("close", code => {
            if (code === 0) resolve(stdout);
            else reject(new Error(stderr || `Exit code ${code}`));
        });

        proc.stdin.write(JSON.stringify(req), "utf8", () => proc.stdin.end());
    });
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

function getUniqueSimKey (body) {
    /* Construct unique key for each run */
    const key_prefix = `${body.codeCfg.type}<F${body.extFieldVal}> (PolyVec ${body.polyVec})`;  

    let key_infix = "";
    if (body.codeCfg.type === "Lin") key_infix = `(Hash: ${body.codeCfg.matHash})`;
    else if (body.codeCfg.type != "Gol") key_infix = `(Param: ${body.codeCfg.param})`;
    else if (body.codeCfg.type === "RM") key_infix = `(Order: ${body.codeCfg.order} Length: ${body.codeCfg.param})`;

    let decType = "";
    if      (body.codeCfg.decType === 0) decType = "ML_dec";
    else if (body.codeCfg.decType === 1) decType = "BD_dec";
    else if (body.codeCfg.decType === 2) decType = "BCJR_dec";
    else if (body.codeCfg.decType === 3) decType = "RM_dec";
    else if (body.codeCfg.decType === 4) decType = "BP_dec";
    let simType = "hard";
    if (body.codeCfg.simType === 1) simType = "soft";
    let runType = "sim";
    if (body.codeCfg.isSim === false) runType = "calc";
    let isSys = "";
    if (body.codeCfg.isSys === true) isSys = "(sys) ";

    let key_posfix = ``;
    if (runType === "sim") {
        key_posfix = `(${decType}) (${simType}) ${isSys}` +
                     `( Goal ${body.simCfg.errorBitsGoal}-Bit-errors Max:${body.simCfg.maxTotalBits} ` +
                     `(${body.simCfg.startEbNO}dB->${body.simCfg.stopEbNO}dB-Step:${body.simCfg.stepEbNO}) )`;
    } else {
        key_posfix = `(${decType}) (${runType})`;
    }

    return`${key_prefix} ${key_infix} ${key_posfix}`;
}

function exportToPGF (rx, res) {
    let decType = "";
    if      (rx.codeCfg.decType === 0) decType = "ML_dec";
    else if (rx.codeCfg.decType === 1) decType = "BD_dec";
    let runType = "sim";
    if (rx.codeCfg.isSim === false) runType = "calc";    
    const newName = `${rx.codeCfg.type} [F${rx.extFieldVal}; ${res.codeLen}, ${res.codeDim}] ${decType} (${runType})`;
    
    let dataNew = {
        bitErr: {
            name: `Bit-Error ${newName}`,
            value: 0.0
        },
        wordErr: {
            name: `Word-Error ${newName}`,
            value: 0.0
        }
    };
    /* Bhattacharyya Bound as wordErr in Binary field - ML Decoding */
    if (rx.codeCfg.fieldVal === 2 && rx.codeCfg.decType === 0 && Boolean(rx.codeCfg.isSim) === false) {     
        dataNew.wordErr.name = `Bhattacharyya Bound of ${rx.codeCfg.type} [F${rx.codeCfg.fieldVal}; ${res.codeLen}, ${res.codeDim}]`;
    }
    dataNew.bitErr.value = res.bitErr;
    dataNew.wordErr.value = res.wordErr;   

    const datasets = [];
    const errors = ["bitErr", "wordErr"];
    for (const errKey of errors) {
        const p_err = dataNew[errKey];
        if (p_err.value == null) return 0;
        const {x, y} = getPlotData(p_err.value);
        datasets.push({ name: p_err.name, x, y });
    }
    return buildPgfTex(datasets);
 }

function getPlotData(PerrArr) {
    const y = [];
    
    /* Extract valid y values */
    for (const perr of PerrArr) {
        if (perr === 0) break;
        y.push(perr);
    }

    const numPoints = y.length;

    /* Construct x-axis */
    const x = [];

    for (let i = 0; i < numPoints; i++) {
        x.push(EbNO.min + i * EbNO.steps);
    }

    return { x, y };
}

function buildPgfTex(datasets) {

    const plots = datasets.map(ds => {

        const coordinates = ds.x
            .map((xVal, i) => `(${xVal}, ${ds.y[i]})`)
            .join('\n');

        return `
\\addplot[
    thick
]
coordinates {
${coordinates}
};

\\addlegendentry{${escapeLatex(ds.name)}}
`;
    }).join('\n');

    return `
\\pgfplotsset{compat=1.18}

\\begin{tikzpicture}

\\begin{axis}[
    xlabel={$x$},
    ylabel={$y$},
    ymode=log,
    grid=major,
    legend pos=north west
]

${plots}

\\end{axis}

\\end{tikzpicture}
`;
}

function escapeLatex(str) {
    return str
        .replace(/\\/g, '\\textbackslash ')
        .replace(/&/g, '\\&')
        .replace(/%/g, '\\%')
        .replace(/\$/g, '\\$')
        .replace(/#/g, '\\#')
        .replace(/_/g, '\\_')
        .replace(/{/g, '\\{')
        .replace(/}/g, '\\}')
        .replace(/~/g, '\\textasciitilde ')
        .replace(/\^/g, '\\textasciicircum ');
}