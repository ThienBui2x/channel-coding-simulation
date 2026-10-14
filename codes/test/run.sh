#!/usr/bin/env bash
# codes/test/run.sh
#
# Usage (from anywhere):
#   ./run.sh "Your Name"                          # all F_*_*_P_*.cpp in codes/test
#   ./run.sh "Your Name" F_2_1_P_0 F_2_3_P_1_0_1_1  # only these tests (no .cpp)
#
# File name convention:  F_<FIELD_ID>_<EXTEND_VAL>_P_<c0>_<c1>_..._<cn>.cpp
#   FIELD_ID    -> -DFIELD_ID=<FIELD_ID>
#   EXTEND_VAL  -> information only, not used (must still be a number)
#   P_<coeffs>  -> POLY_VEC = std::array{c0,c1,...,cn}
#   poly is exactly "0" -> EXTEND_FIELD=0, otherwise EXTEND_FIELD=1
#
# Examples:
#   F_2_1_P_0        FIELD_ID=2  POLY_VEC="std::array{0}"        EXTEND_FIELD=0
#   F_2_3_P_1_0_1_1  FIELD_ID=2  POLY_VEC="std::array{1,0,1,1}"  EXTEND_FIELD=1
#
# Reports:               codes/test/report/test-reports-for-<name>.html

set -u

AUTHOR="${1:-}"
if [[ -z "$AUTHOR" ]]; then
    echo "usage: $0 \"Your Name\" [test_stem ...]" >&2
    exit 2
fi
shift

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TEST_DIR="$ROOT/codes/test"

RED=$'\033[31m'  
GRN=$'\033[32m'
ORG=$'\033[38;5;208m'
RST=$'\033[0m'

# ---- which tests to run
STEMS=()
if [[ $# -gt 0 ]]; then
    STEMS=("$@")
else
    for f in "$TEST_DIR"/F_*_*_P_*.cpp; do
        [[ -e "$f" ]] && STEMS+=("$(basename "$f" .cpp)")
    done
fi
if [[ ${#STEMS[@]} -eq 0 ]]; then
    echo "no test files found in $TEST_DIR" >&2
    exit 2
fi

failed=()

for stem in "${STEMS[@]}"; do
    echo
    echo "=================== $stem ==================="

    if [[ ! -f "$TEST_DIR/$stem.cpp" ]]; then
        echo "${ORG}[SKIP]${RST} $TEST_DIR/$stem.cpp not found"
        failed+=("$stem (missing file)")
        continue
    fi

    # Interpret the file name. "[[ string =~ regex ]]" matches an extended regex;
    # on success bash stores the match in the array BASH_REMATCH:
    #   BASH_REMATCH[0] = the whole match
    #   BASH_REMATCH[1] = text of the 1st  (...) group  -> FIELD_ID
    #   BASH_REMATCH[2] = text of the 2nd  (...) group  -> EXTEND_VAL (unused)
    #   BASH_REMATCH[3] = text of the 3rd  (...) group  -> coefficients, e.g. 1_0_1_1
    #   BASH_REMATCH[4] = the inner (_[0-9]+) group, not needed
    # Groups are numbered by their opening parenthesis. The regex is written
    # WITHOUT quotes on purpose (quoting it would make bash match it literally).
    if [[ ! "$stem" =~ ^F_([0-9]+)_([0-9]+)_P_([0-9]+(_[0-9]+)*)(__[A-Za-z0-9_]+)?$ ]]; then
        echo "${ORG}[SKIP]${RST} bad file name (expected F_<id>_<extval>_P_<c0>_<c1>_...)"
        failed+=("$stem (bad name)")
        continue
    fi
    # Copy BASH_REMATCH right away: the next [[ =~ ]] would overwrite it.
    id="${BASH_REMATCH[1]}"
    raw_coeffs="${BASH_REMATCH[3]}"          # e.g. "1_0_1_1"

    coeffs="${raw_coeffs//_/,}"              # ${var//old/new} = replace ALL "_" by "," -> "1,0,1,1"
    poly="std::array{${coeffs}}"

    if [[ "$coeffs" == "0" ]]; then
        ext=0                                # poly is just 0 -> no field extension
    else
        ext=1
    fi

    out="$ROOT/codes/test/out/$stem.out" 
    rm -f "$out"            # the -D values are not tracked by make: always rebuild

    echo "EXTEND_FIELD=$ext  FIELD_ID=$id  POLY_VEC=$poly"
    if ! (cd "$ROOT" && make "$out" \
              EXTEND_FIELD="$ext" FIELD_ID="$id" POLY_VEC="$poly" V=1); then
        echo "${RED}[FAIL]${RST} build: $stem"
        failed+=("$stem (build)")
        continue
    fi

    # run inside codes/test so that ./report/ ends up there
    if ! (cd "$TEST_DIR" && TEST_AUTHOR="$AUTHOR" "./out/$stem.out"); then
        echo "${RED}[FAIL]${RST} run: $stem"
        failed+=("$stem (run)")
    fi
done

echo
echo "=================== summary ==================="
echo "reports: $TEST_DIR/report/"
if [[ ${#failed[@]} -gt 0 ]]; then
    echo "${RED}[FAILED]${RST}:"
    printf '  %s\n' "${failed[@]}"
    exit 1
fi
echo "all ${#STEMS[@]} test file(s) passed"