# MC simulation tests

Monte-Carlo simulation behaviour/results on the host machine
(not one-by-one in the browser). Moved from `codes/test/`.

## Run
```bash
cd test/mc_simulation
./run.sh "Your Name"                      # all cases
./run.sh "Your Name" F_2_1_P_0            # one field/case file
./run.sh "Your Name" F_2_4_P_1_0_0_1_1__night   # night test
```
Needs `CECCO_LIB` set (headers in `$CECCO_LIB/cecco`), clang++-18.
Reports: `report/test-reports-for-<stem>.html` (kept as before).
Output: `-------` separator, green `SUCCESS`, red `FAIL`, continues
past failures, non-zero exit if any failed.

**SUCCESS = ran without crashing/throwing.** No assertions on the
curves; judge behaviour from the report. A decoder failure exception
(e.g. empty candidate list) is CECCO behaviour and shows as FAIL.

## Add a case (easy interface)
- Night / parameter sweep: edit `night_test.hpp`, one `case_(...)`
  line per case (example: RS [15,5] GSA (m,l) pairs included).
- Permanent suite: add a `suiteXxx()` in `include/test_suites.hpp`
  using `case_("name", CodeCfg(...), decCfg(...))`, then list it in
  the matching `cases/F_<field>_...cpp`.
- New field: copy a `cases/F_*.cpp`, name encodes compile-time field
  `F_<FIELD_ID>_<EXT>_P_<poly coeffs>[__tag].cpp`.

Layout: `include/` config+suites+runner (header names unchanged, so
local `codes/sims.cpp` including `test_config.hpp` still works via
the root Makefile include path), `cases/` field files, `out/ log/
report/` generated (gitignored).
