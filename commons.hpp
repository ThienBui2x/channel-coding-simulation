#ifndef COMMON_H
#define COMMON_H

#pragma once
#include <vector>
#include "cecco.hpp"

#define EbNOdB_MIN -2.0
#define EbNOdB_MAX 10.0     // already achieve 10^(-6) crossing-perr

#ifndef FIELD_ID
#define FIELD_ID 3
#endif

using namespace CECCO;
using namespace std;

using F = Fp<FIELD_ID>;

template<typename T>
struct Perr {
    int n;
    int k;
    std::vector<T> bitErr;
    std::vector<T> wordErr;
};

#endif