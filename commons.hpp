#ifndef COMMON_H
#define COMMON_H

#pragma once
#include <vector>

#define CECCO_ERASURE_SUPPORT
#define CECCO_USE_LUTS_FOR_FP
#include "cecco.hpp"

using namespace CECCO;
using namespace std;

#if EXTEND_FIELD
using F = Ext<Fp<FIELD_ID>, POLY_VEC>;
#else
using F = Fp<FIELD_ID>;
#endif

#endif