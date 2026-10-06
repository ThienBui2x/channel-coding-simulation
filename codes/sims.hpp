#ifndef SIMULATION_H
#define SIMULATION_H

#pragma once
#include "commons.hpp"
#include "types.hpp"
#include "construct.hpp"

inline int getNumOfPxPoints (const BERConfigs& cfg, const SimRes<double>& res) {
    double EbNOdB_sup_min = (double)cfg.sim.startEbNO - 10*log10(res.n) + 10*log10(res.k);
    AWGN awgn0 (EbNOdB_sup_min, 0.0, 2.0);
    double pxMin = min(1.0 - awgn0.get_pe(), (double)cfg.sim.stopPx); 

    cout << "INFOs: pxMin from peMax " << 1.0 - awgn0.get_pe();
    cout << " VS pxStop from user "<< cfg.sim.stopPx << endl;  

    return static_cast<int>(floor(pxMin/cfg.sim.stepPx + 1));   
}

template<typename CodeType>
inline void calcDataPoints (const CodeType& code, const BERConfigs& cfg, 
                            Perr<double>& perr, double pe) {
    SDMEC<F> channel(pe, 0.0); 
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

inline Vector<F> channelHard (Vector<F>& c, Perr<double>& perr, double pe) {
    SDMEC<F> channel(pe, perr.px); 
    return channel(c);  
}

inline auto channelSoft (Vector<F>& c, double EbNOdB_sup) {
    #if FIELD_ID==2  
        BI_AWGN bi_awgn(EbNOdB_sup);
        LLRCalculator<F> LLRs(bi_awgn);
    #if EXTEND_FIELD
        /* Expanded to FiniteField of [2^m] */
        Matrix<Fp<2>> M = c.template as_matrix<Fp<2>>();  
        Matrix<double> L = LLRs(bi_awgn(M));                        
    #else
        auto y = bi_awgn(c);
        auto L = LLRs(y);
    #endif /* EXTEND_FIELD */    
        return L;
    #else
        throw std::invalid_argument("ERROR: Unsupported soft-decision decoder for Field " + FIELD_ID);
    #endif /* FIELD_ID == 2 */   
}

template<typename CodeType>
inline Vector<F> decodeHard (const CodeType& code, const BERConfigs& cfg, const Vector<F>& r) {
    Vector<F> c_hat;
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

template<typename CodeType>
inline Vector<F> decodeSoft (const CodeType& code, const BERConfigs& cfg, const auto& L) {                        
    Vector<F> c_hat; 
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

template<typename CodeType>
inline void simDataPoints (const CodeType& code, const BERConfigs& cfg,
                           Perr<double>& perr, double pe,
                           double EbNOdB_sup, double EbNOdB_const) {
    SimCounter simCnt;
    auto k = code.get_k();                         
    while (simCnt.errorBits < cfg.sim.errorBitsGoal) {
        try {
            if (simCnt.totalBits >= cfg.sim.maxTotalBits) {
                cout << "WARNINGs: Max bits simulation is reached ";
                cout << cfg.sim.maxTotalBits;
                cout << " with EBNO constiuent = " << EbNOdB_const << " dB" << endl;
                break;
            }
            simCnt.totalBits += k;  
            simCnt.totalWords++;
            
            /* ------------- Encoding ------------- */
            auto u = Vector<F>(k).randomize();
            auto c = code.enc(u);

            /* ------------- Decoding ------------- */
            Vector<F> u_hat;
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
            continue;
        } 
    }
    /* Evaluation data points */
    perr.bitErr.push_back((double)simCnt.errorBits / simCnt.totalBits);
    perr.wordErr.push_back((double)simCnt.errorWords/ simCnt.totalWords);   
    perr.wordFail.push_back((double)simCnt.failureWords/ simCnt.totalWords);   
}

template<typename CodeType>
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

template<typename CodeTypeA, typename CodeTypeB>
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
            while (simCnt.errorBits < cfg.sim.errorBitsGoal) {
                try {
                    if (simCnt.totalBits >= cfg.sim.maxTotalBits) {
                        cout << "WARNINGs: Max bits simulation is reached ";
                        cout << cfg.sim.maxTotalBits;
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

/* Compile for all cases (variants) of SupportedCodes; 
    * Return the alternative/ active case
*/
inline SimRes<double> getBERData (BERConfigs cfg) {
    if (cfg.code.type == "Prod") {
        /* Assertion ensuring availability of 2 linear codes */
        if (cfg.comps.size() != 2) 
            throw invalid_argument("ERROR: Cannot construct Product code -> require 2 linear codes");        
        SupportedCodes codeA = getStandard(getType(cfg.comps[0]));
        SupportedCodes codeB = getStandard(getType(cfg.comps[0]));
        return std::visit(
            [&](const auto& cA, const auto& cB) {
                return getSimDataForProductCode(cA, cB, cfg);      
            },
            codeA, codeB);      
    }

    SupportedCodes code = getCode(cfg);
    return visit(
        [&](auto& c) { return getSimData(c, cfg); },
        code);
}

#endif /* SIMULATION_H */