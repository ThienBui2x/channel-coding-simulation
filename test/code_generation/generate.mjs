/* Generate code-construction .cpp files from cases.json.
 * cases.json: { base, cases: [{ name, override }] } — base is the shared
 * Config defined once; each case overrides only what changes (deep merge,
 * arrays replace). config.comps entries are likewise partial code configs,
 * merged over base.config.code.
 * Usage: node generate.mjs [caseName ...]   (default: all cases)
 * Then:  make run                            (clang++-18, see Makefile)
 * The generated .cpp files are build artefacts of public/home-codegen.js:
 * they can be deleted and regenerated any time with this script.
 *
 * home-codegen.js is loaded via $CECCO_WEB_ROOT/public/ (not a relative
 * path), so this script keeps working if the folder structure changes.
 * `make generate` sets CECCO_WEB_ROOT if it is not already in the env. */
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const root = process.env.CECCO_WEB_ROOT;
if (!root) {
    console.error("CECCO_WEB_ROOT is not set. Run `make generate`, or:");
    console.error("  export CECCO_WEB_ROOT=/path/to/channel-coding-simulation");
    process.exit(1);
}
const { generateCppCode } = await import(
    pathToFileURL(path.join(root, "public", "home-codegen.js")).href);

const dir = path.dirname(fileURLToPath(import.meta.url));
const { base, cases } = JSON.parse(fs.readFileSync(path.join(dir, "cases.json"), "utf8"));

const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
function deepMerge(baseVal, overrideVal) {
    if (!isObj(baseVal) || !isObj(overrideVal)) return structuredClone(overrideVal);
    const out = structuredClone(baseVal);
    for (const [k, v] of Object.entries(overrideVal))
        out[k] = k in out ? deepMerge(out[k], v) : structuredClone(v);
    return out;
}
function buildCfg(override = {}) {
    const cfg = deepMerge(base, override);
    if (override.config?.comps)
        cfg.config.comps = override.config.comps.map(comp => deepMerge(base.config.code, comp));
    return cfg;
}

const wanted = process.argv.slice(2);
let fail = 0;
for (const { name, override } of cases) {
    if (wanted.length && !wanted.includes(name)) continue;
    try {
        fs.writeFileSync(path.join(dir, `${name}.cpp`), generateCppCode(buildCfg(override)));
        console.log("generated", `${name}.cpp`);
    } catch (e) {
        fail++;
        console.log("FAIL", name, "-", e.message);
    }
}
process.exit(fail ? 1 : 0);
