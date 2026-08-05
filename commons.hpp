#ifndef COMMON_H
#define COMMON_H

#pragma once
#include <vector>
#include "cecco.hpp"

using namespace CECCO;
using namespace std;

#if EXTEND_FIELD
using F = Ext<Fp<FIELD_ID>, POLY_VEC>;
#else
using F = Fp<FIELD_ID>;
#endif

#if EXTEND_FIELD
#if K_CC==1
const Vector<Polynomial<F>> octalList = OCTAL_LIST;
#else
const Matrix<Polynomial<F>> octalList = OCTAL_LIST;
#endif /* K_CC */
#else
#if K_CC==1
constexpr std::initializer_list<unsigned> octalList = OCTAL_LIST;
#else
constexpr std::initializer_list<std::initializer_list<unsigned>> octalList = OCTAL_LIST;
#endif /* K_CC */
#endif /* EXTEND_FIELD */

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
struct LC_OS_Dec {
    int delta;
    int ellMax;
};
struct SA_LDec {
    int size;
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
    int simType;
    int decodingType;
    bool isSystematic;
    bool isSimulation;
    LC_OS_Dec lc_osd;
    SA_LDec SA;
    GSA_LDec GSA;
    KVA_LDec KVA;
};

template<typename T>
struct Perr {
    size_t n;
    size_t k;
    std::vector<T> bitErr;
    std::vector<T> wordErr;
    std::vector<T> wordFail;
    std::string infoMsg;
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
    SA_LDECODING,
    GSA_LDECODING,
    VI_LDECODING,
    KVA_LDECODING
};

#endif