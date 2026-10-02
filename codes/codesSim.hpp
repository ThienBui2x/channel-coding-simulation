#ifndef CODES_SIM_H
#define CODES_SIM_H

#pragma once
#include "commons.hpp"

inline LinearCode<F> buildLinearCode (CodeConfig& codeCfg) {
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

inline GRSCode<F> buildGRSCode (CodeConfig& codeCfg) {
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

inline ConvolutionalCode<F> buildConvolutionalCode(CodeConfig& codeCfg) {
#if (!EXTEND_FIELD && FIELD_ID==2)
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
#else
#if (EXTEND_FIELD && FIELD_ID==2)
    cerr << "Convolutional Code is now not supported for extension fields" << endl;
#else
    cerr << "Convolutional Code is now not supported for " << FIELD_ID << endl;
#endif
#endif
}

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
            if (codeCfg.isSimulation == false) {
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
            if (codeCfg.isSimulation == true) {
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
    if      (codeCfg.type == "Rep") {
        RepetitionCode<F> code(codeCfg.param);
        if (codeCfg.isDual) {
            SingleParityCheckCode<F> codeD = code.get_dual();
            if (codeCfg.isSystematic) {
                codeD = SingleParityCheckCode<F>(codeD.get_equivalent_code_in_standard_form());    
            }
            res = getSimData (codeD, simCfg, codeCfg);
        }
        else {
            if (codeCfg.isSystematic) {
                code = RepetitionCode<F>(code.get_equivalent_code_in_standard_form());
            }
            res = getSimData (code, simCfg, codeCfg);
        }
    }
    else if (codeCfg.type == "Ham") {
        HammingCode<F> code(codeCfg.param);
        if (codeCfg.isDual) {
            SimplexCode<F> codeD = code.get_dual();
            if (codeCfg.isSystematic) {
                codeD = SimplexCode<F>(codeD.get_equivalent_code_in_standard_form());   
            }
            res = getSimData(codeD, simCfg, codeCfg);
        }
        else {
            if (codeCfg.isSystematic) {
                code = HammingCode<F>(code.get_equivalent_code_in_standard_form());  
            }
            res = getSimData (code, simCfg, codeCfg);
        }
        
    }
    else if (codeCfg.type == "Gol") {
#if (!EXTEND_FIELD && (FIELD_ID==2 || FIELD_ID==3))
        GolayCode<F> code;
        if (codeCfg.isDual) {
            LinearCode<F> codeD = code.get_dual();
            if (codeCfg.isSystematic) {
                codeD = LinearCode<F>(codeD.get_equivalent_code_in_standard_form());
            } 
            res =  getSimData (codeD, simCfg, codeCfg);   
        }
        else {
            if (codeCfg.isSystematic) {
                code = GolayCode<F>(code.get_equivalent_code_in_standard_form());
            } 
            res =  getSimData (code, simCfg, codeCfg);   
        }
    
#else
        cerr << "ERROR: Golay code is supported for binary or tenary fields.\n";
#endif        
    }
    else if (codeCfg.type == "RM") {
#if (!EXTEND_FIELD && FIELD_ID==2)        
        RMCode code(codeCfg.order, codeCfg.param);
        /* RMCode does not have "get_equivalent_code_in_standard_form" method */
        if (codeCfg.isDual) {
            LinearCode<F> codeD = code.get_dual();
            res =  getSimData (codeD, simCfg, codeCfg);   
        }
        else {
            res = getSimData (code, simCfg, codeCfg);  
        }         
#else
        cerr << "ERROR: Reed-Muller code is only supported for binary field.\n";
#endif         
    } 
    else if (codeCfg.type == "Lin") {
        LinearCode<F> code = buildLinearCode(codeCfg);
        if (codeCfg.isDual) {
            LinearCode<F> codeD = code.get_dual();
            if (codeCfg.isSystematic) {
                codeD = LinearCode<F>(codeD.get_equivalent_code_in_standard_form());  
            }  
            res = getSimData (codeD, simCfg, codeCfg);          
        }
        else {
            if (codeCfg.isSystematic) {
                code = LinearCode<F>(code.get_equivalent_code_in_standard_form());  
            }
            res = getSimData (code, simCfg, codeCfg);
        }
    }
    else if (codeCfg.type == "RS") {
        RSCode<F> code(codeCfg.alpha, codeCfg.beta, codeCfg.param);
        if (codeCfg.isDual) {
            LinearCode<F> codeD = code.get_dual();
            if (codeCfg.isSystematic) {
                codeD = LinearCode<F>(codeD.get_equivalent_code_in_standard_form());  
            }  
            res = getSimData (codeD, simCfg, codeCfg);          
        }
        else {
            if (codeCfg.isSystematic) {
                code = RSCode<F>(code.get_equivalent_code_in_standard_form());  
            }
            res = getSimData (code, simCfg, codeCfg); 
        }             
    }
    else if (codeCfg.type == "GRS") {
        GRSCode<F> code = buildGRSCode(codeCfg);
        if (codeCfg.isDual) {
            GRSCode<F> codeD = code.get_dual();
            if (codeCfg.isSystematic) {
                codeD = GRSCode<F>(codeD.get_equivalent_code_in_standard_form());  
            }  
            res = getSimData (codeD, simCfg, codeCfg);          
        }
        else {
            if (codeCfg.isSystematic) {
                code = GRSCode<F>(code.get_equivalent_code_in_standard_form());
            }
            res = getSimData (code, simCfg, codeCfg);
        }          
    }
    else if (codeCfg.type == "CC") {    
        ConvolutionalCode<F> code = buildConvolutionalCode(codeCfg);  
        /* ConvolutionalCode does not have "get_equivalent_code_in_standard_form" method */
        if (codeCfg.isDual) {
            LinearCode<F> codeD = code.get_dual();
            res = getSimData (codeD, simCfg, codeCfg);          
        }
        else {
            res = getSimData (code, simCfg, codeCfg); 
        }          
    }
    return res;
}

/* get-irreducible-polynomial-coefficients */
inline std::string get_irr_poly_coe(size_t m) {
    cout << "INFO: Finite Field is " << FIELD_ID << endl;

    auto P = find_irreducible<F>(m);

    /* Convert to standard string type */
    std::ostringstream oss;
    oss << P.get_coefficients();
    std::string s = oss.str();

    /* Remove extra spaces */
    s.erase(
        std::remove_if(s.begin(), s.end(),
            [](unsigned char c) { return std::isspace(c); }
        ),
        s.end()
    );
    return s;    
}

inline std::vector<double> get_lut_table(string op) {
#if (EXTEND_FIELD)
    size_t Q = sqm(Fp<FIELD_ID>::get_size(), POLY_VEC.size()-1); 
#else
    size_t Q = Fp<FIELD_ID>::get_size();
#endif
    
    std::vector<double> lutTable;
    for (F::label_t i = 0; i < Q; i++) {
        for (F::label_t j = 0; j < Q; j++) {
            if (op == "add") 
                lutTable.push_back((int)F::lut_add(i,j));
            else if (op == "sub")
                lutTable.push_back((int)F::lut_add(i,(F::label_t)F::lut_neg(j)));
            else if (op == "mul")
                lutTable.push_back((int)F::lut_mul(i,j));
            else if (op == "div")
                lutTable.push_back((int)F::lut_mul(i,(F::label_t)F::lut_inv(j)));
            else
                cout << "ERROR: Invalid operation " << op << endl;
        }
    }
    return lutTable;
}

#endif