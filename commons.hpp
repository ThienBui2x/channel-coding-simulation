/** --------------------------------------------------------------------------------- *
 *  @file commons.hpp                                                                 *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Common compile-time field setup for the Web CECCO backend.                 *
 *  @note FIELD_ID and EXTEND_FIELD must come from the build (Makefile                *
 *        DEFINES); POLY_VEC is required only for an extension field.                 *
 *  @note The CECCO feature macros below must stay before cecco.hpp.                  *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Required Compile-Time Settings                                               *
 *    2. CECCO Inclusion And Namespaces                                               *
 *    3. Field Type Aliases                                                           *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Required Compile-Time Settings                                                 *
 * ---------------------------------------------------------------------------------- */
#pragma once
#include <vector>

#if !defined(FIELD_ID) || !defined(EXTEND_FIELD)
#error "FIELD_ID and EXTEND_FIELD must be defined at compile time"
#endif
#if EXTEND_FIELD && !defined(POLY_VEC)
#error "POLY_VEC must be defined when EXTEND_FIELD is enabled"
#endif

/* ---------------------------------------------------------------------------------- *
 *  2. CECCO Inclusion And Namespaces                                                 *
 * ---------------------------------------------------------------------------------- */
/** @brief Enable erasure support and Fp look-up tables in CECCO.
 * Both macros are read by cecco.hpp, so they precede the include. */
#define CECCO_ERASURE_SUPPORT
#define CECCO_USE_LUTS_FOR_FP
#include "cecco.hpp"

using namespace CECCO;
using namespace std;

/* ---------------------------------------------------------------------------------- *
 *  3. Field Type Aliases                                                             *
 * ---------------------------------------------------------------------------------- */
/** @brief Prime subfield Fp<FIELD_ID>, used with and without extension. */
using SUB = Fp<FIELD_ID>;   /* prime subfield, always defined */

/** @brief Working field F: Ext<SUB, POLY_VEC> if EXTEND_FIELD, else SUB.
 * @note Backend code is written over F, so both cases share one path. */
#if EXTEND_FIELD
using F = Ext<SUB, POLY_VEC>;
#else
using F = SUB;              /* F and SUB are the same type */
#endif
