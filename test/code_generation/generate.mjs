/** --------------------------------------------------------------------------------- *
 *  @file generate.mjs                                                                *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Generate code-construction .cpp files from cases.json.                     *
 *  @note cases.json is { base, cases: [{ name, override }] }: base is the shared     *
 *        Config defined once; each case overrides only what changes (deep merge,     *
 *        arrays replace). config.comps entries are likewise partial code configs,    *
 *        merged over base.config.code.                                               *
 *  @note Usage: node generate.mjs [caseName ...] (default: all cases). Then: make    *
 *        run (clang++-18, see Makefile).                                             *
 *  @note Generated .cpp files are build artefacts of public/home-codegen.js: they    *
 *        can be deleted and regenerated any time with this script.                   *
 *  @note home-codegen.js is loaded via $CECCO_WEB_ROOT/public/ (not a relative       *
 *        path), so this script keeps working if the folder structure changes. `make  *
 *        generate` sets CECCO_WEB_ROOT if it is not already in the environment.      *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Imports                                                                      *
 *    2. Codegen Import And Case Loading                                              *
 *    3. Merge Helpers                                                                *
 *    4. Case Generation                                                              *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Imports                                                                        *
 * ---------------------------------------------------------------------------------- */
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

/* ---------------------------------------------------------------------------------- *
 *  2. Codegen Import And Case Loading                                                *
 * ---------------------------------------------------------------------------------- */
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

/* ---------------------------------------------------------------------------------- *
 *  3. Merge Helpers                                                                  *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Test for a plain mergeable object (not null, not an array).
 * @param v Value to test.
 * @return True only for objects deepMerge recurses into; arrays replace.
 */
const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
/**
 * @brief Deep-merge an override over a base value without mutating either.
 * @param baseVal Shared base value.
 * @param overrideVal Case-specific override; wins on conflict.
 * @return Merged clone; non-objects (including arrays) are replaced wholesale.
 */
function deepMerge(baseVal, overrideVal) {
    if (!isObj(baseVal) || !isObj(overrideVal)) return structuredClone(overrideVal);
    const out = structuredClone(baseVal);
    for (const [k, v] of Object.entries(overrideVal))
        out[k] = k in out ? deepMerge(out[k], v) : structuredClone(v);
    return out;
}
/**
 * @brief Build one case Config from base plus its override.
 * @param override Partial case override; defaults to none.
 * @return Full Config for generateCppCode.
 * @note config.comps entries are merged over base.config.code, not over the
 *       already-merged cfg.config.code.
 */
function buildCfg(override = {}) {
    const cfg = deepMerge(base, override);
    if (override.config?.comps)
        cfg.config.comps = override.config.comps.map(comp => deepMerge(base.config.code, comp));
    return cfg;
}


/* ---------------------------------------------------------------------------------- *
 *  4. Case Generation                                                                *
 * ---------------------------------------------------------------------------------- */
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
