#ifndef TEST_CONFIG_H
#define TEST_CONFIG_H
#pragma once
#include "types.hpp"
// Moved from codes/test/ to test/mc_simulation/include/ (2026-12-18).
// Header name and factory names unchanged: local codes/sims.cpp includes
// "test_config.hpp" and calls these factories; root Makefile INCLUDES
// now points here, so no change needed in sims.cpp.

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
inline CodeConfig codeCfg(void) {
    CodeConfig cfg{};
    cfg.isDual = false;
    cfg.isSys = false;  
    cfg.mod = ModType::IDLE;
    return cfg;
}
inline CodeConfig RepCodeCfg(int length) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Rep";
    cfg.param = length;
    return cfg;
}
inline CodeConfig SPCCodeCfg(int size) {
    CodeConfig cfg = codeCfg();
    cfg.type = "SPC";
    cfg.param = size;
    return cfg;
}
inline CodeConfig HamCodeCfg(int s) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Ham";
    cfg.param = s;
    return cfg;
}
inline CodeConfig SimCodeCfg(int s) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Sim";
    cfg.param = s;
    return cfg;    
}
inline CodeConfig GolCodeCfg() {
    CodeConfig cfg = codeCfg();
    cfg.type = "Gol";
    return cfg;
}
inline CodeConfig RMCodeCfg(int order, int m) {
    CodeConfig cfg = codeCfg();
    cfg.type = "RM";
    cfg.param = m;
    cfg.order = order;
    return cfg;
}
inline CodeConfig LinCodeCfg(string type, string matrix) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Lin";
    cfg.matType = type;
    cfg.matrix = matrix;
    return cfg;
}
inline CodeConfig ConvoCodeCfg(string octal, int L) {
    CodeConfig cfg = codeCfg();
    cfg.type = "CC";
    cfg.octal = octal;
    cfg.param = L;
    return cfg;
}
inline CodeConfig RSCodeCfg(int alpha, int b, int k) {
    CodeConfig cfg = codeCfg();
    cfg.type = "RS";
    cfg.alpha = alpha;
    cfg.b = b;
    cfg.param = k;
    return cfg;    
}
inline CodeConfig GRSCodeCfg(string locator, string multiplier, int k) {
    CodeConfig cfg = codeCfg();
    cfg.type = "GRS";
    cfg.locator = locator;
    cfg.multiplier = multiplier;
    cfg.param = k;
    return cfg;    
}
inline CodeConfig BCHCodeCfg(int alpha, int b, int delta) {
    CodeConfig cfg = codeCfg();
    cfg.type = "BCH";
    cfg.alpha = alpha;
    cfg.b = b;
    cfg.param = delta;
    return cfg;
}
inline CodeConfig AltCodeCfg(string locator, string multiplier, int delta) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Alt";
    cfg.locator = locator;
    cfg.multiplier = multiplier;
    cfg.param = delta;
    return cfg;
}
inline CodeConfig GoppaCodeCfg(string locator, int delta) {
    CodeConfig cfg = codeCfg();
    cfg.type = "Gop";
    cfg.locator = locator;
    cfg.param = delta;
    return cfg;
}
inline CodeConfig ModCodeCfg(CodeConfig baseCfg, unsigned mod, std::vector<size_t> pos, string vec) {
    CodeConfig cfg = baseCfg;
    cfg.mod = mod;
    cfg.pos = pos;
    cfg.vec = vec;
    return cfg;
}
inline CodeConfig ProdCodeCfg() {
    CodeConfig cfg = codeCfg();
    cfg.type = "Prod";
    return cfg;
}
inline CodeConfig ConcatCodeCfg() {
    CodeConfig cfg = codeCfg();
    cfg.type = "Concat";
    return cfg;
}
inline DecConfig decCfg(SimType channel, DecType type) {
    DecConfig cfg;
    cfg.isSim = true;
    cfg.channel = channel;
    cfg.type = type;
    return cfg;
}
inline DecConfig LC_OSDecCfg(int delta, int ellMax) {
    DecConfig cfg = decCfg(SOFT, LC_OS_DEC);
    cfg.lc_osd.delta = delta;
    cfg.lc_osd.ellMax = ellMax;
    return cfg;
}
inline DecConfig GSA_listDeccfg(int mul, int size) {
    DecConfig cfg = decCfg(HARD, GSA_LDEC);
    cfg.GSA.mul = mul;
    cfg.GSA.size = size;
    return cfg;
}
inline DecConfig KVA_listDecCfg(int strength, int size) {
    DecConfig cfg = decCfg(SOFT, KVA_LDEC);
    cfg.KVA.strength = strength;
    cfg.KVA.size = size;
    return cfg;
}

// ---- convenience for adding cases (night_test.hpp / suites) ----
inline SimConfig simCfg(double startEbN0, double stopEbN0, double stepEbN0,
                        int errorWordsGoal = 100, double stopPx = 0.0) {
    SimConfig cfg = simCfg();
    cfg.startEbN0 = startEbN0; cfg.stopEbN0 = stopEbN0; cfg.stepEbN0 = stepEbN0;
    cfg.errorWordsGoal = errorWordsGoal; cfg.stopPx = stopPx;
    if (stopPx > 0) cfg.stepPx = stopPx;
    return cfg;
}
inline DecConfig prodDecCfg(int iterations) {
    DecConfig cfg = decCfg(HARD, BD_DEC); cfg.param = iterations; return cfg;
}
#endif /* TEST_CONFIG_H */