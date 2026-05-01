#ifndef HAMMING_H
#define HAMMING_H

#pragma once
#include <vector>
#include "cecco.hpp"

#ifndef FIELD_ID
#define FIELD_ID 3
#endif

using namespace CECCO;
using namespace std;

using F2 = Fp<FIELD_ID>;

inline vector<double> hamming(int code_param, int power, int step) {
    vector<double> Pe_arr;              // return Perr array
    int run_time = pow(10,power);
    double EbNOdB_MIN = -2.0;
    double EbNOdB_MAX = 14.0;

    const size_t s = code_param;        // Hamming code parameter
    auto HamC = HammingCode<F2>(s);

    const size_t k = HamC.get_k();      // Msg length/ Code dimension
    const size_t n = HamC.get_n();      // CW length

    for (int i = 0; i <= step; i++) {
        int error_bits = 0;
        int total_bits = 0;

        // Eb per msg bit (Eb constituent) - in dB
        double EbNOdB = (double)(EbNOdB_MIN + i*(EbNOdB_MAX-EbNOdB_MIN)/step);  
        BI_AWGN bi_awgn (EbNOdB - (10 * log10(n) - 10 * log10(k)));
        NRZDemapper demap( bi_awgn );

        for (int j = 0; j < run_time; j++) {
            auto u = Vector <F2 >(k).randomize();
            auto c = HamC.enc(u);
            Vector <F2 > r;

            c >> bi_awgn >> demap >> r;

            auto c_hat = HamC.dec_ML(r);        // Hard decision
            auto u_hat = HamC.encinv(c_hat );

            // Evaluation
            auto e = u + u_hat;                 // bit-flip vector
            error_bits += e.wH();               // # of p_err = # of bit-flip
            total_bits += k;                    // Msg length    
        }
        double Pe = (double)error_bits / total_bits;   
        Pe_arr.push_back(Pe);
    }
    return Pe_arr;
}

#endif