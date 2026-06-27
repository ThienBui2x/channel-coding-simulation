#ifndef COMMON_H
#define COMMON_H

#pragma once
#include <vector>
#include "cecco.hpp"

#define EbNOdB_MIN  -2.0
#define EbNOdB_MAX  8.0     // already achieve 10^(-6) crossing-perr
#define EBNOdB_STEP 10

#define MAX_BITS    1e6

using namespace CECCO;
using namespace std;

#if EXTEND_FIELD
using F = Ext<Fp<FIELD_ID>, POLY_VEC>;
#else
using F = Fp<FIELD_ID>;
#endif

struct SimConfig {
    int     errorBitsGoal;
    int     maxTotalBits;
    int     startEbNO;
    int     stopEbNO;
    double  stepEbNO;
    bool    isInfoOnly;
};

/* bool isSimulation 
 *  'true' -> run simulation with SimConfig
 *  'false -> run calculated closed-form formular or Bhattacharya Bound
 */
struct CodeConfig {
    string type;
    int param;
    int order;
    string matType;
    string matrix;
    int simType;
    int decodingType;
    bool isSystematic;
    bool isSimulation;
};

template<typename T>
struct Perr {
    size_t n;
    size_t k;
    std::vector<T> bitErr;
    std::vector<T> wordErr;
    std::string infoMsg;
};

enum SimType {
    HARD = 0,
    SOFT = 1
};

enum DecType {
    VI_DECODING = 0,
    BD_DECODING,
    BCJR_DECODING,
    REC_DECODING,
    BP_DECODING
};

#endif