#ifndef TYPES_H
#define TYPES_H

#pragma once
#include "commons.hpp"

struct SimConfig {
    int         errorBitsGoal;
    int         maxTotalBits;
    uint32_t    seed;
    bool        isInfoOnly;
    int         startEbNO;
    int         stopEbNO;
    double      stepEbNO;
    double      stopPx; 
    double      stepPx;
};

/* bool isSimulation 
 *  'true' -> run simulation with SimConfig
 *  'false -> run calculated closed-form formular or Bhattacharya Bound
 */
struct LC_OS_Dec {
    int delta;
    int ellMax;
};
struct GSA_LDec {
    int mul;
    int size;
};
struct KVA_LDec {
    int strength;
    int size;
};

struct CodeConfig {
    string type;
    int param;
    int order;
    string matType;
    string matrix;
    int alpha;
    int beta;
    string locator;
    string multiplier;
    string octal;
    int simType;
    int decodingType;
    bool isDual;
    bool isSys;
    bool isSim;
    LC_OS_Dec lc_osd;
    GSA_LDec GSA;
    KVA_LDec KVA;
};

template<typename T>
struct Perr {
    double px;
    std::vector<T> bitErr;
    std::vector<T> wordErr;
    std::vector<T> wordFail;
};

template<typename T>
struct SimRes {
    std::string infoMsg; 
    size_t n;
    size_t k;  
    int lenPerr;
    std::vector<Perr<T>> perr; 
    std::vector<T> EbNO_const;
    std::vector<T> peVals;
};

enum SimType {
    HARD = 0,
    SOFT = 1
};

enum DecType {
    ML_DECODING = 0,
    BD_DECODING,
    ss_MAP_DECODING,
    REC_DECODING,
    BP_DECODING,
    LC_OS_DECODING,
    GSA_LDECODING,
    VI_LDECODING,
    KVA_LDECODING
};

#endif /* TYPES_H */