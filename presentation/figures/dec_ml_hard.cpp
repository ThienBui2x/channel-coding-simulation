using F = Fp<2>;
HammingCode<F> C(3);
const size_t n = C.get_n();
const size_t k = C.get_k();

Enc enc(C);
Dec dec(C, method_t::ML);
Encinv encinv(C);

double EbN0dB = 4.0;  // Eb constituent (dB)
EbN0dB = EbN0dB - 10*log10(n) + 10*log10(k);

auto u = Vector<F>(k).randomize();
Vector<F> u_hat;

AWGN awgn(EbN0dB, 0.0, 2.0);
SDMC<F> channel(awgn.get_pe());

u >> enc >> channel >> dec >> encinv >> u_hat;