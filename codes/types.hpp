#pragma once
#include <cstdint>
#include <string>
#include <vector>
#include "commons.hpp"

/* ------------------------------------------------------------------------------------------------
 * 1. Enumerations
 * NOTE: the numeric values are exchanged with the frontend (app-bind.cpp). Keep the order in
 * sync with the frontend, do not reorder or insert entries in the middle.
 * ---------------------------------------------------------------------------------------------- */

/* Modification applied to a code (see getMod in construct.hpp) */
enum ModType {
    IDLE = 0,
    EXTEND,
    UNEXTEND,
    AUGMENT,
    UNAUGMENT,
    LENGTHEN,
    UNLENGTHEN,    
    PUNCTURE,
    EXPURGATE,
    SHORTEN
};

/* Field over which the code is built */
enum ImplType {
    FIELD_P = 0,        // F_p (F_q^m)
    FIELD_Q = 1         // F_q
};

/* Type of decoder input */
enum SimType {
    HARD = 0,
    SOFT = 1
};

/* Available decoders */
enum DecType {
    ML_DEC = 0,
    BD_DEC,
    ss_MAP_DEC,
    REC_DEC,
    BP_DEC,
    LC_OS_DEC,
    GSA_LDEC,
    VI_LDEC,
    KVA_LDEC,
    PAT_DEC
};

/* ------------------------------------------------------------------------------------------------
 * 2. Configuration of the simulation
 * ---------------------------------------------------------------------------------------------- */

struct SimConfig {
    uint32_t    errorWordsGoal = 0;
    uint32_t    maxTotalWords = 0;
    uint32_t    seed = 0;
    bool        isInfoOnly = false;
    double      startEbNO = 0.0;
    double      stopEbNO = 0.0;
    double      stepEbNO = 0.0;
    double      stopPx = 0.0;
    double      stepPx = 0.0;
};

/* ------------------------------------------------------------------------------------------------
 * 3. Configuration of the code
 * ---------------------------------------------------------------------------------------------- */

struct CodeConfig {
    /* Common configurations */
    std::string type;
    bool isDual = false;
    bool isSys = false;
    unsigned mod = 0;        /* value of ModType */

    /* Shared parameter for some codes
     * |-Rep : code length n
     * |-SPC : code size n
     * |-Ham : code parameter s
     * |-Simp: code parameter s
     * |-RM  : exponent m for code length (2^m)
     * |-RS  : code dimension k
     * |-GRS : code dimension k
     * |-CC  : code size L
     * |-Alt : code delta
     * |-BCH : code delta
     * |-Gop : code delta */
    int param = 0;

    /* Matrix information for Linear codes */
    std::string matType;
    std::string matrix;

    /* rth-order of Reed-Muller codes */
    int order = 0;

    /* Parameters to construct locator vector a and multiplier vector d of RS and BCH codes */
    int alpha = 0;
    int b = 0;

    /* Locator and multiplier vectors of GRS and Alternant codes */
    std::string locator;
    std::string multiplier;

    /* Octal lists of Convolutional codes */
    std::string octal;

    /* Vector expansion for Extend codes */
    std::vector<size_t> pos;
    std::string vec;
};

/* ------------------------------------------------------------------------------------------------
 * 4. Configuration of the decoder
 * ---------------------------------------------------------------------------------------------- */

struct LC_OS_Dec {
    int delta = 0;
    int ellMax = 0;
};

struct GSA_LDec {
    int mul = 0;
    int size = 0;
};

struct KVA_LDec {
    int strength = 0;
    int size = 0;
};

struct DecConfig {
    /* Common configurations */
    unsigned channel = 0;
    unsigned type = 0;      /* value of DecType */

    /* 'true'  -> run simulation with SimConfig
     * 'false' -> run calculated closed-form formula or Bhattacharyya bound */
    bool isSim = false;

    /* Sharing mutual 'param' is possible because 
     * those decodings are not available for Product-codes */
    int param = 0;

    /* Specific decoder configurations */
    LC_OS_Dec lc_osd;
    GSA_LDec GSA;
    KVA_LDec KVA;
};

/* Complete input of one SER computation */
struct SERConfigs {
    SimConfig sim;
    CodeConfig code;
    DecConfig dec;

    /* Used for compounded codes (Prod, Concat), handled specially by the frontend */
    std::vector<CodeConfig> comps;
};

/* ------------------------------------------------------------------------------------------------
 * 5. Simulation results
 * ---------------------------------------------------------------------------------------------- */

struct SimCounter {
    uint32_t  errorSyms = 0;
    uint32_t  totalSyms = 0;
    uint32_t  errorWords = 0;
    uint32_t  failureWords = 0;
    uint32_t  totalWords = 0;
};

template<typename T>
struct Perr {
    double px;
    std::vector<T> symErr;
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
    std::vector<T> Shannons;
};