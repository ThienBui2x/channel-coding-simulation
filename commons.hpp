#pragma once
#include <vector>

#if !defined(FIELD_ID) || !defined(EXTEND_FIELD)
#error "FIELD_ID and EXTEND_FIELD must be defined at compile time"
#endif
#if EXTEND_FIELD && !defined(POLY_VEC)
#error "POLY_VEC must be defined when EXTEND_FIELD is enabled"
#endif

#define CECCO_ERASURE_SUPPORT
#define CECCO_USE_LUTS_FOR_FP
#include "cecco.hpp"

using namespace CECCO;
using namespace std;

using SUB = Fp<FIELD_ID>;   /* prime subfield, always defined */
#if EXTEND_FIELD
using F = Ext<SUB, POLY_VEC>;
#else
using F = SUB;              /* F and SUB are the same type */
#endif