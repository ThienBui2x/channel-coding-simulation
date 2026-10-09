#ifndef CONSTRUCT_H
#define CONSTRUCT_H

#pragma once
#include <variant>
#include "commons.hpp"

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
    RSCode<F>, GRSCode<F>,
    LinearCode<F>
>;

inline LinearCode<F> buildLinearCode (const CodeConfig& codeCfg) {
    std::vector<std::vector<int>> rows;
    std::vector<int> row;
    std::string num;
    for (char c : codeCfg.matrix) {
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
    const size_t k = rows.size();
    const size_t n = rows[0].size();

    Matrix<F> X(k, n);
    for (size_t i = 0; i < k; ++i) {
        for (size_t j = 0; j < n; ++j) {
            X.set_component(i, j, F(rows[i][j]));
        }
    }

    if (codeCfg.matType == "G") {
        LinearCode<F> C(n, k, X);
        return C; 
    } 
    LinearCode<F> H(n, n-k, X);
    return H;         
}

inline GRSCode<F> buildGRSCode (const CodeConfig& codeCfg) {
    std::vector<int> values;
    std::string num;

    /* Construct locator vector (a) */
    for (char c : codeCfg.locator) {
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
    Vector<F> a(values.size());
    for (size_t i = 0; i < values.size(); ++i) {
        a.set_component(i, F(values[i]));
    }

    /* Construct multiplier vector (d) */
    values.clear();
    num.clear();
    for (char c : codeCfg.multiplier) {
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
    Vector<F> d(values.size());
    for (size_t i = 0; i < values.size(); ++i) {
        d.set_component(i, F(values[i]));
    }    
    GRSCode<F> code(a,d,codeCfg.param);
    return code;    
}

#if (!EXTEND_FIELD && FIELD_ID==2)
inline ConvolutionalCode<F> buildConvolutionalCode(const CodeConfig& codeCfg) {
    std::vector<std::vector<unsigned>> rows;
    std::vector<unsigned> row;
    std::string num;

    for (char c : codeCfg.octal) {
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
        return ConvolutionalCode<F> (rows[0], codeCfg.param, termination_t::zero_terminated);
    }  
    return ConvolutionalCode<F> (rows, codeCfg.param, termination_t::zero_terminated); 
}
#endif

inline SupportedCodes getType(const CodeConfig& codeCfg) {
    if (codeCfg.type == "Rep") return RepetitionCode<F>(codeCfg.param);
    if (codeCfg.type == "SPC") return SingleParityCheckCode<F>(codeCfg.param);
    if (codeCfg.type == "Ham") return HammingCode<F>(codeCfg.param);
    if (codeCfg.type == "Sim") return SimplexCode<F>(codeCfg.param);
    if (codeCfg.type == "Gol") {
#if (!EXTEND_FIELD && (FIELD_ID==2 || FIELD_ID==3))
        return GolayCode<F>();  
#else 
        throw invalid_argument("ERROR: Golay code is supported for binary or tenary fields.");
#endif
    }
    if (codeCfg.type == "RM") {
#if (!EXTEND_FIELD && FIELD_ID==2) 
        return RMCode(codeCfg.order, codeCfg.param);
#else
        throw invalid_argument("ERROR: Reed-Muller code is only supported for binary field.");     
#endif   
    }
    if (codeCfg.type == "Lin") return buildLinearCode(codeCfg);
    if (codeCfg.type == "RS") return RSCode<F>(codeCfg.alpha, codeCfg.beta, codeCfg.param);
    if (codeCfg.type == "GRS") return buildGRSCode(codeCfg);
    if (codeCfg.type == "CC") {
#if (!EXTEND_FIELD && FIELD_ID==2)
        return buildConvolutionalCode(codeCfg);
#else
        throw invalid_argument("ERROR: Convolutional code is only supported for binary field.");     
#endif          
    }
    throw invalid_argument("ERROR: Not support code type: " + codeCfg.type);
}

inline SupportedCodes getDual(const SupportedCodes& code) {
    return visit(
        [](const auto& c) { return SupportedCodes(c.get_dual()); },
        code);
}

inline SupportedCodes getStandard(const SupportedCodes& code) {
    return visit(
        [](const auto& c) { return SupportedCodes(c.get_equivalent_code_in_standard_form()); },
        code);
}

// inline Matrix<F> getGenMatrix(const SupportedCodes& code) {
//     return visit(
//         [](const auto& c) { return Matrix<F>(c.get_G()); },
//         code);
// }

// inline Vector<F> getDec_ML(const SupportedCodes& code, const Vector<F>& r) {
//     return std::visit(
//         [&r](const auto& c) -> Vector<F> {
//             if constexpr (requires { c.dec_ML(r); })
//                 return Vector<F>(c.dec_ML(r));
//             else
//                 throw std::logic_error("This code has no ML decoder");
//         },
//         code);
// }

inline SupportedCodes getCode (const BERConfigs& cfg) {
    SupportedCodes code = getType(cfg.code);
    if (cfg.code.isDual) code = getDual(code);
    if (cfg.code.isSys)  code = getStandard(code);
    return code;
}

#endif /* CONSTRUCT_H */