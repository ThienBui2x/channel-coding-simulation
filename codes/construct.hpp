/**
 * @file construct.hpp
 * @author Thien Bui Vinh
 * Assisted-by: Mityl (Muse Spark 1.3)
 * Assisted-by: Claude (Sonnet 5.5)
 * @brief Code construction factory for Web CECCO simulations.
 *
 * Turns a CodeConfig (types.hpp) into a CECCO code object held in
 * SupportedCodes: create by type string, then optionally apply
 * dual, standard form and modification (see getCode).
 *
 * @note EXTEND_FIELD and FIELD_ID must be defined at compile time;
 *       they decide which code types exist in SupportedCodes.
 * @note Unsupported combinations throw std::invalid_argument
 *       instead of failing to compile, so the frontend can show
 *       the error message to the user.
 */
#pragma once
#include <variant>
#include <cctype>
#include <stdexcept>
#include <string>
#include <variant>
#include <vector>
#include "commons.hpp"

/* Compile-time prerequisites, must be provided by the build configuration */
#if !defined(EXTEND_FIELD) || !defined(FIELD_ID)
#error "EXTEND_FIELD and FIELD_ID must be defined at compile time"
#endif

/* ------------------------------------------------------------------------------------------------
 * 1. Supported codes
 * ---------------------------------------------------------------------------------------------- */

#if EXTEND_FIELD
/* Force LinearCode<SUB> to be complete before the variant inspects it */
static_assert(std::is_destructible_v<LinearCode<SUB>>);
#endif

/** @brief All code types the factory below can return.
 * Availability depends on the compile-time configuration:
 *   - Golay:             binary or ternary field, no field extension
 *   - RM, Convolutional: binary field, no field extension
 *   - BCH, Alt, Goppa:   subfield-subcodes, require EXTEND_FIELD
 *   - SUB variants:      codes over the subfield, require EXTEND_FIELD */
using SupportedCodes = std::variant<
    RepetitionCode<F>, SingleParityCheckCode<F>,
    HammingCode<F>, SimplexCode<F>,
#if ((FIELD_ID==2 || FIELD_ID==3))
    GolayCode<SUB>,
#endif
#if (!EXTEND_FIELD && FIELD_ID==2)
    RMCode,
#endif
#if (FIELD_ID==2)
    ConvolutionalCode<SUB>,
#endif
#if EXTEND_FIELD
    BCHCode<RSCode<F>>, AlternantCode<GRSCode<F>>, GoppaCode<F>,
    LinearCode<SUB>,
    RepetitionCode<SUB>, SingleParityCheckCode<SUB>,
    HammingCode<SUB>, SimplexCode<SUB>,
#endif
    RSCode<F>, GRSCode<F>,
    LinearCode<F>,
    ExtendedCode<F, LinearCode<F>>,
    AugmentedCode<F, LinearCode<F>>,
    ExtendedCode<F, AugmentedCode<F, LinearCode<F>>>    /* needed for the "lengthen" operation */
>;

/* ------------------------------------------------------------------------------------------------
 * 2. Parsing helpers
 * ---------------------------------------------------------------------------------------------- */

/** @brief Extract all signed integers from a string as a vector over F.
 * Any non-digit character acts as a separator, e.g. "{0,1,2,3}" -> (0, 1, 2, 3). */
inline Vector<F> getVector(const std::string& s) {
    std::vector<int> values;
    std::string num;
    for (char c : s) {
        if (std::isdigit(c) || (c == '-' && num.empty())) {
            num += c;
        } else {
            /* End of a number */
            if (!num.empty()) {
                values.push_back(std::stoi(num));
                num.clear();
            }
        }
    }
    Vector<F> v(values.size());
    for (size_t i = 0; i < values.size(); ++i) {
        v.set_component(i, F(values[i]));
    }
    return v;
}

/* ------------------------------------------------------------------------------------------------
 * 3. Builders for codes given by a matrix
 * ---------------------------------------------------------------------------------------------- */

/** @brief Build a linear code from a matrix string, e.g. "{{1,0,1},{0,1,1}}".
 * Templated on T so it works over F and SUB. The matrix is a generator
 * matrix if matType == "G", otherwise a parity-check matrix. */
template <class T>
inline LinearCode<T> buildLinearCode(const CodeConfig& cCfg) {
    std::vector<std::vector<int>> rows;
    std::vector<int> row;
    std::string num;
    for (char c : cCfg.matrix) {
        if (c == '-')
            throw std::invalid_argument("ERROR: Negative entries are not allowed in the matrix");
        if (std::isdigit(c)) num += c;
        else {
            /* End of a number */
            if (!num.empty()) {
                row.push_back(std::stoi(num));
                num.clear();
            }
            /* End of row */
            if (c == '}') {
                if (!row.empty()) {
                    rows.push_back(row);
                    row.clear();
                }
            }
        }
    }
    if (rows.empty())
        throw std::invalid_argument("ERROR: Cannot parse the matrix of the linear code");

    const size_t k = rows.size();
    const size_t n = rows[0].size();

    Matrix<T> X(k, n);
    for (size_t i = 0; i < k; ++i) {
        if (rows[i].size() != n)
            throw std::invalid_argument("ERROR: All matrix rows must have the same length");
        for (size_t j = 0; j < n; ++j) {
            X.set_component(i, j, T(rows[i][j]));
        }
    }

    if (cCfg.matType == "G") {
        LinearCode<T> C(n, k, X);
        return C;
    }
    LinearCode<T> H(n, n - k, X);
    return H;
}

/** @brief Build a binary convolutional code from octal polynomials, e.g. "{{7,5}}".
 * Each row is one input stream: one row -> rate 1/n, several -> rate k/n.
 * cCfg.param is the number of trellis blocks L (zero-terminated). */
template <typename T>
inline ConvolutionalCode<T> buildConvolutionalCode(const CodeConfig& cCfg) {
    std::vector<std::vector<unsigned>> rows;
    std::vector<unsigned> row;
    std::string num;

    for (char c : cCfg.octal) {
        if (std::isdigit(c)) {
            num += c;
        } else {
            /* End of number */
            if (!num.empty()) {
                row.push_back(std::stoul(num, nullptr, 8));  /* octal parse */
                num.clear();
            }
            /* End of row */
            if (c == '}') {
                if (!row.empty()) {
                    rows.push_back(row);
                    row.clear();
                }
            }
        }
    }
    const size_t k_cc = rows.size();
    if (k_cc == 0)
        throw std::invalid_argument("ERROR: Cannot parse the generator polynomials of the "
                                    "convolutional code");
    if (k_cc == 1) {
        return ConvolutionalCode<T> (rows[0], cCfg.param, termination_t::zero_terminated);
    }
    return ConvolutionalCode<T> (rows, cCfg.param, termination_t::zero_terminated);
}

/* ------------------------------------------------------------------------------------------------
 * 4. Code factory (by type string)
 * ---------------------------------------------------------------------------------------------- */

/** @brief Create the code selected by cCfg.type over field T (F or SUB). */
template <class T>
inline SupportedCodes getTypeImpl(const CodeConfig& cCfg) {
    /* Codes available over F and SUB */
    if (cCfg.type == "Rep")  return RepetitionCode<T>(cCfg.param);
    if (cCfg.type == "SPC")  return SingleParityCheckCode<T>(cCfg.param);
    if (cCfg.type == "Ham")  return HammingCode<T>(cCfg.param);
    if (cCfg.type == "Sim") return SimplexCode<T>(cCfg.param);
    if (cCfg.type == "Lin")  return buildLinearCode<T>(cCfg);   /* needs the template, see 3. */

    /* Codes that exist only over the base field SUB */
    if (cCfg.type == "Gol") {
        if constexpr (std::same_as<T, Fp<2>> || std::is_same_v<T, Fp<3>>)
            return GolayCode<T>();
        else
            throw std::invalid_argument("ERROR: Golay code requires binary or ternary field.");
    }
    if (cCfg.type == "RM") {
    #if (!EXTEND_FIELD && FIELD_ID==2)
        return RMCode(cCfg.order, cCfg.param);
    #else
        throw std::invalid_argument("ERROR: Reed-Muller code requires binary field.");
    #endif
    }
    if (cCfg.type == "CC") {
        if constexpr (std::same_as<T, Fp<2>>)
            return buildConvolutionalCode<T>(cCfg);
        else
            throw std::invalid_argument("ERROR: Convolutional code requires binary field.");
    }    
    /* Codes that exist only over the main field F */
    if constexpr (std::is_same_v<T, F>) {
        if (cCfg.type == "RS")  return RSCode<F>(cCfg.alpha, cCfg.b, cCfg.param);
        if (cCfg.type == "GRS") return GRSCode<F>(getVector(cCfg.locator),
                                                  getVector(cCfg.multiplier), cCfg.param);
        /* Subfield-subcodes: only with an extension field */
    #if EXTEND_FIELD
        if (cCfg.type == "Alt") return AlternantCode<GRSCode<F>>(getVector(cCfg.locator),
                                                                 getVector(cCfg.multiplier),
                                                                 cCfg.param);
        if (cCfg.type == "BCH") return BCHCode<RSCode<F>>(cCfg.alpha, cCfg.b, cCfg.param);
        if (cCfg.type == "Gop") return GoppaCode<F>(getVector(cCfg.locator), cCfg.param);
    #else
        if (cCfg.type == "Alt" || cCfg.type == "BCH" || cCfg.type == "Gop")
            throw std::invalid_argument("ERROR: " + cCfg.type +
                                        " is a subfield-subcode and requires an extension field.");
    #endif
    }
    throw std::invalid_argument("ERROR: Unsupported code type: " + cCfg.type +
                                (std::is_same_v<T, F> ? "" : " (over the subfield)"));
}

/** @brief Select main field F or subfield SUB, then create the code. */
inline SupportedCodes getType(const CodeConfig& cCfg, ImplType impl = ImplType::FIELD_P) {
#if EXTEND_FIELD
    if (impl == ImplType::FIELD_Q) return getTypeImpl<SUB>(cCfg);
#else
    if (impl == ImplType::FIELD_Q)
        throw std::invalid_argument("ERROR: Subfield codes require EXTEND_FIELD");
#endif
    return getTypeImpl<F>(cCfg);
}

/* ------------------------------------------------------------------------------------------------
 * 5. Code transformations
 * ---------------------------------------------------------------------------------------------- */

/** @brief Return the dual code, if its type is in SupportedCodes. */
inline SupportedCodes getDual(const SupportedCodes& code) {
    return std::visit(
        [](const auto& c) -> SupportedCodes {
            using R = decltype(c.get_dual());
            if constexpr (std::is_constructible_v<SupportedCodes, R>) {
                return SupportedCodes(c.get_dual());
            } else {
                throw std::invalid_argument("Dual not supported for this code");
            }
        },
        code);
}

/** @brief Return the equivalent code in standard form, if supported. */
inline SupportedCodes getStandard(const SupportedCodes& code) {
    return std::visit(
        [](const auto& c) -> SupportedCodes {
            using R = decltype(c.get_equivalent_code_in_standard_form());
            if constexpr (std::is_constructible_v<SupportedCodes, R>) {
                return SupportedCodes(c.get_equivalent_code_in_standard_form());
            } else {
                throw std::invalid_argument("Standard form not supported for this code");
            }
        },
        code);
}

/** @brief Apply the modification cfg.mod to the code.
 * Extend, augment, lengthen, puncture, expurgate, shorten and inverses. */
inline SupportedCodes getMod(const SupportedCodes& code, const CodeConfig& cfg) {
    return std::visit(
        [&cfg](const auto& c) -> SupportedCodes {
            using C = std::decay_t<decltype(c)>;

            /* Input checks for the operations below */
            auto need_pos = [&cfg](size_t count) {
                if (cfg.pos.size() < count)
                    throw std::invalid_argument("ERROR: Missing position(s) for this operation");
            };
            auto need_vec = [&cfg]() {
                if (cfg.vec.empty())
                    throw std::invalid_argument("ERROR: Missing vector for this operation");
            };

            /* 1) Inverse operations: need the exact type, no upcast */
            switch (cfg.mod) {
                case ModType::UNEXTEND:
                    if constexpr (requires { unextend(c); }) return unextend(c);
                    break;
                case ModType::UNAUGMENT:
                    if constexpr (requires { unaugment(c); }) return unaugment(c);
                    break;
                case ModType::UNLENGTHEN:
                    if constexpr (requires { unlengthen(c); }) return unlengthen(c);
                    break;
                default:
                    break;
            }

            /* 2) All other operations work on the LinearCode<F> view */
            if constexpr (std::is_base_of_v<LinearCode<F>, C>) {
                const LinearCode<F>& base = c;
                switch (cfg.mod) {
                    case ModType::EXTEND:
                        if (cfg.vec.empty()) return extend(base);
                        need_pos(1);
                        return extend(base, cfg.pos[0], getVector(cfg.vec));
                    case ModType::AUGMENT:
                        need_pos(1);
                        need_vec();
                        return augment(base, cfg.pos[0], getVector(cfg.vec));
                    case ModType::LENGTHEN:
                        need_pos(1);
                        need_vec();
                        return lengthen(base, cfg.pos[0], getVector(cfg.vec));
                    case ModType::PUNCTURE:
                        need_pos(1);
                        return puncture(base, cfg.pos[0]);
                    case ModType::EXPURGATE:
                        need_pos(1);
                        return expurgate(base, cfg.pos[0]);
                    case ModType::SHORTEN:
                        need_pos(2);
                        return shorten(base, cfg.pos[0], cfg.pos[1]);
                    default:
                        break;
                }
            }
            throw std::invalid_argument("This operation is not supported for this code type");
        },
        code);
}

/* ------------------------------------------------------------------------------------------------
 * 6. Entry point
 * ---------------------------------------------------------------------------------------------- */

/** @brief Build the final code from a CodeConfig.
 * Order: create, then dual, standard form, modification if requested. */
inline SupportedCodes getCode(const CodeConfig& cc, ImplType impl = ImplType::FIELD_P) {
    SupportedCodes code = getType(cc, impl);
    if (cc.isDual) code = getDual(code);
    if (cc.isSys)  code = getStandard(code);
    if (cc.mod != ModType::IDLE) code = getMod(code, cc);
    return code;
}