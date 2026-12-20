/** --------------------------------------------------------------------------------- *
 *  @file F_2_5_P_1_0_0_1_0_1__RS.cpp                                                 *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Field F32 (poly 1,0,0,1,0,1): Reed-Solomon at larger k.                    *
 *  @note The filename is the field definition: run.sh parses F_<id>_<ext>_P_<coeffs> *
 *        into FIELD_ID / POLY_VEC / EXTEND_FIELD compiler flags, so renaming this    *
 *        file changes the field it is built for.                                     *
 *  @note RS k = 23, 25, 27, 29 (HARD ML).                                            *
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
 *       F_2_5_P_1_0_0_1_0_1__RS.html).
 */
int main() {
    vector<TestSuite> suites = {
        suiteRS(2,1,23, SimType::HARD), 
        suiteRS(2,1,25, SimType::HARD),
        suiteRS(2,1,27, SimType::HARD),
        suiteRS(2,1,29, SimType::HARD),
    };

    return runAll(suites, __FILE__);
}
