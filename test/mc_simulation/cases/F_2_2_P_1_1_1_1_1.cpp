/** --------------------------------------------------------------------------------- *
 *  @file F_2_2_P_1_1_1_1_1.cpp                                                       *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Field F4 (poly 1,1,1,1,1): generalised Reed-Solomon GSA sweep.             *
 *  @note The filename is the field definition: run.sh parses F_<id>_<ext>_P_<coeffs> *
 *        into FIELD_ID / POLY_VEC / EXTEND_FIELD compiler flags, so renaming this    *
 *        file changes the field it is built for.                                     *
 *  @note Single GRS suite (k = 6, HARD) over locators/multipliers 1..15; suiteGRS    *
 *        sweeps the (m, l) grid.                                                     *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Includes                                                                     *
 *    2. Entry Point                                                                  *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Includes                                                                       *
 * ---------------------------------------------------------------------------------- */
#include "test_suites.hpp"
using namespace testrun;

/* ---------------------------------------------------------------------------------- *
 *  2. Entry Point                                                                    *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Run this file's suites and write its HTML report.
 * @return runAll() status: 0 if every case passed, 1 otherwise.
 * @note __FILE__ stem names the report (report/test-reports-for-
 *       F_2_2_P_1_1_1_1_1.html).
 */
int main() {
    string a = "{1,2,3,4,5,6,7,8,9,10,11,12,13,14,15}";
    string d = "{1,2,3,4,5,6,7,8,9,10,11,12,13,14,15}";
    vector<TestSuite> suites = {
        suiteGRS(a,d, 6, SimType::HARD),
    };

    return runAll(suites, __FILE__);
}
