#ifndef CONSTRUCT_H
#define CONSTRUCT_H

#pragma once
#include <variant>
#include "commons.hpp"

#if EXTEND_FIELD
/* Force LinearCode<SUB> to be complete before the variant inspects it */
    static_assert(std::is_destructible_v<LinearCode<SUB>>);
#endif

/* Declare SupportedCodes as variant */
using SupportedCodes = variant<
    RepetitionCode<F>, SingleParityCheckCode<F>,
    HammingCode<F>, SimplexCode<F>,
#if (!EXTEND_FIELD && (FIELD_ID==2 || FIELD_ID==3))   
    GolayCode<F>,
#endif
#if (!EXTEND_FIELD && FIELD_ID==2)
    RMCode, ConvolutionalCode<F>,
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
    ExtendedCode<F, AugmentedCode<F, LinearCode<F>>>    // for "lengthen" code
>;

inline Vector<F> getVector(const std::string& s) {
    std::vector<int> values;
    std::string num;
    for (char c : s) {
        if (std::isdigit(c) || (c == '-' && num.empty())) {
            num += c;
        } else {
            // End of a number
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

/* Class T so it works with both <F> and <SUB> */
template <class T>
inline LinearCode<T> buildLinearCode(const CodeConfig& cCfg) {
    std::vector<std::vector<int>> rows;
    std::vector<int> row;
    std::string num;
    for (char c : cCfg.matrix) {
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

#if (!EXTEND_FIELD && FIELD_ID==2)
inline ConvolutionalCode<F> buildConvolutionalCode(const CodeConfig& cCfg) {
    std::vector<std::vector<unsigned>> rows;
    std::vector<unsigned> row;
    std::string num;

    for (char c : cCfg.octal) {
        if (std::isdigit(c)) {
            num += c;
        } else {
            // End of number
            if (!num.empty()) {
                row.push_back(std::stoul(num, nullptr, 8));  // OCTAL PARSE
                num.clear();
            }
            // End of row
            if (c == '}') {
                if (!row.empty()) {
                    rows.push_back(row);
                    row.clear();
                }
            }
        }
    }
    const size_t k_cc = rows.size();
    if (k_cc == 1) {
        return ConvolutionalCode<F> (rows[0], cCfg.param, termination_t::zero_terminated);
    }  
    return ConvolutionalCode<F> (rows, cCfg.param, termination_t::zero_terminated); 
}
#endif

template <class T>
inline SupportedCodes getTypeImpl(const CodeConfig& cCfg) {
    if (cCfg.type == "Rep") return RepetitionCode<T>(cCfg.param);
    if (cCfg.type == "SPC") return SingleParityCheckCode<T>(cCfg.param);
    if (cCfg.type == "Ham") return HammingCode<T>(cCfg.param);
    if (cCfg.type == "Sim") return SimplexCode<T>(cCfg.param);
    if (cCfg.type == "Lin") return buildLinearCode<T>(cCfg);   // must be templated, see below

    /* Codes that exist only over the main field F */
    if constexpr (std::is_same_v<T, F>) {
        if (cCfg.type == "Gol") {
#if (!EXTEND_FIELD && (FIELD_ID==2 || FIELD_ID==3))
            return GolayCode<F>();
#else
            throw invalid_argument("ERROR: Golay code is supported for binary or tenary fields.");
#endif
        }
        if (cCfg.type == "RM") {
#if (!EXTEND_FIELD && FIELD_ID==2)
            return RMCode(cCfg.order, cCfg.param);
#else
            throw invalid_argument("ERROR: Reed-Muller code is only supported for binary field.");
#endif
        }
        if (cCfg.type == "RS")  return RSCode<F>(cCfg.alpha, cCfg.beta, cCfg.param);
        if (cCfg.type == "GRS") return GRSCode<F>(getVector(cCfg.locator),
                                                  getVector(cCfg.multiplier), cCfg.param);
#if EXTEND_FIELD
        if (cCfg.type == "Alt") return AlternantCode<GRSCode<F>>(getVector(cCfg.locator),
                                                                 getVector(cCfg.multiplier), cCfg.param);
        if (cCfg.type == "BCH") return BCHCode<RSCode<F>>(cCfg.alpha, cCfg.beta, cCfg.param);
        if (cCfg.type == "Gop") return GoppaCode<F>(getVector(cCfg.locator), cCfg.param);
#else
        if (cCfg.type == "Alt" || cCfg.type == "BCH" || cCfg.type == "Gop")
            throw invalid_argument("ERROR: " + cCfg.type + " is Subfield-SubCode -> required Extend field.");
#endif
        if (cCfg.type == "CC") {
#if (!EXTEND_FIELD && FIELD_ID==2)
            return buildConvolutionalCode(cCfg);
#else
            throw invalid_argument("ERROR: Convolutional code is only supported for binary field.");
#endif
        }
    }
    throw invalid_argument("ERROR: Not support code type: " + cCfg.type +
                           (std::is_same_v<T, F> ? "" : " (over the subfield)"));
}

inline SupportedCodes getType(const CodeConfig& cCfg, ImplType impl = ImplType::FIELD_P) {
#if EXTEND_FIELD
    if (impl == ImplType::FIELD_Q) return getTypeImpl<SUB>(cCfg);
#else
    if (impl == ImplType::FIELD_Q)
        throw std::invalid_argument("ERROR: Subfield codes require EXTEND_FIELD");
#endif
    return getTypeImpl<F>(cCfg);
}

inline SupportedCodes getDual(const SupportedCodes& code) {
    return visit(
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

inline SupportedCodes getStandard(const SupportedCodes& code) {
    return visit(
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

inline SupportedCodes getMod(const SupportedCodes& code, const CodeConfig& cfg) {
    return visit(
        [&cfg](const auto& c) -> SupportedCodes {
            using C = std::decay_t<decltype(c)>;

            // 1) un-operations: need the exact type, no upcast
            switch (cfg.op) {
                case OpType::UNEXTEND:
                    if constexpr (requires { unextend(c); }) return unextend(c);
                    break;
                case OpType::UNAUGMENT:
                    if constexpr (requires { unaugment(c); }) return unaugment(c);
                    break;
                case OpType::UNLENGTHEN:
                    if constexpr (requires { unlengthen(c); }) return unlengthen(c);
                    break;
                default:
                    break;
            }

            // 2) everything else works on the LinearCode<F> view
            if constexpr (std::is_base_of_v<LinearCode<F>, C>) {
                const LinearCode<F>& base = c;
                switch (cfg.op) {
                    case OpType::EXTEND:
                        if (cfg.vec.empty()) return extend(base);
                        return extend(base, cfg.pos[0], getVector(cfg.vec));
                    case OpType::AUGMENT:
                        return augment(base, cfg.pos[0], getVector(cfg.vec));
                    case OpType::LENGTHEN:
                        return lengthen(base, cfg.pos[0], getVector(cfg.vec));
                    case OpType::PUNCTURE:
                        return puncture(base, cfg.pos[0]);
                    case OpType::EXPURGATE:
                        return expurgate(base, cfg.pos[0]);
                    case OpType::SHORTEN:
                        if (cfg.pos.size() != 2) 
                            throw std::invalid_argument("Require 2 positions to shorterning code");
                        return shorten(base, cfg.pos[0], cfg.pos[1]);   // j = row, i = column
                    default:
                        break;
                }
            }
            throw std::invalid_argument("This operation is not supported for this code type");
        },
        code);
}

inline SupportedCodes getCode(const CodeConfig& cc, ImplType impl = ImplType::FIELD_P) {
    SupportedCodes code = getType(cc, impl);
    if (cc.isDual) code = getDual(code);
    if (cc.isSys)  code = getStandard(code);
    if (cc.op != OpType::IDLE) code = getMod(code, cc);
    return code;
}

#endif /* CONSTRUCT_H */