/** --------------------------------------------------------------------------------- *
 *  @file test_config.hpp                                                             *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Config factories for the Monte Carlo test suites.                          *
 *  @note Each factory returns a ready SimConfig/CodeConfig/DecConfig so suites and   *
 *        night_test.hpp state only what differs from the defaults.                   *
 *  @note Moved from codes/test/ to test/mc_simulation/include/ (2026-12-18). Header  *
 *        name and factory names unchanged: local codes/sims.cpp includes             *
 *        "test_config.hpp" and calls these factories; the root Makefile INCLUDES now *
 *        points here, so no change was needed in sims.cpp.                           *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Simulation And Base Code Config                                              *
 *    2. Code Config Factories                                                        *
 *    3. Decoder Config Factories                                                     *
 *    4. Convenience Overloads For Adding Cases                                       *
 * ---------------------------------------------------------------------------------- */

#ifndef TEST_CONFIG_H
#define TEST_CONFIG_H
#pragma once
#include "types.hpp"

/* ---------------------------------------------------------------------------------- *
 *  1. Simulation And Base Code Config                                                *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Default Monte Carlo settings shared by the suites.
 * @return Config sweeping Eb/N0 -2 to 8 dB in 2 dB steps, stopping at 100 word
 *         errors or 1,000,000 words, seed 1234.
 * @note stopPx = 0.0 disables the erasure sweep.
 */
inline SimConfig simCfg(void) {
    SimConfig cfg{};
    cfg.errorWordsGoal = 100;
    cfg.maxTotalWords = 1000000;
    cfg.startEbN0 = -2;
    cfg.stopEbN0 = 8;
    cfg.stepEbN0 = 2;
    cfg.seed = 1234;
    cfg.stopPx = 0.0;                       // Set '0.0' for no Erasure
    cfg.stepPx = 0.1;    
    return cfg;
}
/**
 * @brief Base code settings every factory below starts from.
 * @return Non-dual, non-systematic config with no modification (ModType::IDLE);
 *         type/params unset.
 */
inline CodeConfig codeCfg(void) {
    CodeConfig cfg{};
    cfg.isDual = false;
    cfg.isSys = false;  
    cfg.mod = ModType::IDLE;
    return cfg;
}
/* ---------------------------------------------------------------------------------- *
 *  2. Code Config Factories                                                          *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Repetition code config.
 * @param length Repetition length, stored in param.
 * @return CodeConfig of type "Rep".
 */
inline CodeConfig RepCodeCfg(int length) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Rep";
    cfg.param = length;
    return cfg;
}
/**
 * @brief Single parity-check code config.
 * @param size Code size, stored in param.
 * @return CodeConfig of type "SPC".
 */
inline CodeConfig SPCCodeCfg(int size) {
    CodeConfig cfg = codeCfg();
    cfg.type = "SPC";
    cfg.param = size;
    return cfg;
}
/**
 * @brief Hamming code config.
 * @param s Hamming parameter s, stored in param.
 * @return CodeConfig of type "Ham".
 */
inline CodeConfig HamCodeCfg(int s) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Ham";
    cfg.param = s;
    return cfg;
}
/**
 * @brief Simplex code config.
 * @param s Simplex parameter s, stored in param.
 * @return CodeConfig of type "Sim".
 */
inline CodeConfig SimCodeCfg(int s) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Sim";
    cfg.param = s;
    return cfg;    
}
/**
 * @brief Golay code config (no parameters).
 * @return CodeConfig of type "Gol".
 */
inline CodeConfig GolCodeCfg() {
    CodeConfig cfg = codeCfg();
    cfg.type = "Gol";
    return cfg;
}
/**
 * @brief Reed-Muller code config.
 * @param order Code order.
 * @param m Exponent m, stored in param (not order).
 * @return CodeConfig of type "RM".
 */
inline CodeConfig RMCodeCfg(int order, int m) {
    CodeConfig cfg = codeCfg();
    cfg.type = "RM";
    cfg.param = m;
    cfg.order = order;
    return cfg;
}
/**
 * @brief Linear code from an explicit matrix.
 * @param type Matrix kind, e.g. "G" (stored in matType).
 * @param matrix Matrix literal as a string.
 * @return CodeConfig of type "Lin".
 */
inline CodeConfig LinCodeCfg(string type, string matrix) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Lin";
    cfg.matType = type;
    cfg.matrix = matrix;
    return cfg;
}
/**
 * @brief Convolutional code config.
 * @param octal Generator polynomials in octal-string form.
 * @param L Constraint-length parameter, stored in param.
 * @return CodeConfig of type "CC".
 */
inline CodeConfig ConvoCodeCfg(string octal, int L) {
    CodeConfig cfg = codeCfg();
    cfg.type = "CC";
    cfg.octal = octal;
    cfg.param = L;
    return cfg;
}
/**
 * @brief Reed-Solomon code config.
 * @param alpha Primitive element.
 * @param b First root exponent offset.
 * @param k Dimension, stored in param.
 * @return CodeConfig of type "RS".
 */
inline CodeConfig RSCodeCfg(int alpha, int b, int k) {
    CodeConfig cfg = codeCfg();
    cfg.type = "RS";
    cfg.alpha = alpha;
    cfg.b = b;
    cfg.param = k;
    return cfg;    
}
/**
 * @brief Generalised Reed-Solomon code config.
 * @param locator Locator vector as a string literal.
 * @param multiplier Multiplier vector as a string literal.
 * @param k Dimension, stored in param.
 * @return CodeConfig of type "GRS".
 */
inline CodeConfig GRSCodeCfg(string locator, string multiplier, int k) {
    CodeConfig cfg = codeCfg();
    cfg.type = "GRS";
    cfg.locator = locator;
    cfg.multiplier = multiplier;
    cfg.param = k;
    return cfg;    
}
/**
 * @brief BCH code config.
 * @param alpha Primitive element.
 * @param b First root exponent offset.
 * @param delta Designed distance, stored in param.
 * @return CodeConfig of type "BCH".
 */
inline CodeConfig BCHCodeCfg(int alpha, int b, int delta) {
    CodeConfig cfg = codeCfg();
    cfg.type = "BCH";
    cfg.alpha = alpha;
    cfg.b = b;
    cfg.param = delta;
    return cfg;
}
/**
 * @brief Alternant code config.
 * @param locator Locator vector as a string literal.
 * @param multiplier Multiplier vector as a string literal.
 * @param delta Designed distance, stored in param.
 * @return CodeConfig of type "Alt".
 */
inline CodeConfig AltCodeCfg(string locator, string multiplier, int delta) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Alt";
    cfg.locator = locator;
    cfg.multiplier = multiplier;
    cfg.param = delta;
    return cfg;
}
/**
 * @brief Goppa code config.
 * @param locator Locator vector as a string literal.
 * @param delta Designed distance, stored in param.
 * @return CodeConfig of type "Gop".
 */
inline CodeConfig GoppaCodeCfg(string locator, int delta) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Gop";
    cfg.locator = locator;
    cfg.param = delta;
    return cfg;
}
/**
 * @brief Apply a code modification to a copy of a base config.
 * @param baseCfg Code to modify (copied, not mutated).
 * @param mod Modification kind (ModType value).
 * @param pos Positions the modification acts on.
 * @param vec Vector literal used by the modification.
 * @return Modified CodeConfig.
 */
inline CodeConfig ModCodeCfg(CodeConfig baseCfg, unsigned mod, std::vector<size_t> pos, string vec) {
    CodeConfig cfg = baseCfg;
    cfg.mod = mod;
    cfg.pos = pos;
    cfg.vec = vec;
    return cfg;
}
/**
 * @brief Product code config; components are supplied separately as comps.
 * @return CodeConfig of type "Prod".
 */
inline CodeConfig ProdCodeCfg() {
    CodeConfig cfg = codeCfg();
    cfg.type = "Prod";
    return cfg;
}
/**
 * @brief Concatenated code config; outer/inner codes are supplied as comps.
 * @return CodeConfig of type "Concat".
 */
inline CodeConfig ConcatCodeCfg() {
    CodeConfig cfg = codeCfg();
    cfg.type = "Concat";
    return cfg;
}
/* ---------------------------------------------------------------------------------- *
 *  3. Decoder Config Factories                                                       *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Base decoder config for one channel/decoder pair.
 * @param channel HARD or SOFT input.
 * @param type Decoder kind (DecType value).
 * @return DecConfig with isSim set; decoder-specific fields unset.
 */
inline DecConfig decCfg(SimType channel, DecType type) {
    DecConfig cfg;
    cfg.isSim = true;
    cfg.channel = channel;
    cfg.type = type;
    return cfg;
}
/**
 * @brief LC-OSD decoder config (soft input).
 * @param delta LC-OSD delta parameter.
 * @param ellMax Maximum list/order parameter ellMax.
 * @return Soft LC_OS_DEC DecConfig.
 */
inline DecConfig LC_OSDecCfg(int delta, int ellMax) {
    DecConfig cfg = decCfg(SOFT, LC_OS_DEC);
    cfg.lc_osd.delta = delta;
    cfg.lc_osd.ellMax = ellMax;
    return cfg;
}
/**
 * @brief Guruswami-Sudan (GSA) list-decoder config (hard input).
 * @param mul Multiplicity m.
 * @param size List-size parameter l.
 * @return Hard GSA_LDEC DecConfig.
 * @note Spelling is GSA_listDeccfg (lowercase c), unlike KVA_listDecCfg; callers
 *       use it as-is.
 */
inline DecConfig GSA_listDeccfg(int mul, int size) {
    DecConfig cfg = decCfg(HARD, GSA_LDEC);
    cfg.GSA.mul = mul;
    cfg.GSA.size = size;
    return cfg;
}
/**
 * @brief Koetter-Vardy (KVA) list-decoder config (soft input).
 * @param strength Interpolation strength.
 * @param size List-size parameter l.
 * @return Soft KVA_LDEC DecConfig.
 */
inline DecConfig KVA_listDecCfg(int strength, int size) {
    DecConfig cfg = decCfg(SOFT, KVA_LDEC);
    cfg.KVA.strength = strength;
    cfg.KVA.size = size;
    return cfg;
}

/* ---------------------------------------------------------------------------------- *
 *  4. Convenience Overloads For Adding Cases                                         *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief simCfg() with an explicit sweep, for adding cases (night_test.hpp /
 *        suites).
 * @param startEbN0 Sweep start [dB].
 * @param stopEbN0 Sweep stop [dB].
 * @param stepEbN0 Sweep step [dB].
 * @param errorWordsGoal Word-error stopping goal.
 * @param stopPx Erasure stop; 0.0 (default) disables erasures.
 * @return Config based on simCfg(), so seed and word cap are inherited.
 * @note With stopPx > 0 the erasure step is set to stopPx itself (single step).
 */
inline SimConfig simCfg(double startEbN0, double stopEbN0, double stepEbN0,
                        int errorWordsGoal = 100, double stopPx = 0.0) {
    SimConfig cfg = simCfg();
    cfg.startEbN0 = startEbN0; cfg.stopEbN0 = stopEbN0; cfg.stepEbN0 = stepEbN0;
    cfg.errorWordsGoal = errorWordsGoal; cfg.stopPx = stopPx;
    if (stopPx > 0) cfg.stepPx = stopPx;
    return cfg;
}
/**
 * @brief Iterative product-code decoder config (hard, bounded-distance).
 * @param iterations Number of decoding iterations, stored in param.
 * @return Hard BD_DEC DecConfig.
 */
inline DecConfig prodDecCfg(int iterations) {
    DecConfig cfg = decCfg(HARD, BD_DEC); cfg.param = iterations; return cfg;
}
#endif /* TEST_CONFIG_H */
