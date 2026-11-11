#ifndef TYPES_H
#define TYPES_H

#pragma once
#include "commons.hpp"

struct SimConfig {
    uint32_t    errorWordsGoal;
    uint32_t    maxTotalWords;
    uint32_t    seed;
    bool        isInfoOnly;
    double      startEbNO;
    double      stopEbNO;
    double      stepEbNO;
    double      stopPx; 
    double      stepPx;
};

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
enum OpType {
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
struct CodeConfig {
    /* Common configurations */
    string type;
    bool isDual;
    bool isSys;
    unsigned op;

    /* 
     * Shared parameter for some codes 
     * |-Rep : code length n
     * |-SPC : code size n
     * |-Ham : code parameter s
     * |-Sim : code parameter s
     * |-RM  : exponent m for code length (2^m)
     * |-RS  : code dimension k
     * |-GRS : code dimension k
     * |-CC  : code size L
     * |-Prod: decode iteration
     * |-Alt : code delta 
     * |-BCH : code delta
     * |-Gop : code delta
    */
    int param;      

    /* Matrix information for Linear codes */
    string matType;
    string matrix;   

    /* rth-order of Reed-Muller codes */
    int order;

    /*
     * Parameters to construct locator vector a &  
     * multiplier vector d of RS & BCH codes
     */
    int alpha;
    int beta;  
    
    /* Locator & multiplier vectors of GRS & Alternant codes */    
    string locator;
    string multiplier;

    /* Octal lists of Convolutional codes */
    string octal;  

    /* Vectors expansion for Extend codes */
    std::vector<size_t> pos;
    string vec;
};

struct DecConfig {
    /* Common configurations */
    int channel;
    int type;
    /*
     *  'true' -> run simulation with SimConfig
     *  'false -> run calculated closed-form formular or Bhattacharya Bound
    */
    bool isSim;

    /* Specific decoders configurations */
    LC_OS_Dec lc_osd;
    GSA_LDec GSA;
    KVA_LDec KVA;
};

struct BERConfigs {
    SimConfig sim;
    CodeConfig code;
    DecConfig dec;

    /* Used for compounded codes */
    std::vector<CodeConfig> comps;
};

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
};

enum ImplType {
    FIELD_P = 0,        // F_p (F_q^m)
    FIELD_Q = 1         // F_q
};

enum SimType {
    HARD = 0,
    SOFT = 1
};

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

#endif /* TYPES_H */