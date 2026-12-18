#include "cecco.hpp"
#include <cmath>
#include <iostream>
#include <type_traits>
#include <vector>

using namespace CECCO;

using F = Fp<2>;
using SUB = F;

int main() {
    HammingCode<F> C_base(4);
    const auto& C = C_base;

    const size_t n = C.get_n();
    const size_t k = C.get_k();

    /* Eb per message symbol (constituent channel), in dB - as on the plot x-axis */
    double EbN0dB_const = 4.0;
    /* Eb per message symbol (super channel), in dB */
    double EbN0dB_sup = EbN0dB_const - 10 * std::log10(n) + 10 * std::log10(k);

    auto u = Vector<F>(k).randomize();
    std::cout << "Random message:    u = " << u << std::endl;
    Enc enc(C);
    Dec dec(C, method_t::BP);
    dec.set_bp_max_iterations(10);  /* UI value */
    Encinv encinv(C);
    Vector<F> u_hat;

    BI_AWGN bi_awgn(EbN0dB_sup);
    LLRCalculator<F> LLRs(bi_awgn);
    u >> enc >> bi_awgn >> LLRs >> dec >> encinv >> u_hat;
    std::cout << "Message estimated: u_hat = " << u_hat << std::endl;

    return 0;
}
