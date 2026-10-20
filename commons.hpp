#ifndef COMMON_H
#define COMMON_H

#pragma once
#include <vector>

#define CECCO_ERASURE_SUPPORT
#define CECCO_USE_LUTS_FOR_FP
#include "cecco.hpp"

using namespace CECCO;
using namespace std;

using SUB = Fp<FIELD_ID>;                 // prime subfield, always defined
#if EXTEND_FIELD
using F = Ext<SUB, POLY_VEC>;
#else
using F = SUB;                            // F and SUB are the same type
#endif

#endif