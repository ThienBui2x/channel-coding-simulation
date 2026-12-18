/** --------------------------------------------------------------------------------- *
 *  @file F_3_1_P_0.cpp                                                               *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Ternary field F3 (poly 0, no extension): binary-family suites over F3.     *
 *  @note The filename is the field definition: run.sh parses F_<id>_<ext>_P_<coeffs> *
 *        into FIELD_ID / POLY_VEC / EXTEND_FIELD compiler flags, so renaming this    *
 *        file changes the field it is built for.                                     *
 *  @note Repetition, SPC, Hamming, Simplex and Golay suites, HARD only.              *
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
 * @note __FILE__ stem names the report (report/test-reports-for-F_3_1_P_0.html).
 */
int main() {
    vector<TestSuite> suites = {
        suiteRepC(3, SimType::HARD),
        suiteSPCC(3, SimType::HARD),
        suiteHamC(3, SimType::HARD),          
        suiteSimC(3, SimType::HARD),
        suiteGolC(SimType::HARD),
    };

    return runAll(suites, __FILE__);
}
