/** --------------------------------------------------------------------------------- *
 *  @file F_2_2_P_1_1_1.cpp                                                           *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Field F4 (poly 1,1,1): binary-family suites over the extension field.      *
 *  @note The filename is the field definition: run.sh parses F_<id>_<ext>_P_<coeffs> *
 *        into FIELD_ID / POLY_VEC / EXTEND_FIELD compiler flags, so renaming this    *
 *        file changes the field it is built for.                                     *
 *  @note Repetition, SPC, Hamming and Simplex suites, HARD+SOFT.                     *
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
 *       F_2_2_P_1_1_1.html).
 */
int main() {
    vector<TestSuite> suites = {
        suiteRepC(3, SimType::HARD),
        suiteRepC(3, SimType::SOFT),
        suiteSPCC(3, SimType::HARD),
        suiteSPCC(3, SimType::SOFT),   
        suiteHamC(3, SimType::HARD),
        suiteHamC(3, SimType::SOFT),               
        suiteSimC(3, SimType::HARD),
        suiteSimC(3, SimType::SOFT),  
    };

    return runAll(suites, __FILE__);
}
