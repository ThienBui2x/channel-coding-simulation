#ifndef SIMULATION_H
#define SIMULATION_H

#pragma once
#include "commons.hpp"
#include "types.hpp"
#include "construct.hpp"
#include <string>

// Deduces T from the LinearCode<T> base, even through several levels of inheritance
template <class T>
T codeword_field_helper(const LinearCode<T>&);

template <class C>
using codeword_field_t = decltype(codeword_field_helper(std::declval<const C&>()));

inline int getNumOfPxPoints (const BERConfigs& cfg, const SimRes<double>& res) {
    double EbNOdB_sup_min = (double)cfg.sim.startEbNO - 10*log10(res.n) + 10*log10(res.k);
    AWGN awgn0 (EbNOdB_sup_min, 0.0, 2.0);
    double pxMin = min(1.0 - awgn0.get_pe(), (double)cfg.sim.stopPx); 

    cout << "INFOs: pxMin from peMax " << 1.0 - awgn0.get_pe();
    cout << " VS pxStop from user "<< cfg.sim.stopPx << endl;  

    return static_cast<int>(floor(pxMin/cfg.sim.stepPx + 1));   
}

template<class CodeType, class T = codeword_field_t<CodeType>>
inline void calcDataPoints (const CodeType& code, const BERConfigs& cfg, 
                            Perr<double>& perr, double pe) {
    SDMEC<T> channel(pe, 0.0); 
    switch (cfg.dec.type) {
        /* Calculate Bhattacharyya Bound (stored in word-error)*/
        case ML_DEC: {
            auto gamma = channel.get_Bhattacharyya_param();
            perr.wordErr.push_back(code.Bhattacharyya_bound(gamma)); 
            break;
        }
        /* Calculate word-error by closed form formular */
        case BD_DEC: {  
            perr.wordErr.push_back(code.P_word(pe)); 
            break;
        }
        default:
            break;
    }
    perr.bitErr.push_back(0);
    perr.wordFail.push_back(0);
}

template <class T>
inline Vector<T> channelHard (Vector<T>& c, Perr<double>& perr, double pe) {
    SDMEC<T> channel(pe, perr.px); 
    return channel(c);  
}

template <class T>
inline auto channelSoft (Vector<T>& c, double EbNOdB_sup) {
#if FIELD_ID==2  
    BI_AWGN bi_awgn(EbNOdB_sup);
    LLRCalculator<T> LLRs(bi_awgn);
    if constexpr (std::is_same_v<T, Fp<2>>) {
        return LLRs(bi_awgn(c));
    } else {
        Matrix<Fp<2>> M = c.template as_matrix<Fp<2>>();   // expand F_2^m symbols to bits
        return LLRs(bi_awgn(M));
    } 
#else
    return Matrix<double>{};   // dummy, unreachable: blocked by frontend
#endif /* FIELD_ID == 2 */   
}

template<class CodeType, class T = codeword_field_t<CodeType>>
inline Vector<T> decodeHard (const CodeType& code, const BERConfigs& cfg, const Vector<T>& r) {
    Vector<T> c_hat;
    ListProcessor lp;
    switch (cfg.dec.type) {
        case ML_DEC: c_hat = code.dec_ML(r); break;
        case BD_DEC: c_hat = code.dec_BD(r); break;
        case REC_DEC: c_hat = code.dec_recursive(r); break;                       
        case GSA_LDEC: c_hat = lp(code.dec_GSA_list(r, cfg.dec.GSA.mul, cfg.dec.GSA.size)); break;
        case VI_LDEC: c_hat = lp(code.dec_Viterbi_list(r, cfg.code.param)); break;                          
        default: throw std::invalid_argument("ERROR: Unsupported hard-decision decoder");
    }
    return code.encinv(c_hat); 
}

template<class CodeType, class T = codeword_field_t<CodeType>>
inline Vector<T> decodeSoft (const CodeType& code, const BERConfigs& cfg, const auto& L) {                        
    Vector<T> c_hat; 
    ListProcessor lp;
    switch (cfg.dec.type) {
        case ML_DEC: c_hat = code.dec_ML_soft(L); break;
        case ss_MAP_DEC: c_hat = code.dec_ssMAP(L); break;
        case BP_DEC: c_hat = code.dec_BP(L); break;
        case LC_OS_DEC: c_hat = code.dec_LC_OSD(L, cfg.dec.lc_osd.delta, cfg.dec.lc_osd.ellMax); break;
        case KVA_LDEC: c_hat = lp(code.dec_KVA_list(L, cfg.dec.KVA.strength, cfg.dec.KVA.size)); break; 
        default: throw std::invalid_argument("ERROR: Unsupported soft-decision decoder");
    } 
    if (cfg.dec.type == ss_MAP_DEC)  return c_hat.get_subvector(0, code.get_k());
    return code.encinv(c_hat);
}

template<class CodeType, class T = codeword_field_t<CodeType>>
inline void simDataPoints (const CodeType& code, const BERConfigs& cfg,
                           Perr<double>& perr, double pe,
                           double EbNOdB_sup, double EbNOdB_const) {
    SimCounter simCnt;
    auto k = code.get_k();                         
    while ((simCnt.errorWords + simCnt.failureWords) < cfg.sim.errorWordsGoal) {
        try {
            if (simCnt.totalWords >= cfg.sim.maxTotalWords) {
                cout << "WARNINGs: Max bits simulation is reached ";
                cout << cfg.sim.maxTotalWords;
                cout << " with EBNO constiuent = " << EbNOdB_const << " dB" << endl;
                break;
            }
            simCnt.totalBits += k;  
            simCnt.totalWords++;
            
            /* ------------- Encoding ------------- */
            auto u = Vector<T>(k).randomize();
            auto c = code.enc(u);

            /* ------------- Decoding ------------- */
            Vector<T> u_hat;
            if (cfg.dec.channel == HARD) {
                auto r = channelHard(c, perr, pe);
                u_hat = decodeHard(code, cfg, r);                 
            } else { /* cfg.dec.channel == SOFT */    
                auto L = channelSoft(c, EbNOdB_sup);
                u_hat = decodeSoft(code, cfg, L);               
            }

            /* Evaluation bit-error */
            auto u_diff = u - u_hat; 
            simCnt.errorBits += u_diff.wH(); 
            
            /* Evaluation word-error */
            if (u != u_hat) simCnt.errorWords++;       
        } catch (decoding_failure) {
            /* Evaluation word-failure */
            simCnt.failureWords++;
        } 
    }
    /* Evaluation data points */
    perr.bitErr.push_back((double)simCnt.errorBits / simCnt.totalBits);
    perr.wordErr.push_back((double)simCnt.errorWords/ simCnt.totalWords);   
    perr.wordFail.push_back((double)simCnt.failureWords/ simCnt.totalWords);   
}

template<class CodeType>
inline SimRes<double> getSimData (CodeType& code, BERConfigs cfg) {
    SimRes<double> res;
    
    /* ---------------------------- Get Code Info Only ---------------------------- */
    if (cfg.sim.isInfoOnly) {
        std::ostringstream buffer;
        buffer << showall << code << "\n";
        res.infoMsg = buffer.str();
        return res;
    }

    /* --------------------------- Get Code Simulation ---------------------------- */
    /* Set deterministic seed for all threads */
    RNG::seed(cfg.sim.seed);

    res.n = code.get_n();
    res.k = code.get_k();
    res.lenPerr = getNumOfPxPoints(cfg, res);
    res.perr.reserve(res.lenPerr); 

    int points = (cfg.sim.stopEbNO - cfg.sim.startEbNO) / cfg.sim.stepEbNO; 
    for (int j = 0; j < res.lenPerr; j++) {
        /* Initialize simulation data for each px value */
        Perr<double> perr;
        perr.px = j*cfg.sim.stepPx;

        for (int i = 0; i <= points; i++)  {
            /* Eb per msg bit (Eb constituent) - in dB */
            double EbNOdB_const = (double)(cfg.sim.startEbNO + i*cfg.sim.stepEbNO); 
            /* Compensate loss by rate (n/k) */
            double EbNOdB_sup = EbNOdB_const - 10*log10(res.n) + 10*log10(res.k);
            AWGN awgn (EbNOdB_sup, 0.0, 2.0);                        
            auto pe = awgn.get_pe();  

            /* Store EbNO_const (dB) & p_e - x-axis (upper & below) of BER graphs */
            if (j == 0) {
                res.EbNO_const.push_back(EbNOdB_const);
                res.peVals.push_back(pe);
            }

            /* Calculation Data Points */
            if (cfg.dec.isSim == false) 
                calcDataPoints(code, cfg, perr, pe);
            
            /* Simulation Data Points */
            if (cfg.dec.isSim == true) 
                simDataPoints(code, cfg, perr, pe, EbNOdB_sup, EbNOdB_const);       
        }
        res.perr.push_back(perr);
    }
    return res;  
}

template<class CodeTypeA, class CodeTypeB>
inline SimRes<double> getSimDataForProductCode (const CodeTypeA& codeA, 
                                                const CodeTypeB& codeB, 
                                                const BERConfigs& cfg) {
    auto G_a = codeA.get_G();
    auto G_b = codeB.get_G();
    auto n_a = G_a.get_n();
    auto n_b = G_b.get_n();
    auto k_a = G_a.get_m();   
    auto k_b = G_b.get_m();
    
    SimRes<double> res;

    /* Set deterministic seed for all threads */
    RNG::seed(cfg.sim.seed);
    res.n = n_a * n_b;
    res.k = k_a * k_b;
    res.lenPerr = getNumOfPxPoints(cfg, res);
    res.perr.reserve(res.lenPerr); 

    int points = (cfg.sim.stopEbNO - cfg.sim.startEbNO) / cfg.sim.stepEbNO; 
    for (int j = 0; j < res.lenPerr; j++) {
        /* Initialize simulation data for each px value */
        Perr<double> perr;
        perr.px = j*cfg.sim.stepPx;

        for (int i = 0; i <= points; i++)  {
            /* Eb per msg bit (Eb constituent) - in dB */
            double EbNOdB_const = (double)(cfg.sim.startEbNO + i*cfg.sim.stepEbNO); 
            /* Compensate loss by rate (n/k) */
            double EbNOdB_sup = EbNOdB_const - 10*log10(res.n) + 10*log10(res.k);
            AWGN awgn (EbNOdB_sup, 0.0, 2.0);
            auto pe = awgn.get_pe(); 

            /* Store EbNO_const (dB) & p_e - x-axis (upper & below) of BER graphs */
            if (j == 0) {
                res.EbNO_const.push_back(EbNOdB_const);
                res.peVals.push_back(pe);
            }

            SimCounter simCnt;
            while ((simCnt.errorWords + simCnt.failureWords) < cfg.sim.errorWordsGoal) {
                try {
                    if (simCnt.totalWords >= cfg.sim.maxTotalWords) {
                        cout << "WARNINGs: Max bits simulation is reached ";
                        cout << cfg.sim.maxTotalWords;
                        cout << " with EBNO constiuent = " << EbNOdB_const << " dB" << endl;
                        break;
                    }
                    simCnt.totalBits += res.k;  
                    simCnt.totalWords++;   

                    /* ------------- Encoding ------------- */
                    auto U = Matrix<F>(k_b, k_a).randomize();
                    auto C = transpose(transpose(U*G_a)*G_b);

                    /* ------------- Decoding ------------- */
                    SDMEC<F> channel(pe, perr.px);
                    auto R = channel(C);  
                    for (size_t it = 0; it < cfg.code.param; ++it) {  
                        /* Row pass, then column pass */  
                        for (size_t i = 0; i < n_a; ++i) {
                            auto r = R.get_row(i);
                            auto temp = codeA.dec_ML(r);
                            // Set the decoded row[i] back to R
                            R.set_submatrix(i, 0, Matrix<F>(temp));
                        }
                        R.transpose();                                         
                        for (size_t i = 0; i < n_b; ++i) {
                            auto r = R.get_row(i);
                            auto temp = codeB.dec_ML(r);
                            // Set the decoded row[i] back to R
                            R.set_submatrix(i, 0, Matrix<F>(temp));
                        }
                        R.transpose();        
                    }  
                    /* 
                        * Since encoding in standard form, 
                        * Info-bits are in the first k_b x k_a indices 
                        */
                    auto U_hat = R.get_submatrix(0, 0, k_b, k_a); 

                    /* Evaluation bit-error */
                    auto U_diff = U - U_hat; 
                    simCnt.errorBits += U_diff.wH(); 

                    /* Evaluation word-error */
                    if (U != U_hat) simCnt.errorWords++;
                } catch (decoding_failure) {
                    /* Evaluation word-failure */
                    simCnt.failureWords++;
                    continue;
                }  
            }
            /* Evaluation data points */                
            perr.bitErr.push_back((double)simCnt.errorBits / simCnt.totalBits);
            perr.wordErr.push_back((double)simCnt.errorWords/ simCnt.totalWords);   
            perr.wordFail.push_back((double)simCnt.failureWords/ simCnt.totalWords);                
        }
        res.perr.push_back(perr);
    }
    return res;                     
}

#if EXTEND_FIELD
template <class OuterCode, class InnerCode>
inline SimRes<double> getSimDataForConcatCode(const OuterCode& outer,
                                              const InnerCode& inner,
                                              const BERConfigs& cfg) {
    auto G_o = outer.get_G();     // k_o x n_o over F
    auto G_i = inner.get_G();     // m   x n_i over SUB
    size_t n_o = G_o.get_n(), k_o = G_o.get_m();
    size_t n_i = G_i.get_n(), k_i = G_i.get_m();

    /* m = [F : SUB]; inner dimension must match it */
    const size_t m = F().template as_vector<SUB>().get_n();
    if (k_i != m)
        throw std::invalid_argument("ERROR: Concatenated code requires inner dimension k = [F:SUB] = " +
                                    std::to_string(m) + ", but inner code has k = " + std::to_string(k_i));

    SimRes<double> res;

    if (cfg.sim.isInfoOnly) {
        SimRes<double> info;
        std::ostringstream buffer;
        buffer << "Outer code:\n" << showall << outer << "\nInner code:\n" << inner << "\n";
        info.infoMsg = buffer.str();
        return info;
    }
    if (!cfg.dec.isSim)
        throw std::invalid_argument("ERROR: Concatenated code supports only real simulation");    

    /* Set deterministic seed for all threads */
    RNG::seed(cfg.sim.seed);
    res.n = n_o * n_i;            // in SUB symbols
    res.k = k_o * m;              // in SUB symbols
    res.lenPerr = getNumOfPxPoints(cfg, res);
    res.perr.reserve(res.lenPerr);

    int points = (cfg.sim.stopEbNO - cfg.sim.startEbNO) / cfg.sim.stepEbNO;
    for (int j = 0; j < res.lenPerr; j++) {
        Perr<double> perr;
        perr.px = j * cfg.sim.stepPx;

        for (int i = 0; i <= points; i++) {
            double EbNOdB_const = (double)(cfg.sim.startEbNO + i * cfg.sim.stepEbNO);
            /* Compensate loss by rate (n/k) */
            double EbNOdB_sup = EbNOdB_const - 10 * log10(res.n) + 10 * log10(res.k);
            AWGN awgn(EbNOdB_sup, 0.0, 2.0);
            auto pe = awgn.get_pe();

            if (j == 0) {
                res.EbNO_const.push_back(EbNOdB_const);
                res.peVals.push_back(pe);
            }

            SimCounter simCnt;
            while ((simCnt.errorWords + simCnt.failureWords) < cfg.sim.errorWordsGoal) {
                try {
                    if (simCnt.totalBits >= cfg.sim.maxTotalWords) {
                        cout << "WARNINGs: Max bits simulation is reached ";
                        cout << cfg.sim.maxTotalWords;
                        cout << " with EBNO constiuent = " << EbNOdB_const << " dB" << endl;
                        break;
                    }
                    simCnt.totalBits += res.k;
                    simCnt.totalWords++;

                    /* ------------- Encoding ------------- */
                    auto u   = Matrix<F>(1, k_o).randomize();
                    auto c_o = (u * G_o).get_row(0);                    // Vector<F>, length n_o
                    auto Mo  = c_o.template as_matrix<SUB>();           // m x n_o, column j = symbol j
                    Mo.transpose();                                     // n_o x m, row j = inner message j
                    auto C   = Mo * G_i;                                // n_o x n_i over SUB

                    /* ------------- Channel (on SUB symbols) ------------- */
                    SDMEC<SUB> channel(pe, perr.px);
                    auto R = channel(C);

                    /* ------------- Decoding ------------- */
                    // Inner: decode each block, keep message part (standard form: first m symbols)
                    Matrix<SUB> D(m, n_o);                              // column j = decoded inner message j
                    for (size_t b = 0; b < n_o; ++b) {
                        auto cw   = Matrix<SUB>(inner.dec_ML(R.get_row(b)));  // 1 x n_i
                        auto info = cw.get_submatrix(0, 0, 1, m);             // 1 x m
                        info.transpose();                                     // m x 1
                        D.set_submatrix(0, b, info);
                    }
                    auto r_o = D.template as_vector<F>();               // Vector<F>, length n_o

                    // Outer: may throw decoding_failure
                    auto c_hat = outer.dec_ML(r_o);
                    auto u_hat = Matrix<F>(c_hat).get_submatrix(0, 0, 1, k_o);  // standard form

                    /* Evaluation bit-error (in SUB symbols) */
                    auto U_diff = u - u_hat;
                    simCnt.errorBits += U_diff.get_row(0).template as_matrix<SUB>().wH();

                    /* Evaluation word-error */
                    if (u != u_hat) simCnt.errorWords++;
                } catch (decoding_failure) {
                    simCnt.failureWords++;
                    continue;
                }
            }
            perr.bitErr.push_back((double)simCnt.errorBits / simCnt.totalBits);
            perr.wordErr.push_back((double)simCnt.errorWords / simCnt.totalWords);
            perr.wordFail.push_back((double)simCnt.failureWords / simCnt.totalWords);
        }
        res.perr.push_back(perr);
    }
    return res;
}
#endif

/* Compile for all cases (variants) of SupportedCodes; 
    * Return the alternative/ active case
*/
inline SimRes<double> getBERData (BERConfigs cfg) {
    if (cfg.code.type == "Prod") {
        /* Assertion ensuring availability of 2 linear codes */
        if (cfg.comps.size() != 2) 
            throw invalid_argument("ERROR: Cannot construct Product code \
            -> require 2 linear codes, but got " + to_string(cfg.comps.size())); 
        /* Ensure isSystematic is checked in components */
        SupportedCodes codeA = getCode(cfg.comps[0]);
        SupportedCodes codeB = getCode(cfg.comps[1]);
        return visit(
            [&](const auto& cA, const auto& cB) -> SimRes<double> {   // your actual return type
                using A = std::decay_t<decltype(cA)>;
                using B = std::decay_t<decltype(cB)>;
                if constexpr (std::is_same_v<codeword_field_t<A>, F> &&
                            std::is_same_v<codeword_field_t<B>, F>) {
                    return getSimDataForProductCode(cA, cB, cfg);
                } else {
                    throw std::invalid_argument(
                        "ERROR: Product code requires both codes over the main field");
                }
            },
            codeA, codeB);    
    }
#if EXTEND_FIELD
    if (cfg.code.type == "Concat") {
        if (cfg.comps.size() != 2)
            throw invalid_argument("ERROR: Cannot construct Concatenated code "
                                   "-> require 2 linear codes (outer, inner), but got " +
                                   to_string(cfg.comps.size()));
        // comps[0] = outer (over F), comps[1] = inner (over SUB)
        SupportedCodes outerCode = getCode(cfg.comps[0]);
        SupportedCodes innerCode = getCode(cfg.comps[1], ImplType::SUB);
        return visit(
            [&](const auto& cO, const auto& cI) -> SimRes<double> {
                using O = std::decay_t<decltype(cO)>;
                using I = std::decay_t<decltype(cI)>;
                if constexpr (std::is_same_v<codeword_field_t<O>, F> &&
                              std::is_same_v<codeword_field_t<I>, SUB>) {
                    return getSimDataForConcatCode(cO, cI, cfg);
                } else {
                    throw std::invalid_argument(
                        "ERROR: Concatenated code requires outer over the main field "
                        "and inner over its subfield");
                }
            },
            outerCode, innerCode);
    }
#endif    

    SupportedCodes code = getCode(cfg.code);
    return visit(
        [&](auto& c) { return getSimData(c, cfg); },
        code);
}

#endif /* SIMULATION_H */