/**
 * @file types.hpp
 * @author Thien Bui Vinh
 * Assisted-by: Mityl (Muse Spark 1.3)
 * Assisted-by: Claude (Sonnet 5.5)
 * @brief Shared configuration and result types for Web CECCO simulations.
 *
 * Defines the enumerations and plain structs exchanged between the
 * frontend (via app_bind.cpp), the simulation entry point in
 * sims.hpp, and code construction in construct.hpp.
 * Detailed field meaning lives here; app_bind.cpp only fixes
 * the JavaScript names.
 *
 * @note Enum numeric values are exchanged with the frontend.
 *       Do not reorder or insert entries in the middle; append only
 *       and keep the frontend in sync.
 * @note Adding a struct field also requires registering it in
 *       app_bind.cpp, otherwise it is invisible in JavaScript.
 */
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

/** @brief Modification applied to a code (CodeConfig::mod). */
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

/** @brief Field over which the code is built: prime field or extension field. */
enum ImplType {
    FIELD_P = 0,        // F_p (F_q^m)
    FIELD_Q = 1         // F_q
};

/** @brief Decoder input type: hard decisions or soft (LLR) values. */
enum SimType {
    HARD = 0,
    SOFT = 1
};

/** @brief Available decoders (DecConfig::type). */
enum DecType {
    ML_DEC = 0,
    BD_DEC,
    ss_MAP_DEC,
    REC_DEC,
    BP_DEC,
    LC_OS_DEC,
    GSA_LDEC,
    KVA_LDEC,
    PAT_DEC
};

/* ------------------------------------------------------------------------------------------------
 * 2. Configuration of the simulation
 * ---------------------------------------------------------------------------------------------- */

/** @brief Monte Carlo simulation settings. */
struct SimConfig {
    uint32_t    errorWordsGoal = 0;  /* stop after this many word errors */
    uint32_t    maxTotalWords = 0;   /* or after this many simulated words */
    uint32_t    seed = 0;            /* RNG seed */
    bool        isInfoOnly = false;  /* only return code info (n, k) */
    double      startEbN0 = 0.0;     /* Eb/N0 sweep [dB]: start */
    double      stopEbN0 = 0.0;      /* Eb/N0 sweep [dB]: stop */
    double      stepEbN0 = 0.0;      /* Eb/N0 sweep [dB]: step */
    double      stopPx = 0.0;        /* erasure sweep stop, 0 disables */
    double      stepPx = 0.0;        /* erasure-probability step */
};

/* ------------------------------------------------------------------------------------------------
 * 3. Configuration of the code
 * ---------------------------------------------------------------------------------------------- */

/** @brief Configuration of one code. */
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
     * |-Sim : code parameter s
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

/** @brief LC-OS decoder parameters. */
struct LC_OS_Dec {
    int delta = 0;   /* number of local constraints */
    int ellMax = 0;  /* candidate-list size */
};

/** @brief GSA list-decoder parameters. */
struct GSA_LDec {
    int mul = 0;   /* multiplicity */
    int size = 0;  /* list size */
};

/** @brief KVA list-decoder parameters. */
struct KVA_LDec {
    int strength = 0;  /* KVA strength */
    int size = 0;      /* list size */
};

/** @brief Decoder configuration. */
struct DecConfig {
    /* Common configurations */
    unsigned channel = 0;   /* value of SimType */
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

/** @brief Complete input of one SER computation: sim + code + dec. */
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

/** @brief Raw Monte Carlo counters at one Eb/N0 point. */
struct SimCounter {
    uint32_t  errorSyms = 0;     /* symbol errors */
    uint32_t  totalSyms = 0;     /* total symbols */
    uint32_t  errorWords = 0;    /* word errors */
    uint32_t  failureWords = 0;  /* decoder declared failure */
    uint32_t  totalWords = 0;    /* total words */
};

/** @brief Error rates at one erasure probability px. */
template<typename T>
struct Perr {
    double px;                  /* erasure probability */
    std::vector<T> symErr;      /* symbol error rate per Eb/N0 point */
    std::vector<T> wordErr;     /* word error rate per Eb/N0 point */
    std::vector<T> wordFail;    /* word failure rate per Eb/N0 point */
};

/** @brief Simulation result returned to the frontend. */
template<typename T>
struct SimRes {
    std::string infoMsg;           /* human-readable code info */
    size_t n;                      /* code length (codeLen in JS) */
    size_t k;                      /* code dimension (codeDim in JS) */
    int lenPerr;                   /* number of Perr entries */
    std::vector<Perr<T>> perr;     /* error rates per px */
    std::vector<T> EbN0_const;     /* Eb/N0 sweep points [dB] */
    std::vector<T> peVals;         /* uncoded AWGN bit-error prob. */
    std::vector<T> Shannons;       /* Shannon limit per point */
};