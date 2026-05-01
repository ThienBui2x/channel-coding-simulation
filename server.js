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
// 👉 YOU MAY MODIFY (project structure changes)
// =====================================================
const ROOT = __dirname;

/* C++ source file (used for WASM compilation later) */
const SRC = path.join(ROOT, "app_bind.cpp");

/* Output directory for compiled WASM modules */
const OUT_BASE = path.join(ROOT, "output", "hello-code");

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
// 👉 KEEP THIS if you want localhost:3000 to show UI
// =====================================================

/* Uses default name: index.html */
app.use(express.static(path.join(ROOT, "public")));    

/* To use customized name */
app.get("/", (req, res) => {
  res.sendFile(path.join(ROOT, "public/home.html"));
});

// =====================================================
// 📦 6. STATIC SERVER FOR COMPILED WASM FILES
// 👉 OPTIONAL FOR NOW (needed only for full WASM system)
// =====================================================
app.use("/wasm-files", express.static(path.join(ROOT, "output")));

// =====================================================
// ⚙️ 7. API ENDPOINT (WASM COMPILATION LOGIC)
// 🚧 THIS IS YOUR RESEARCH PART (can ignore for now)
// =====================================================
app.get("/wasm", (req, res) => {

  const fieldVal = parseInt(req.query.fieldVal, 10);

  if (!Number.isInteger(fieldVal)) {
    return res.status(400).send("Invalid fieldVal");
  }

  const key = `user_${fieldVal}`;
  const outDir = path.join(OUT_BASE, key);
  const jsPath = path.join(outDir, "module.js");

  // -----------------------------------------
  // 💾 CACHE CHECK
  // 👉 DO NOT TOUCH (performance optimization)
  // -----------------------------------------
  if (fs.existsSync(jsPath)) {
    console.log(`Cache available for USER_ID=${fieldVal}`);
    return res.sendFile(jsPath);
  }

  // -----------------------------------------
  // 🛠️ COMPILATION STEP (EMCC)
  // 🚧 OPTIONAL / ADVANCED
  // You can IGNORE this for now if testing UI only
  // -----------------------------------------
  fs.mkdirSync(outDir, { recursive: true });

  try {
    console.log(`Compiling for USER_ID=${fieldVal}`);

    execSync(
        `make SRC="${SRC}" ROOT="${ROOT}" F="${fieldVal}" OUT_DIR="${outDir}"`,
        { encoding: "utf-8", stdio: "pipe" }
    );

    console.log(`Done Compiling for USER_ID=${fieldVal}`);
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
// 👉 DO NOT MODIFY (required to run server)
// =====================================================
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

/* For DEBUGGING */
app.use((req, res, next) => {
  console.log("Request:", req.url);
  next();
});