
#ifndef SUPER_CHANNEL_H
#define SUPER_CHANNEL_H

#pragma once
#include <vector>
#include "cecco.hpp"

#ifndef FIELD_ID
#define FIELD_ID 3
#endif

using namespace CECCO;
using namespace std;

using F2 = Fp<FIELD_ID>;

inline vector<double> repetition(int code_param, int power, int step) {
    int run_time = pow(10,power);
    double EbNOdB_MIN = -2.0;
    double EbNOdB_MAX = 14.0;

    const size_t n = code_param;            // Code length
    auto RepC = RepetitionCode<F2>(n);      // Binary Rep Code 
    const size_t k = RepC.get_k();          // Code dimension - here k = 1

    Enc enc(RepC);                          // Encoding
    Dec dec(RepC, method::ML);              // Decoding
    Encinv encinv(RepC);                    // Encoding Inverse
    BPSKDemapper demap;

    Vector<F2> u_hat;                       // Estimated msg
    vector<double> Pe_arr;

    for (int j = 0; j <= step; j++ ) {
        // Eb per msg bit (Eb constituent) - in dB
        double EbNOdB = (double)(EbNOdB_MIN + j*(EbNOdB_MAX-EbNOdB_MIN)/step);                
        BI_AWGN bi_awgn(EbNOdB - 10*log10(n) + 10*log10(k));
        int error_bits = 0;
        int total_bits = 0;
        for (int i = 0; i < run_time; i++) {
            auto u = Vector<F2>(k).randomize();
            u >> enc >> bi_awgn >> demap >> dec >> encinv >> u_hat;
            
            if (u != u_hat) error_bits++;   // count errors
            total_bits += k;
        }
        double Pe = (double)error_bits / total_bits;
        Pe_arr.push_back(Pe);
    } 
    
    return Pe_arr;
}

#endif