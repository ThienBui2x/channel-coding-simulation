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

inline int getNumOfPxPoints (const SERConfigs& cfg, const SimRes<double>& res) {
    double EbNOdB_sup_min = (double)cfg.sim.startEbNO - 10*log10(res.n) + 10*log10(res.k);
    AWGN awgn0 (EbNOdB_sup_min, 0.0, 2.0);
    double pxMin = min(1.0 - awgn0.get_pe(), (double)cfg.sim.stopPx); 

    cout << "INFO: pxMin from peMax = " << 1.0 - awgn0.get_pe();
    cout << " VS pxStop from user = "<< cfg.sim.stopPx << endl;  

    return static_cast<int>(floor(pxMin/cfg.sim.stepPx + 1));   
}

template<class CodeType, class T = codeword_field_t<CodeType>>
inline void calcDataPoints (const CodeType& code, const SERConfigs& cfg, 
                            Perr<double>& perr, double pe) {
    SDMEC<T> channel(pe, perr.px);  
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
    perr.symErr.push_back(0);
    perr.wordFail.push_back(0);
}

// template <class T>
// inline Vector<T> channelHard(Vector<T>& c, Perr<double>& perr, double pe) {
//     SDMEC<SUB> channel(pe, perr.px);

//     if constexpr (std::is_same_v<T, SUB>) return channel(c);
//     else {
//         constexpr size_t m = details::degree_over_prime_v<T>;
//         constexpr size_t q = SUB::get_size();
//         const size_t n = c.get_n();

//         const Matrix<SUB> N = channel(c.template as_matrix<SUB>());   // m x n, noisy prime image

//         Vector<T> res(n);
//         for (size_t k = 0; k < n; ++k) {
//             size_t label = 0, pw = 1;
//             bool erased = false;
//             for (size_t i = 0; i < m; ++i) {
// #ifdef CECCO_ERASURE_SUPPORT
//                 if (N(i, k).is_erased()) { erased = true; break; }
// #endif
//                 label += N(i, k).get_label() * pw;
//                 pw *= q;
//             }
//             T s(label);
// #ifdef CECCO_ERASURE_SUPPORT
//             if (erased) s.erase();
// #endif
//             res.set_component(k, s);
//         }
//         return res;
//     }
// }

// template <class T>
// inline Matrix<T> channelHard(Matrix<T>& C, Perr<double>& perr, double pe) {
//     Matrix<T> res(C.get_m(), C.get_n());
//     for (size_t i = 0; i < C.get_m(); ++i) {
//         Vector<T> row = C.get_row(i);
//         const Vector<T> noisy = channelHard<T>(row, perr, pe);
//         for (size_t j = 0; j < C.get_n(); ++j) res.set_component(i, j, noisy[j]);
//     }
//     return res;
// }

template <class T>
inline Vector<T> channelHard (Vector<T>& c, Perr<double>& perr, double pe) {
    SDMEC<T> channel(pe, perr.px); 
    return channel(c);  
}
template <class T>
inline Matrix<T> channelHard (Matrix<T>& C, Perr<double>& perr, double pe) {
    SDMEC<T> channel(pe, perr.px); 
    return channel(C);  
}

// template <class T>
// inline auto channelSoft (Vector<T>& c, double EbNOdB_sup) {
// #if FIELD_ID==2  
//     BI_AWGN bi_awgn(EbNOdB_sup);
//     LLRCalculator<T> LLRs(bi_awgn);
//     if constexpr (std::is_same_v<T, Fp<2>>) {
//         return LLRs(bi_awgn(c));
//     } else {
//         Matrix<Fp<2>> M = c.template as_matrix<Fp<2>>();   // expand F_2^m symbols to bits
//         return LLRs(bi_awgn(M));
//     } 
// #else
//     return Matrix<T>{};   // dummy, unreachable: blocked by frontend
// #endif /* FIELD_ID == 2 */   
// }

template <class T>
inline auto channelSoft(Vector<T>& c, Perr<double>& perr, double pe) {
    SDMEC<SUB> channel(pe, perr.px);        
    LLRCalculator<SUB> LLRs(channel);
    if constexpr (std::is_same_v<T, SUB>) return LLRs(channel(c));
    else {
        constexpr size_t Q = T::get_size();
        constexpr size_t m = details::degree_over_prime_v<T>;   // Q = q^m
        const size_t n = c.get_n();

        // image of every symbol: D(i, j) = i-th prime component of label j
        Vector<T> all(Q);
        for (size_t j = 0; j < Q; ++j) all.set_component(j, T(j));
        const Matrix<SUB> D = all.template as_matrix<SUB>();      // m x Q

        // transmit the prime image component by component
        const Matrix<SUB> M = c.template as_matrix<SUB>();        // m x n
        Matrix<double> llrs(Q - 1, n);                            // zero-initialized
        for (size_t i = 0; i < m; i++) {
            Vector<SUB> row = M.get_row(i);
            const Matrix<double> Li = LLRs(channel(row));         // (q-1) x n
            for (size_t j = 1; j < Q; j++) {
                const size_t a = D(i, j).get_label();             // digit i of symbol j
                if (a == 0) continue;                             // contributes 0
                for (size_t k = 0; k < n; k++)
                    llrs.set_component(j - 1, k, llrs(j - 1, k) + Li(a - 1, k));
            }
        }
        return llrs;
    }      
}

template<class CodeType, class T = codeword_field_t<CodeType>>
inline Vector<T> decodeHard (const CodeType& code, const SERConfigs& cfg, const Vector<T>& r) {
    Vector<T> c_hat;
    ListProcessor lp;
    switch (cfg.dec.type) {
        case ML_DEC: c_hat = code.dec_ML(r); break;
        case BD_DEC: c_hat = code.dec_BD(r); break;
        case REC_DEC: c_hat = code.dec_recursive_EE(r); break;                       
        case GSA_LDEC: c_hat = lp(code.dec_GSA_list(r, cfg.dec.GSA.mul, cfg.dec.GSA.size)); break;
        case VI_LDEC: c_hat = lp(code.dec_Viterbi_list(r, cfg.code.param)); break; 
        case PAT_DEC: {
            /* C++20: 'requires' check only whether the method exists 
             * without caring exact class type of the object calling it */
            if constexpr (requires { code.dec_Patterson(r); })     
                c_hat = code.dec_Patterson(r);
            else 
                throw std::invalid_argument("ERROR: Patterson decoder only support for Goppa code");
            break;
        }                         
        default: throw std::invalid_argument("ERROR: Unsupported hard-decision decoder");
    }
    return c_hat; 
}

template<class CodeType, class T = codeword_field_t<CodeType>>
inline Vector<T> decodeSoft (const CodeType& code, const SERConfigs& cfg, const auto& L) {                        
    Vector<T> c_hat; 
    ListProcessor lp;
    switch (cfg.dec.type) {
        case ML_DEC: c_hat = code.dec_ML_soft(L); break;
        case ss_MAP_DEC: {
            c_hat = code.dec_ssMAP(L);
            auto u_hat = c_hat.get_subvector(0, code.get_k());
            c_hat = code.enc(u_hat);
            break;
        }
        case BP_DEC: c_hat = code.dec_BP(L); break;
        case LC_OS_DEC: c_hat = code.dec_LC_OSD(L, cfg.dec.lc_osd.delta, cfg.dec.lc_osd.ellMax); break;
        case KVA_LDEC: c_hat = lp(code.dec_KVA_list(L, cfg.dec.KVA.strength, cfg.dec.KVA.size)); break;
        case VI_LDEC: c_hat = lp(code.dec_Viterbi_soft_list(L, cfg.code.param)); break; 
        default: throw std::invalid_argument("ERROR: Unsupported soft-decision decoder");
    }
    return c_hat; 
}

template<class CodeType, class T = codeword_field_t<CodeType>>
inline void simDataPoints (const CodeType& code, const SERConfigs& cfg,
                           Perr<double>& perr, double pe,
                           double EbNOdB_sup, double EbNOdB_const) {
    SimCounter simCnt;
    auto k = code.get_k();  
    constexpr size_t m = details::degree_over_prime_v<T>;                       
    while ((simCnt.errorWords + simCnt.failureWords) < cfg.sim.errorWordsGoal) {
        try {
            if (simCnt.totalWords >= cfg.sim.maxTotalWords) {
                cout << "WARNINGs: Max symbols simulation is reached ";
                cout << cfg.sim.maxTotalWords;
                cout << " with EBNO constiuent = " << EbNOdB_const << " dB" << endl;
                break;
            }
            simCnt.totalSyms += k * m;
            // simCnt.totalSyms += k;                      // That could be 'symbol' error (not real 'bits) 
            simCnt.totalWords++;
            
            /* ------------- Encoding ------------- */
            auto u = Vector<T>(k).randomize();
            auto c = code.enc(u);

            /* ------------- Decoding ------------- */
            Vector<T> c_hat;
            if (cfg.dec.channel == HARD) {
                auto r = channelHard(c, perr, pe);
                c_hat = decodeHard(code, cfg, r);                 
            } else { /* cfg.dec.channel == SOFT */    
                // auto L = channelSoft(c, EbNOdB_sup);
                auto L = channelSoft(c,  perr, pe);
                c_hat = decodeSoft(code, cfg, L);                       
            }
            auto u_hat = code.encinv(c_hat); 

            /* Evaluation sym-error */
            auto u_diff = u - u_hat; 
            // simCnt.errorSyms += u_diff.wH();        // Could be 'Symbol' error (not real 'bits')
            constexpr size_t q = T::get_characteristic();
            if constexpr (std::is_same_v<T, Fp<q>>)
                simCnt.errorSyms += u_diff.wH();
            else
                simCnt.errorSyms += u_diff.template as_matrix<Fp<q>>().wH();          
            
            /* Evaluation word-error */
            if (u != u_hat) simCnt.errorWords++;       
        } catch (decoding_failure&) {
            /* Evaluation word-failure */
            simCnt.failureWords++;
        } 
    }
    /* Evaluation data points */
    perr.symErr.push_back((double)simCnt.errorSyms / simCnt.totalSyms);
    perr.wordErr.push_back((double)simCnt.errorWords/ simCnt.totalWords);   
    perr.wordFail.push_back((double)simCnt.failureWords/ simCnt.totalWords);   
}

template<class CodeType>
inline SimRes<double> getSimData (CodeType& code, SERConfigs cfg) {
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
            /* Eb per msg symbol (Eb constituent) - in dB */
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

template<class CodeTypeA, class CodeTypeB, class T = codeword_field_t<CodeTypeA>>
inline SimRes<double> getSimDataForProductCode (const CodeTypeA& codeA, 
                                                const CodeTypeB& codeB, 
                                                const SERConfigs& cfg) {
    auto G_a = codeA.get_G();
    auto G_b = codeB.get_G();
    auto n_a = codeA.get_n();
    auto n_b = codeB.get_n();
    auto k_a = codeA.get_k();  
    auto k_b = codeB.get_k();

    if (cfg.sim.isInfoOnly)        
        throw std::invalid_argument("ERROR: Code info is not supported for Product code"); 
    if (!cfg.dec.isSim)
        throw std::invalid_argument("ERROR: Product code supports only real simulation"); 
    if (cfg.dec.channel != SimType::HARD)
        throw std::runtime_error("Compound codes: soft channel not supported yet");

    RNG::seed(cfg.sim.seed);    /* Set deterministic seed for all threads */
    SimRes<double> res;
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
            /* Eb per msg symbol (Eb constituent) - in dB */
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
            constexpr size_t m = details::degree_over_prime_v<T>;           
            while ((simCnt.errorWords + simCnt.failureWords) < cfg.sim.errorWordsGoal) {
                try {
                    if (simCnt.totalWords >= cfg.sim.maxTotalWords) {
                        cout << "WARNINGs: Max symbols simulation is reached ";
                        cout << cfg.sim.maxTotalWords;
                        cout << " with EBNO constiuent = " << EbNOdB_const << " dB" << endl;
                        break;
                    }
                    simCnt.totalSyms += res.k * m;  
                    // simCnt.totalSyms += res.k;
                    simCnt.totalWords++;   

                    /* ------------- Encoding ------------- */
                    auto U = Matrix<T>(k_b, k_a).randomize();
                    auto C = transpose(transpose(U*G_a)*G_b);

                    /* ----- Channel (on F symbol) -------- */  
                    auto R = channelHard(C, perr, pe);
                    /* ------------- Decoding ------------- */                    
                    for (size_t it = 0; it < cfg.code.param; ++it) {  
                        /* Row pass, then column pass */  
                        for (size_t i = 0; i < n_b; i++) {
                            auto temp = decodeHard(codeA, cfg, R.get_row(i));
                            R.set_submatrix(i, 0, Matrix<T>(temp));
                        }
                        R.transpose();                                         
                        for (size_t i = 0; i < n_a; i++) {
                            auto temp = decodeHard(codeB, cfg, R.get_row(i));
                            R.set_submatrix(i, 0, Matrix<T>(temp));
                        }
                        R.transpose();        
                    } 
                    /* 
                     * Since encoding in standard form, 
                     * Info-syms are in the first k_b x k_a indices 
                     */
                    auto U_hat = R.get_submatrix(0, 0, k_b, k_a); 

                    /* Evaluation sym-error */
                    auto U_diff = U - U_hat; 
                    // simCnt.errorSyms += U_diff.wH(); 
                    constexpr size_t q = T::get_characteristic();
                    if constexpr (std::is_same_v<T, Fp<q>>)
                        simCnt.errorSyms += U_diff.wH();
                    else
                        simCnt.errorSyms += U_diff.to_vector().template as_matrix<Fp<q>>().wH();                      

                    /* Evaluation word-error */
                    if (U != U_hat) simCnt.errorWords++;
                } catch (decoding_failure&) {
                    /* Evaluation word-failure */
                    simCnt.failureWords++;
                }  
            }
            /* Evaluation data points */                
            perr.symErr.push_back((double)simCnt.errorSyms / simCnt.totalSyms);
            perr.wordErr.push_back((double)simCnt.errorWords/ simCnt.totalWords);   
            perr.wordFail.push_back((double)simCnt.failureWords/ simCnt.totalWords);                
        }
        res.perr.push_back(perr);
    }
    return res;                     
}

#if EXTEND_FIELD    /* Can using SUB directly */
template <class OuterCode, class InnerCode>
inline SimRes<double> getSimDataForConcatCode(const OuterCode& outer,
                                              const InnerCode& inner,
                                              const SERConfigs& cfg) {
    auto n_o = outer.get_n(), k_o = outer.get_k();
    auto n_i = inner.get_n(), k_i = inner.get_k();

    /* m = [F : SUB]; inner dimension must match it */
    const auto m = F().template as_vector<SUB>().get_n();
    if (k_i != m)
        throw std::invalid_argument("ERROR: Concatenated code requires inner dimension k = [F:SUB] = " +
                                    std::to_string(m) + ", but inner code has k = " + std::to_string(k_i));

    SimRes<double> res;

    if (cfg.sim.isInfoOnly)        
        throw std::invalid_argument("ERROR: Code info is not supported for Concatenated code"); 
    if (!cfg.dec.isSim)
        throw std::invalid_argument("ERROR: Concatenated code supports only real simulation"); 
    if (cfg.dec.channel != SimType::HARD)   
        throw std::invalid_argument("ERROR: ONLY hard-decision is supported for inner decoding");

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
                    if (simCnt.totalWords >= cfg.sim.maxTotalWords) {
                        cout << "WARNINGs: Max symbols simulation is reached ";
                        cout << cfg.sim.maxTotalWords;
                        cout << " with EBNO constiuent = " << EbNOdB_const << " dB" << endl;
                        break;
                    }
                    simCnt.totalSyms += res.k;          // require "downcast" when accumulating errorSyms
                    // simCnt.totalSyms += k_o;            // means 'symbol' error (not real bit)  
                    simCnt.totalWords++;

                    /* ------------- Encoding ------------- */
                    /* Concatenated encoding:
                    *  1. Draw a random outer message u_o (length k_o over F) and encode it
                    *     with the outer code to get c_o (length n_o).
                    *  2. Expand each outer symbol into m symbols of the subfield SUB:
                    *     as_matrix<SUB>() gives an m x n_o matrix, column j = symbol j.
                    *  3. Transpose so row j is the inner message of block j (n_o x m).
                    *  4. Multiply by the inner generator matrix G (m x n_i): row j of C is the
                    *     inner codeword of block j, so C is n_o x n_i over SUB.
                    *     This is the same layout the decoder reads back with R.get_row(b).
                    */                    
                    auto u_o = Vector<F>(k_o).randomize();
                    auto c_o = outer.enc(u_o);        
                    auto Mo = c_o.template as_matrix<SUB>();   
                    Mo.transpose();                                
                    auto C = Mo * inner.get_G();       

                    /* ----- Channel (on SUB symbols) ----- */
                    auto R = channelHard(C, perr, pe);

                    /* ------------- Decoding ------------- */
                    /* Inner-decoding setup:
                    *  - D (m x n_o): column b will hold the decoded inner message of block b.
                    *    Each column later packs into one outer symbol.
                    *  - w (n_o): reliability weight of each block, filled during inner decoding
                    *    and passed to the outer GMD decoder.
                    *  - For every block b, take the received row y_b (length n_i) and count its
                    *    erased symbols, since erasures add to the block's distance
                    *    (see the weight computation below).
                    */                    
                    Matrix<SUB> D(m, n_o); 
                    Vector<double> w(n_o);            
                    for (size_t b = 0; b < n_o; ++b) {
                        Vector<SUB> y_b = R.get_row(b); 
                        size_t nErased = 0;
                        for (size_t t = 0; t < n_i; ++t)
                            if (y_b[t].is_erased()) ++nErased;
                        try {
                            /* ------------ Inner decoding: ML/BD ------------ */
                            /*  1. Reliability weight: dist = (#errors corrected) + (#erasures), and
                            *     w_b = n_i - dist. Large w_b means the block needed few corrections,
                            *     so the outer GMD decoder trusts it more.
                            *  2. Recover the inner message with encinv (no systematic form needed),
                            *     and store it as column b of D (m x 1), which later forms one outer symbol.
                            *  3. If the inner decoder fails (decoding_failure), give the block weight 0
                            *     so GMD erases it first. Column b of D stays 0 as a placeholder symbol,
                            *     to be erased or corrected by the outer code.
                            */                            
                            auto c_hat_b = decodeHard(inner, cfg, y_b);    
                            double dist = double((y_b - c_hat_b).wH()) + nErased;   
                            w.set_component(b, double(n_i) - dist); 
                            Matrix<SUB> col(inner.encinv(c_hat_b));     // 1 x m
                            col.transpose();                            // m x 1
                            D.set_submatrix(0, b, col);
                        } catch (const decoding_failure&) {
                            w.set_component(b, 0.0);                
                        }
                    }
                    auto r_o = D.template as_vector<F>();

                    /* ------------- Outer decoding: GMD ------------- */
                    auto c_hat = outer.dec_GMD(r_o, w);                 // erases least reliable blocks
                    auto u_hat = outer.encinv(c_hat);                   // Vector<F>, length k_o

                    /* Evaluation sym-error (in SUB symbols) */
                    auto u_diff = u_o - u_hat;
                    simCnt.errorSyms += u_diff.template as_matrix<SUB>().wH();

                    /* Evaluation sym-error (in F symbols) */
                    // auto u_diff = u_o - u_hat;
                    // simCnt.errorSyms += u_diff.wH();                    // For 'symbol' error (not real 'bits'

                    /* Evaluation word-error */
                    if (u_o != u_hat) simCnt.errorWords++;
                } catch (decoding_failure&) {
                    simCnt.failureWords++;
                }
            }
            perr.symErr.push_back((double)simCnt.errorSyms / simCnt.totalSyms);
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
inline SimRes<double> getSERData (SERConfigs cfg) {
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
                    cout << "INFO: Product code with same decodings for Inner/Outer" << endl;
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
        SupportedCodes innerCode = getCode(cfg.comps[1], ImplType::FIELD_Q);
        return visit(
            [&](const auto& cO, const auto& cI) -> SimRes<double> {
                using O = std::decay_t<decltype(cO)>;
                using I = std::decay_t<decltype(cI)>;
                if constexpr (std::is_same_v<codeword_field_t<O>, F> &&
                              std::is_same_v<codeword_field_t<I>, SUB>) {
                    cout << "INFO: Concatenated Code with dec_GMD (hard) for Outer decoding" << endl;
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