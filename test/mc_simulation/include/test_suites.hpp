/** --------------------------------------------------------------------------------- *
 *  @file test_suites.hpp                                                             *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Ready-made TestSuites grouped by code family, plus the case_ helper.       *
 *  @note Case files pick suites from here; the compile-time field comes from the     *
 *        case filename (see run.sh), so a suite only belongs in a case file whose    *
 *        field it fits (e.g. BCH/Alternant/Goppa under F16).                         *
 *  @note Default simulation settings come from simCfg() in test_config.hpp.          *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Binary Code Suites                                                           *
 *    2. Reed-Solomon And Generalised Reed-Solomon Suites                             *
 *    3. Case Helper And Coverage Suites                                              *
 * ---------------------------------------------------------------------------------- */

#ifndef TEST_SUITES_H
#define TEST_SUITES_H
#pragma once

#include "test_runner.hpp"

/* ---------------------------------------------------------------------------------- *
 *  1. Binary Code Suites                                                             *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Repetition-code suite.
 * @param length Repetition length.
 * @param channel HARD or SOFT.
 * @return Suite for that channel.
 * @note HARD runs ML/BD; SOFT runs ML, ss-MAP, BP and LC-OSD (delta 4, ellMax
 *       1024).
 */
inline testrun::TestSuite suiteRepC(int length, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Repetition Code - length = " + to_string(length) + " - HARD", {
            {"ML_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, BD_DEC)}, 
        }};            
    } else {
        return {"Repetition Code - length = " + to_string(length) + " - SOFT", {
            {"ML_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), RepCodeCfg(length), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), RepCodeCfg(length), LC_OSDecCfg(4,1024)},
        }};  
    } 
}
/**
 * @brief Single parity-check code suite.
 * @param size Code size.
 * @param channel HARD or SOFT.
 * @return Suite for that channel.
 * @note HARD runs ML/BD; SOFT runs ML, ss-MAP, BP and LC-OSD (delta 4, ellMax
 *       1024).
 */
inline testrun::TestSuite suiteSPCC(int size, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Single Parity-Check Code - size = " + to_string(size) + " - HARD", {
            {"ML_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, BD_DEC)},
        }};         
    } else {
        return {"Single Parity-Check Code - size = " + to_string(size) + " - SOFT", {
            {"ML_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), SPCCodeCfg(size), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), SPCCodeCfg(size), LC_OSDecCfg(4,1024)},
        }};  
    }
  
}
/**
 * @brief Hamming code suite.
 * @param s Hamming parameter s.
 * @param channel HARD or SOFT.
 * @return Suite for that channel.
 * @note HARD runs ML/BD; SOFT runs ML, ss-MAP, BP and LC-OSD (delta 4, ellMax
 *       1024).
 */
inline testrun::TestSuite suiteHamC(int s, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Hamming Code - s-param = " + to_string(s) + " - HARD", {
            {"ML_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, BD_DEC)}, 
        }};        
    } else {
        return {"Hamming Code - s-param = " + to_string(s) + " - SOFT", {
            {"ML_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), HamCodeCfg(s), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), HamCodeCfg(s), LC_OSDecCfg(4,1024)},
        }}; 
    }       
}
/**
 * @brief Simplex code suite.
 * @param s Simplex parameter s.
 * @param channel HARD or SOFT.
 * @return Suite for that channel.
 * @note HARD runs ML/BD; SOFT runs ML, ss-MAP, BP and LC-OSD (delta 4, ellMax
 *       1024).
 */
inline testrun::TestSuite suiteSimC(int s, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Simplex Code - s-param = " + to_string(s) + " - HARD", {
            {"ML_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, BD_DEC)},
        }}; 
    } else {
        return {"Simplex Code - s-param = " + to_string(s) + " - SOFT", {
            {"ML_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), SimCodeCfg(s), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), SimCodeCfg(s), LC_OSDecCfg(4,1024)},
        }};    
    }  
}
/**
 * @brief Golay code suite.
 * @param channel HARD or SOFT.
 * @return Suite for that channel.
 * @note HARD runs ML/BD; SOFT runs ML, ss-MAP, BP and LC-OSD (delta 4, ellMax
 *       1024).
 */
inline testrun::TestSuite suiteGolC(SimType channel) {
    if (channel == SimType::HARD) {
        return {"Golay Code - HARD", {
            {"ML_DEC", simCfg(), GolCodeCfg(), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), GolCodeCfg(), decCfg(channel, BD_DEC)},
        }}; 
    } else {
        return {"Golay Code - SOFT", {
            {"ML_DEC", simCfg(), GolCodeCfg(), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), GolCodeCfg(), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), GolCodeCfg(), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), GolCodeCfg(), LC_OSDecCfg(4,1024)},
        }}; 
    }       
}
/**
 * @brief Reed-Muller code suite.
 * @param order Code order.
 * @param m Exponent m.
 * @param channel HARD or SOFT.
 * @return Suite for that channel.
 * @note HARD additionally runs REC_DEC; SOFT as in the other binary suites.
 */
inline testrun::TestSuite suiteRMC(int order, int m, SimType channel) {
    if (channel == SimType::HARD) {
        return {"Reed-Muller Code - order = " + to_string(order) + " & exp-m = " + to_string(m) + " - HARD", {
            {"ML_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, BD_DEC)},
            {"REC_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, REC_DEC)},  
        }};           
    } else {
        return {"Reed-Muller Code - order = " + to_string(order) + " & exp-m = " + to_string(m) + " - SOFT", {
            {"ML_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), RMCodeCfg(order, m), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), RMCodeCfg(order, m), LC_OSDecCfg(4,1024)},
        }};  
    }   
}
/**
 * @brief Convolutional code suite (constraint parameter fixed at 6).
 * @param octal Generator polynomials in octal-string form.
 * @param channel HARD or SOFT.
 * @return Suite for that channel.
 * @note HARD runs ML/BD; SOFT runs ML, ss-MAP, BP and LC-OSD (delta 4, ellMax
 *       1024).
 */
inline testrun::TestSuite suiteCC(string octal, SimType channel) {
    if (channel == SimType::HARD) {
        return { "Convolutional Code " + octal + " HARD", {
            {"ML_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, ML_DEC)},
            {"BD_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, BD_DEC)},
        }};
    } else {
        return { "Convolutional Code " + octal + " SOFT", {
            {"ML_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, ML_DEC)},
            {"ss_MAP_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, ss_MAP_DEC)},
            {"BP_DEC", simCfg(), ConvoCodeCfg(octal, 6), decCfg(channel, BP_DEC)},
            {"LC_OS_DEC", simCfg(), ConvoCodeCfg(octal, 6), LC_OSDecCfg(4,1024)},
        }};
    }
}
/* ---------------------------------------------------------------------------------- *
 *  2. Reed-Solomon And Generalised Reed-Solomon Suites                               *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Reed-Solomon suite: one case, decoder chosen by channel.
 * @param alpha Primitive element.
 * @param b First root exponent offset.
 * @param k Dimension.
 * @param channel HARD: ML; SOFT: KVA list (strength 2, l 4).
 * @return Single-case suite.
 */
inline testrun::TestSuite suiteRS(int alpha, int b, int k, SimType channel) {
    if (channel == SimType::HARD) {
        string name = "alpha=" + to_string(alpha) + " b=" + to_string(b) + " k=" + to_string(k);
        return { " Reed-Solomon Code - HARD - ML_Dec", {
            {name, simCfg(), RSCodeCfg(alpha, b, k), decCfg(channel, ML_DEC)},
        }};
    } else {
        return { "Reed-Solomon Code - SOFT - KVA List Dec", {
            {"strength=2 l=4", simCfg(), RSCodeCfg(alpha, b, k), KVA_listDecCfg(2, 4)},
        }};
    }
}
/**
 * @brief Generalised Reed-Solomon suite.
 * @param a Locator vector as a string literal.
 * @param d Multiplier vector as a string literal.
 * @param k Dimension.
 * @param channel HARD: GSA (m, l) grid; SOFT: single KVA case.
 * @return Suite for that channel.
 * @note HARD sweeps twelve (m, l) pairs, so it is the long-running suite here.
 */
inline testrun::TestSuite suiteGRS(string a, string d, int k, SimType channel) {
    if (channel == SimType::HARD) {
        return { "General Reed-Solomon Code - GSA List Dec", {
            {"m=2 l=3", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(2, 3)},
            {"m=2 l=4", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(2, 4)},
            {"m=3 l=4", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(3, 4)},
            {"m=3 l=5", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(3, 5)},
            {"m=4 l=5", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(4, 5)},
            {"m=3 l=6", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(3, 6)},
            {"m=4 l=6", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(4, 6)},
            {"m=5 l=6", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(5, 6)},
            {"m=3 l=7", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(3, 7)},
            {"m=4 l=7", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(4, 7)},
            {"m=5 l=7", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(5, 7)},
            {"m=6 l=7", simCfg(), GRSCodeCfg(a, d, k), GSA_listDeccfg(6, 7)},
        }};
    } else {
        return { "General Reed-Solomon Code - SOFT - KVA List Dec", {
            {"strength=2 l=4", simCfg(), GRSCodeCfg(a, d, k), KVA_listDecCfg(2, 4)},
        }};
    }
}


/* ---------------------------------------------------------------------------------- *
 *  3. Case Helper And Coverage Suites                                                *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Build one TestCase in one line: the easy add-case interface (see
 *        night_test.hpp).
 * @param name Case name shown in console and report.
 * @param code Code config (factory from test_config.hpp).
 * @param dec Decoder config.
 * @param comps Component codes for Prod/Concat; default none.
 * @param sim Simulation config; default simCfg().
 * @return TestCase ready to drop into a suite.
 */
inline testrun::TestCase case_(string name, CodeConfig code, DecConfig dec,
                               vector<CodeConfig> comps = {}, SimConfig sim = simCfg()) {
    return {name, sim, code, dec, comps};
}
/**
 * @brief Coverage suite: Hamming [7,4] as a linear code via explicit generator
 *        matrix G, HARD ML/BD.
 * @return Single-suite result; factories existed before suites did.
 */
inline testrun::TestSuite suiteLinC() {  // Hamming [7,4] via explicit G
    string G = "{{1,1,0,1,0,0,0},{0,1,1,0,1,0,0},"
               "{0,0,1,1,0,1,0},{0,0,0,1,1,0,1}}";
    return {"Linear Code - Hamming [7,4] G - HARD", {
        case_("ML_DEC", LinCodeCfg("G", G), decCfg(HARD, ML_DEC)),
        case_("BD_DEC", LinCodeCfg("G", G), decCfg(HARD, BD_DEC)),
    }};
}
/**
 * @brief Coverage suite: extended Hamming (s = 3, EXTEND at position 7), HARD ML.
 * @return Single-case suite.
 */
inline testrun::TestSuite suiteModC() {  // extended Hamming [8,4]
    return {"Modified Code - extended Hamming s=3 - HARD", {
        case_("ML_DEC", ModCodeCfg(HamCodeCfg(3), ModType::EXTEND, {7}, "{1,0,0,1}"),
              decCfg(HARD, ML_DEC)),
    }};
}
/**
 * @brief Coverage suite: product code of two systematic Hamming s = 4 codes,
 *        iterative decoding.
 * @return Cases for 2 and 4 iterations; components passed as comps.
 */
inline testrun::TestSuite suiteProdC() {  // Hamming [15,11]^2, iterative
    CodeConfig comp = HamCodeCfg(4); comp.isSys = true;
    return {"Product Code - Hamming s=4 x2 - iterative", {
        case_("iter=2", ProdCodeCfg(), prodDecCfg(2), {comp, comp}),
        case_("iter=4", ProdCodeCfg(), prodDecCfg(4), {comp, comp}),
    }};
}
/**
 * @brief Coverage suite: Hamming s = 3 with erasures (px = 0.01), HARD ML.
 * @return Single-case suite using the simCfg sweep overload.
 */
inline testrun::TestSuite suiteErasureC() {  // Hamming with erasures px>0
    return {"Hamming Code s=3 - erasure px=0.01 - HARD", {
        case_("ML_DEC", HamCodeCfg(3), decCfg(HARD, ML_DEC), {},
              simCfg(-2, 8, 2, 100, 0.01)),
    }};
}
/**
 * @brief Coverage suite: binary BCH (alpha 2, b 1, delta 5), HARD ML/BD.
 * @return Single-suite result.
 * @note Needs the F16 compile-time field, i.e. an F_2_4_... case file.
 */
inline testrun::TestSuite suiteBCHC() {  // binary BCH, F16 compile field
    return {"BCH Code - alpha=2 b=1 delta=5 - HARD", {
        case_("ML_DEC", BCHCodeCfg(2, 1, 5), decCfg(HARD, ML_DEC)),
        case_("BD_DEC", BCHCodeCfg(2, 1, 5), decCfg(HARD, BD_DEC)),
    }};
}
/**
 * @brief Coverage suite: alternant code (delta 3), HARD ML.
 * @return Single-case suite.
 * @note Locator/multiplier use the same realistic parameters as the code-generation
 *       cases.
 */
inline testrun::TestSuite suiteAltC() {  // same realistic params as codegen
    return {"Alternant Code - delta=3 - HARD", {
        case_("ML_DEC", AltCodeCfg("{1,2,3,4,5,6,7,9,8}",
                                   "{1,2,2,1,1,2,2,1,1}", 3),
              decCfg(HARD, ML_DEC)),
    }};
}
/**
 * @brief Coverage suite: Goppa code (delta 2) with Patterson decoding.
 * @return Single-case suite.
 */
inline testrun::TestSuite suiteGopC() {
    return {"Goppa Code - delta=2 - Patterson", {
        case_("PAT_DEC", GoppaCodeCfg("{1,2,3,4,5,6,7,9,8}", 2),
              decCfg(HARD, PAT_DEC)),
    }};
}
/**
 * @brief Coverage suite: concatenated code, RS outer + Hamming inner, SOFT.
 * @return Single GMD-outer case; outer/inner passed as comps.
 * @note RS outer parameters assume the F8 compile-time field of its case file.
 */
inline testrun::TestSuite suiteConcatC() {  // RS outer (F8) + Hamming inner
    return {"Concatenated Code - RS outer + Hamming inner - SOFT", {
        case_("GMD outer", ConcatCodeCfg(), decCfg(SOFT, ML_DEC),
              {RSCodeCfg(2, 1, 3), HamCodeCfg(3)}),
    }};
}

#endif /* TEST_SUITES_H */
