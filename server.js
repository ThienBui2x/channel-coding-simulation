// =====================================================
// 📦 1. IMPORTS (EXPRESS + NODE CORE MODULES)
// 👉 DO NOT MODIFY (standard Node.js + Express setup)
// =====================================================
const express = require("express");
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

// =====================================================
// 🚀 2. APP INITIALIZATION
// 👉 DO NOT MODIFY (core Express setup)
// =====================================================
const app = express();
const PORT = 3000;

// =====================================================
// 📁 3. PATH CONFIGURATION
// =====================================================
const ROOT = __dirname;

/* C++ source file (used for WASM compilation later) */
const SRC = path.join(ROOT, "app_bind.cpp");

/* Output directory for compiled WASM modules */
const OUT_BASE = path.join(ROOT, "output");

/* FOR DEBUGGING via Server-Terminal */
console.log("=== SERVER DEBUG INFO ===");
console.log("ROOT:", __dirname);
console.log("SRC:", SRC);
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
app.use("/wasm-files", express.static(path.join(ROOT, "output")));

// =====================================================
// ⚙️ 7. API ENDPOINT (WASM COMPILATION LOGIC)
// =====================================================
app.get("/wasm", (req, res) => {
    // -----------------------------------------
    // 📦 Query requesting parameters
    // -----------------------------------------
    const fieldVal = parseInt(req.query.fieldVal, 10);   
    const polyDeg = parseInt(req.query.polyDeg, 10);
    const extFieldVal = fieldVal ** polyDeg; // Calculate the ExtFieldVal

    // -----------------------------------------
    // 📦 Construct Clean Build Config Object
    // -----------------------------------------
    let buildCfg = {};
    if (polyDeg === 1) { // Trigger full binding
        buildCfg = {
            full_binding: 1,
            golay_binding: 0,
            field_Id: fieldVal  
        }        
        // Exceptional Handling for Golay Code (only F2 and F3)
        if (fieldVal === 2 || fieldVal === 3) {
            buildCfg.golay_binding = 1;
        }

    } else {    // Trigger app binding
        buildCfg = {
            extend_field: 1,
            field_Id: fieldVal,
            poly_Vec: toCppArray(req.query.polyVec)
        }
    }
    const defines = toMakeDefines(buildCfg);

    console.log("DEFINEs are: ", defines);

    // -----------------------------------------
    // 💾 Determine the target output directory
    // -----------------------------------------
    const key = `finiteField_${extFieldVal}`;
    const outDir = path.join(OUT_BASE, key);
    const jsPath = path.join(outDir, "module.js");

    // -----------------------------------------
    // 💾 CACHE CHECK
    // -----------------------------------------
    if (fs.existsSync(jsPath)) {
    console.log(`Cache available for FIELD_ID=${extFieldVal}`);
    return res.sendFile(jsPath);
    }

    // -----------------------------------------
    // 🛠️ COMPILATION STEP (EMCC)
    // -----------------------------------------
    fs.mkdirSync(outDir, { recursive: true });

    try {
    console.log(`Compiling for FIELD_ID=${extFieldVal}`);

    execSync(
        `make SRC="${SRC}" ROOT="${ROOT}" OUT_DIR="${outDir}" DEFINES="${defines}"`,
        { encoding: "utf-8", stdio: "pipe" }
    );

    console.log(`Done Compiling for FIELD_ID=${extFieldVal}`);
    return res.sendFile(jsPath);

    } catch (e) {
    const errorOutput = e.stdout?.toString() || "";
    const errorStderr = e.stderr?.toString() || "";
    console.error("Compile failed:");

    // 👉 send useful part back to frontend
    return res.status(500).json({
        message: "Compilation failed",
        error: errorStderr.slice(-3000) // truncate safely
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
/* Convert to standard array for Polynomial Vector */
function toCppArray(vecStr) {   
    const clean = vecStr.replace(/[()\s]/g, "")  // remove spaces + parentheses
    return `std::array{${clean}}`;
}

function toMakeDefines(cfg) {
    return Object.entries(cfg)
        .map(([key, value]) => {
            const macroKey = key.toUpperCase(); // mapping rule
            return `-D${macroKey}=${value}`;
        })
        .join(" ");
}