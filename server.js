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

/* "/wasm-files" - this is URL prefix -> see home-app.js */
/* express.static(path) - serve files from this folder directly over HTTP */
/* the sub-dir is defined explicitly in home-app.js */
app.use("/wasm-files", express.static(path.join(ROOT, "output")));


// =====================================================
// ⚙️ 7. API ENDPOINT (WASM COMPILATION LOGIC)
// 🚧 THIS IS YOUR RESEARCH PART (can ignore for now)
// =====================================================

/* "/wasm" - this is URL prefix -> see home-app.js */
/* req - request data from broswer/ client */
/* res - response data to browser/ client */
app.get("/wasm", (req, res) => {

  const x = parseInt(req.query.x, 10);

  if (!Number.isInteger(x) || x < 0 || x > 100000) {
    return res.status(400).send("Invalid x");
  }

  const key = `user_${x}`;
  const outDir = path.join(OUT_BASE, key);
  const jsPath = path.join(outDir, "module.js");

  // -----------------------------------------
  // 💾 CACHE CHECK
  // 👉 DO NOT TOUCH (performance optimization)
  // -----------------------------------------
  if (fs.existsSync(jsPath)) {
    console.log(`Cache available for USER_ID=${x}`);
    return res.sendFile(jsPath);
  }

  // -----------------------------------------
  // 🛠️ COMPILATION STEP (EMCC)
  // 🚧 OPTIONAL / ADVANCED
  // You can IGNORE this for now if testing UI only
  // -----------------------------------------
  fs.mkdirSync(outDir, { recursive: true });

  try {
    console.log(`Compiling for USER_ID=${x}`);

    execSync(`
      emcc "${SRC}" \
      -O3 \
      -s WASM=1 \
      -s MODULARIZE=1 \
      -s EXPORT_NAME="createModule" \
      -lembind \
      -I"${ROOT}/hello-code" \
      -s ENVIRONMENT=web \
      -DFILE_SYSTEM=0 \
      -DUSER_ID=${x} \
      -o "${path.join(outDir, "module.js")}"
    `, { stdio: "inherit" });

    console.log(`Done Compiling for USER_ID=${x}`);
    return res.sendFile(jsPath);

  } catch (e) {
    console.error(e);
    return res.status(500).send("Compilation failed");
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