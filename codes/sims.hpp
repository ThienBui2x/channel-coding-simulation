#ifndef SIMULATION_H
#define SIMULATION_H

#pragma once
#include "commons.hpp"
#include "types.hpp"
#include "construct.hpp"

template<typename CodeType>
inline SimRes<double> getSimData (CodeType& code, SimConfig simCfg, CodeConfig codeCfg) {
    SimRes<double> res;
    
    /* ---------------------------- Get Code Info Only ---------------------------- */
    if (simCfg.isInfoOnly) {
        std::ostringstream buffer;
        buffer << showall << code << "\n";
        res.infoMsg = buffer.str();
        return res;
    }

    /* --------------------------- Get Code Simulation ---------------------------- */
    /* Set deterministic seed for all threads */
    RNG::seed(simCfg.seed);

    res.n = code.get_n();
    res.k = code.get_k();

    /* Find upper bound for px value min(pxMin, pxStop) */
    double EbNOdB_sup_min = (double)simCfg.startEbNO - 10*log10(res.n) + 10*log10(res.k);
    AWGN awgn0 (EbNOdB_sup_min, 0.0, 2.0);
    double pxMin = min(1.0 - awgn0.get_pe(), simCfg.stopPx); 
    int numOfPx = floor(pxMin/simCfg.stepPx + 1);

    cout << "INFOs: pxMin from peMax " << 1.0 - awgn0.get_pe();
    cout << " VS pxStop from user "<< simCfg.stopPx << endl;

    res.lenPerr = numOfPx;
    res.perr.reserve(numOfPx); 

    int points = (simCfg.stopEbNO - simCfg.startEbNO) / simCfg.stepEbNO; 
    for (int j = 0; j < numOfPx; j++) {
        /* Initialize simulation data for each px value */
        Perr<double> perr;
        perr.px = j*simCfg.stepPx;

        for (int i = 0; i <= points; i++)  {
            /* Initialize simulation data for each pe value */
            int errorBits = 0;
            int totalBits = 0;
            int errorWords = 0;
            int failureWords = 0;
            int totalWords = 0;      

            /* Eb per msg bit (Eb constituent) - in dB */
            double EbNOdB_const = (double)(simCfg.startEbNO + i*simCfg.stepEbNO); 
            /* Compensate loss by rate (n/k) */
            double EbNOdB_sup = EbNOdB_const - 10*log10(res.n) + 10*log10(res.k);
            AWGN awgn (EbNOdB_sup, 0.0, 2.0);
            auto pe = awgn.get_pe(); 

            /* Store EbNO_const (dB) & p_e - x-axis (upper & below) of BER graphs */
            if (j == 0) {
                res.EbNO_const.push_back(EbNOdB_const);
                res.peVals.push_back(pe);
            }

            /* ---------------------- Calculation Data Points ----------------------*/
            if (codeCfg.isSim == false) {
                SDMEC<F> channel(pe, 0.0); 
                switch (codeCfg.decodingType) {
                    /* Calculate Bhattacharyya Bound (stored in word-error)*/
                    case ML_DECODING: {
                        auto gamma = channel.get_Bhattacharyya_param();
                        perr.wordErr.push_back(code.Bhattacharyya_bound(gamma)); 
                        break;
                    }
                    /* Calculate word-error by closed form formular */
                    case BD_DECODING: {  
                        perr.wordErr.push_back(code.P_word(pe)); 
                        break;
                    }
                    default:
                        break;
                }
                perr.bitErr.push_back(0);
                perr.wordFail.push_back(0);                
            } 
            
            /* ---------------------- Simulation Data Points -----------------------*/
            if (codeCfg.isSim == true) {
                SDMEC<F> channel(pe, perr.px); 
                while (errorBits < simCfg.errorBitsGoal) {
                    try {
                        if (totalBits >= simCfg.maxTotalBits) {
                            cout << "WARNINGs: Max bits simulation is reached ";
                            cout << simCfg.maxTotalBits;
                            cout << " with EBNO constiuent = " << EbNOdB_const << " dB" << endl;
                            break;
                        }
                        totalBits += res.k;  
                        totalWords++;

                        auto u = Vector <F>(res.k).randomize();
                        auto c = code.enc(u);
                        Vector <F> c_hat, u_hat;
                        ListProcessor lp;
                        if (codeCfg.simType == HARD) {
                            auto r = channel(c);  
                            switch (codeCfg.decodingType) {
                                case ML_DECODING: {
                                    c_hat = code.dec_ML(r);
                                    u_hat = code.encinv(c_hat);  
                                    break;
                                }
                                case BD_DECODING: {
                                    c_hat = code.dec_BD(r); 
                                    u_hat = code.encinv(c_hat);  
                                    break;
                                }
                                case REC_DECODING: {                        
                                    c_hat = code.dec_recursive(r);
                                    u_hat = code.encinv(c_hat);  
                                    break;
                                }
                                case GSA_LDECODING: {
                                    c_hat = lp(
                                                code.dec_GSA_list(
                                                    r, 
                                                    codeCfg.GSA.mul, 
                                                    codeCfg.GSA.size
                                                )
                                            );
                                    u_hat = code.encinv(c_hat);          
                                    break;
                                }  
                                case VI_LDECODING: {
                                    c_hat = lp(
                                                code.dec_Viterbi_list(
                                                    r,
                                                    codeCfg.param
                                                )
                                            );
                                    u_hat = code.encinv(c_hat);         
                                }                           
                                default:
                                    break;
                            } 
                                            
                        } else { /* codeCfg.simType == SOFT */    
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
        #endif        
                            switch (codeCfg.decodingType) {
                                case ML_DECODING: {
                                    c_hat = code.dec_ML_soft(L);
                                    u_hat = code.encinv(c_hat); 
                                    break;
                                }
                                case ss_MAP_DECODING: {
                                    c_hat = code.dec_ssMAP(L);  
                                    u_hat = c_hat.get_subvector(0, res.k); 
                                    break;
                                }
                                case BP_DECODING: {
                                    c_hat = code.dec_BP(L);
                                    u_hat = code.encinv(c_hat); 
                                    break;
                                }  
                                case LC_OS_DECODING: {
                                    c_hat = code.dec_LC_OSD(
                                                L, 
                                                codeCfg.lc_osd.delta,
                                                codeCfg.lc_osd.ellMax    
                                            );
                                    u_hat = code.encinv(c_hat);
                                    break;
                                } 
                                case KVA_LDECODING: {
                                    c_hat = lp(
                                                code.dec_KVA_list(
                                                    L, 
                                                    codeCfg.KVA.strength, 
                                                    codeCfg.KVA.size
                                                )
                                            );
                                    u_hat = code.encinv(c_hat);
                                    break;
                                }                                               
                                default:
                                    break;
                            }  
    #else
                            cerr << "ERROR: Requested decoding is not supported for Field " << FIELD_ID << endl;
                            return res; 
    #endif                                        
                        }  
                        /* Evaluation bit-error */
                        auto u_diff = u - u_hat; 
                        errorBits += u_diff.wH(); 
                        
                        /* Evaluation word-error */
                        if (u != u_hat) errorWords++;

                    } catch (decoding_failure) {
                        /* Evaluation word-failure */
                        failureWords++;
                        continue;
                    }                
                }                 
            }
            /* Evaluation data points */
            double bitErr = (double)errorBits / totalBits;  
            double wordErr = (double)errorWords/ totalWords; 
            double wordFail = (double)failureWords/ totalWords;
            perr.bitErr.push_back(bitErr);
            perr.wordErr.push_back(wordErr);   
            perr.wordFail.push_back(wordFail);                  
        }
        res.perr.push_back(perr);
    }
    return res;  
}

inline SimRes<double> getBERData (SimConfig simCfg, CodeConfig codeCfg) {
    /* Required definition of Finite Field during compile-time */
    SimRes<double> res;
    SupportedCodes code = getCode(codeCfg);

    /* Compile for all cases (variants) of SupportedCodes; 
     * Return the alternative/ active case
    */
    return visit(
        [&](auto& code) { return getSimData(code, simCfg, codeCfg); },
        code);
}

#endif /* SIMULATION_H */