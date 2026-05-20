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


template<typename T>
struct Perr {
    size_t n;
    size_t k;
    std::vector<T> bitErr;
    std::vector<T> wordErr;
};

enum DecType {
    ML_DECODING = 0,
    BD_DECODING
};

#endif