/** --------------------------------------------------------------------------------- *
 *  @file F_2_4_P_1_0_0_1_1__RS.cpp                                                   *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Field F16 (poly 1,0,0,1,1): Reed-Solomon family and subfield codes.        *
 *  @note The filename is the field definition: run.sh parses F_<id>_<ext>_P_<coeffs> *
 *        into FIELD_ID / POLY_VEC / EXTEND_FIELD compiler flags, so renaming this    *
 *        file changes the field it is built for.                                     *
 *  @note RS k = 3..13 step 2 (HARD ML), RS k = 5 SOFT KVA, plus BCH, alternant and   *
 *        Goppa coverage suites.                                                      *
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
 *       F_2_4_P_1_0_0_1_1__RS.html).
 */
int main() {
    vector<TestSuite> suites = {
        suiteRS(2,1,3, SimType::HARD),  
        suiteRS(2,1,5, SimType::HARD),
        suiteRS(2,1,7, SimType::HARD),
        suiteRS(2,1,9, SimType::HARD),
        suiteRS(2,1,11, SimType::HARD),
        suiteRS(2,1,13, SimType::HARD),
        suiteRS(2,1,5, SimType::SOFT),
        suiteBCHC(),
        suiteAltC(),
        suiteGopC(),
    };

    return runAll(suites, __FILE__);
}
