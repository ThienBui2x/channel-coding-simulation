# Code generation tests

Checks that "Download Code Construction" output compiles and runs
against CECCO. Cases are defined once in `cases.json` (shared base
config + per-case overrides); `generate.mjs` calls the same
`generateCppCode(cfg)` as the website download.

## Run
```bash
cd test/code_generation
node generate.mjs && make run     # all cases
node generate.mjs HamCode && make out/HamCode.out   # one case
```
Needs `CECCO_LIB` set, clang++-18. Output: `-------` separator,
green `SUCCESS`, red `FAIL`, continues past failures.
**SUCCESS = compiled and ran without crashing.** A decoder failure
exception (e.g. empty candidate list) is CECCO behaviour, not a
codegen bug, and shows as FAIL.

## Add a case
Add one entry to `cases.json`: name + only the fields that differ
from `base`. Generated `*.cpp` and `out/` are gitignored; do not
commit them.
