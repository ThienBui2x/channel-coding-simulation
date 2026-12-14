using F = Fp<2>;
HammingCode<F> C(3);
const size_t n = C.get_n();
const size_t k = C.get_k();

Enc enc(C);
Dec dec(C, method_t::BP);
Encinv encinv(C);

double EbN0dB = 4.0;  // Eb constituent (dB)
EbN0dB = EbN0dB - 10*log10(n) + 10*log10(k);

auto u = Vector<F>(k).randomize();
Vector<F> u_hat;

BI_AWGN bi_awgn(EbN0dB);
LLRCalculator<F> LLRs(bi_awgn);

u >> enc >> bi_awgn >> LLRs >> dec >> encinv >> u_hat;