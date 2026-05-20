
#ifndef SUPER_CHANNEL_H
#define SUPER_CHANNEL_H

#pragma once
#include "commons.hpp"

inline Perr<double> repetition(int code_param, int error_bits_goal, int dec_id, bool is_sim) {
    Perr<double> Pe_arr;              // return Perr array 

    auto RepC = RepetitionCode<F>(code_param);  // Binary Rep Code 
    
    Pe_arr.k = RepC.get_k();          // Code dimension - here k = 1
    Pe_arr.n  = RepC.get_n();

    for (int i = 0; i <= EBNOdB_STEP; i++) {
        // Eb per msg bit (Eb constituent) - in dB
        double EbNOdB = (double)(EbNOdB_MIN + i*(EbNOdB_MAX-EbNOdB_MIN)/EBNOdB_STEP); 
        AWGN awgn (EbNOdB, 0.0, 2.0);
        auto pe = awgn.get_pe();

        if (is_sim == false) {  // Calculate Pword by closed-form formular
            // No bit-error!
            Pe_arr.wordErr.push_back(RepC.P_word(pe)); 
            Pe_arr.bitErr.push_back(0);
        } else {
            int error_bits = 0;
            int total_bits = 0;
            int error_words = 0;
            int total_words = 0;

            SDMC<F> channel(pe);  
            
            while (error_bits < error_bits_goal) {
                if (total_bits >= MAX_BITS) {
                    cout << "WARNINGs: Max bits simulation is reached " << MAX_BITS;
                    cout << " with EBNOdB = " << i << endl;
                    break;
                }                   
                auto u = Vector <F>(Pe_arr.k).randomize();
                auto c = RepC.enc(u);
                auto r = channel(c);

                Vector <F> c_hat;
                switch (dec_id)
                {
                    case ML_DECODING:
                        c_hat = RepC.dec_ML(r);
                        break;
                    case BD_DECODING:
                        c_hat = RepC.dec_BD(r);
                        break;
                    default:
                        break;
                }
                auto u_hat = RepC.encinv(c_hat); 

                // Evaluation bit-error
                auto u_diff = u - u_hat;                 // bit-flip vector
                error_bits += u_diff.wH();               // # of p_err = # of bit-flip
                total_bits += Pe_arr.k;                    // Msg length    

                // Evaluation word-error
                if (u != u_hat) error_words++;
                total_words++;
            }
            double bit_p_err = (double)error_bits / total_bits;  
            double word_p_err = (double)error_words/ total_words; 
            Pe_arr.bitErr.push_back(bit_p_err);
            Pe_arr.wordErr.push_back(word_p_err);  
        } 
    }
    return Pe_arr;
}
#endif