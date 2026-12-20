/** --------------------------------------------------------------------------------- *
 *  @file night_test.hpp                                                              *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Overnight test suites: fill this file, then run it via the __night case    *
 *         file.                                                                      *
 *  @note Run: ./run.sh "Your Name" F_2_4_P_1_0_0_1_1__night. Report: report/test-    *
 *        reports-for-F_2_4_P_1_0_0_1_1__night.html.                                  *
 *  @note Add a case = one case_(...) line. Change sim range/goal in simCfg(start,    *
 *        stop, step, errorWordsGoal, stopPx).                                        *
 *  @note Field is compile-time: this file is built as F16 (see the __night case      *
 *        filename). For another field, copy that case file with the matching         *
 *        F_<id>_<ext>_P_<coeffs>__night name.                                        *
 *  @note SUCCESS = simulation ran without crashing/throwing. A decoder failure       *
 *        exception (e.g. empty list) is CECCO behaviour and shows as FAIL: judge the *
 *        curves, not only the colour.                                                *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Includes                                                                     *
 *    2. Night Suites                                                                 *
 * ---------------------------------------------------------------------------------- */

#pragma once
/* ---------------------------------------------------------------------------------- *
 *  1. Includes                                                                       *
 * ---------------------------------------------------------------------------------- */
#include "test_suites.hpp"

/* ---------------------------------------------------------------------------------- *
 *  2. Night Suites                                                                   *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Suites for the overnight run; edit freely, this is the fill-in file.
 * @return Suites handed to runAll() by the __night case file.
 * @note Example below: RS [15,5] over F16, GSA (m, l) pairs (1,2), (2,3), (4,5),
 *       (8,15), Eb/N0 0..8 dB, 100 word errors.
 */
inline vector<testrun::TestSuite> nightSuites() {
    using namespace testrun;
    vector<TestCase> gsa;
    // Example: RS [15,5] over F16, GSA (m, l) pairs.
    for (auto [m, l] : vector<pair<int,int>>{{1,2},{2,3},{4,5},{8,15}})
        gsa.push_back(case_("GSA m=" + to_string(m) + " l=" + to_string(l),
                            RSCodeCfg(2, 1, 5), GSA_listDeccfg(m, l),
                            {}, simCfg(0, 8, 1, 100)));
    return {
        {"Night - RS [15,5] GSA (m,l) pairs", gsa},
        // Add your own suites here, e.g.:
        // {"Night - RS [15,5] KVA", {
        //     case_("KVA strength=2 l=4", RSCodeCfg(2,1,5),
        //           KVA_listDecCfg(2,4), {}, simCfg(0,8,1,100)),
        // }},
    };
}
