
#ifndef SUPER_CHANNEL_H
#define SUPER_CHANNEL_H

#pragma once
#include "commons.hpp"

inline Perr<double> repetition(int code_param, int error_bits_goal, int dec_id) {
    Perr<double> Pe_arr;              // return Perr array 

    auto RepC = RepetitionCode<F>(code_param);  // Binary Rep Code 
    
    const size_t k = RepC.get_k();          // Code dimension - here k = 1
    const size_t n = RepC.get_n();

    Pe_arr.k = k;
    Pe_arr.n = n;

    for (int i = 0; i <= EBNOdB_STEP; i++) {
        int error_bits = 0;
        int total_bits = 0;
        int error_words = 0;
        int total_words = 0;

        // Eb per msg bit (Eb constituent) - in dB
        double EbNOdB = (double)(EbNOdB_MIN + i*(EbNOdB_MAX-EbNOdB_MIN)/EBNOdB_STEP); 
        AWGN awgn (EbNOdB, 0.0, 2.0);
        SDMC<F> channel(awgn.get_pe());  
        
        while (error_bits < error_bits_goal && total_bits < MAX_BITS) {
            auto u = Vector <F>(k).randomize();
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
            total_bits += k;                    // Msg length    

            // Evaluation word-error
            if (u != u_hat) error_words++;
            total_words++;
        }
        double bit_p_err = (double)error_bits / total_bits;  
        double word_p_err = (double)error_words/ total_words; 
        Pe_arr.bitErr.push_back(bit_p_err);
        Pe_arr.wordErr.push_back(word_p_err);        
    }
    return Pe_arr;
}

#endif