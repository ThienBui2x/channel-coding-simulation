/* Generate code-construction .cpp files from cases.json.
 * Usage: node generate.mjs [caseName ...]   (default: all cases)
 * Then:  make run                            (clang++-18, see Makefile) */
import { generateCppCode } from "../../public/home-codegen.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(fs.readFileSync(path.join(dir, "cases.json"), "utf8"));
const wanted = process.argv.slice(2);
let fail = 0;
for (const { name, cfg } of cases) {
    if (wanted.length && !wanted.includes(name)) continue;
    try {
        fs.writeFileSync(path.join(dir, `${name}.cpp`), generateCppCode(cfg));
        console.log("generated", `${name}.cpp`);
    } catch (e) {
        fail++;
        console.log("FAIL", name, "-", e.message);
    }
}
process.exit(fail ? 1 : 0);
