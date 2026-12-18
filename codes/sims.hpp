/**
 * @file sims.hpp
 * @author Thien Bui Vinh
 * Assisted-by: Mityl (Muse Spark 1.3)
 * Assisted-by: Claude (Sonnet 5.5)
 * @brief Monte-Carlo simulation engine for Web CECCO.
 *
 * Runs the configuration from types.hpp: single codes (section 4),
 * product codes (section 5) and concatenated codes (section 6),
 * entered through getSERData. Codes are built by construct.hpp.
 *
 * @note EXTEND_FIELD and FIELD_ID are compile-time settings (see
 *       construct.hpp); soft decoding exists only for FIELD_ID == 2
 *       and concatenated codes only with an extension field.
 * @note Unsupported combinations throw std::invalid_argument or
 *       std::runtime_error, so the frontend can show the message.
 */
#pragma once
#include <algorithm>
#include <cmath>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <limits>
#include "commons.hpp"
#include "types.hpp"
#include "construct.hpp"

/* ------------------------------------------------------------------------------------------------
 * 1. Helpers
 * ---------------------------------------------------------------------------------------------- */

/** @brief Field type T of a code's codewords.
 * Deduced from the LinearCode<T> base, even through several levels
 * of inheritance (e.g. modified codes); helper is never defined. */
template <class T>
T codeword_field_helper(const LinearCode<T>&);

template <class C>
using codeword_field_t = decltype(codeword_field_helper(std::declval<const C&>()));

/** @brief Number of erasure-probability (px) points to sweep.
 * px runs from 0 in stepPx steps up to the smaller of stopPx and
 * 1 - p_e at the first Eb/N0 point (beyond that, nothing is left).
 * @return Count of px values, at least 1. */
inline int getNumOfPxPoints(const SERConfigs& cfg, const SimRes<double>& res) {
    double EbN0dB_sup_min = (double)cfg.sim.startEbN0 - 10 * std::log10(res.n)
                            + 10 * std::log10(res.k);
    AWGN awgn0(EbN0dB_sup_min, 0.0, 2.0);
    double pxMin = std::min(1.0 - awgn0.get_pe(), (double)cfg.sim.stopPx);

    std::cout << "INFO: pxMin from peMax = " << 1.0 - awgn0.get_pe();
    std::cout << " VS pxStop from user = " << cfg.sim.stopPx << std::endl;

    return static_cast<int>(std::floor(pxMin / cfg.sim.stepPx + 1));
}

/** @brief Symbol error probability p_s from bit error probability p_e.
 * A symbol over the degree-m extension is wrong if any of its m
 * prime-field symbols is wrong: p_s = 1 - (1 - p_e)^m. */
template <class T>
inline double symbolErrorProb(double pe) {
    constexpr size_t m = details::degree_over_prime_v<T>;
    return 1.0 - std::pow(1.0 - pe, m);
}

/** @brief Shannon limit for hard-decision input, in Eb/N0_const (dB).
 * Bisection on the Eb/N0 where the SDMEC capacity per symbol equals
 * the code rate R = k/n, then converted to the plot's x-axis.
 * @param px Erasure probability of the hard channel.
 * @return Limit in dB, or NaN if it lies outside the search range. */
template <class T>
inline double ShannonsHard(double px, int k, int n) {
    const double R = (double)k / n;
    const double penalty = 10 * std::log10((double)n) - 10 * std::log10((double)k);

    /* capacity as a function of the super-channel SNR */
    auto capacity = [&](double EbN0dB_sup) {
        AWGN awgn(EbN0dB_sup, 0.0, 2.0);
        double ps = symbolErrorProb<T>(awgn.get_pe());
        SDMEC<T> ch(ps, px);
        return ch.get_capacity() / std::log2((double)T::get_size());
    };

    double lo = -2.0 + 10 * std::log10(R), hi = 30.0;
    if (capacity(hi) < R || capacity(lo) > R) return std::numeric_limits<double>::quiet_NaN();

    for (int i = 0; i < 50; ++i) {
        double mid = 0.5 * (lo + hi);
        if (capacity(mid) >= R) hi = mid;
        else                    lo = mid;
    }
    return hi + penalty;   // convert to the plot's x-axis (EbN0dB_const)
}

#if FIELD_ID==2
/** @brief Shannon limit for soft-decision input, in Eb/N0_const (dB).
 * As ShannonsHard, but with the BI-AWGN capacity per bit.
 * @return Limit in dB, or NaN if it lies outside the search range. */
inline double ShannonsSoft(int k, int n) {
    const double R = (double)k / n;
    const double penalty = 10 * std::log10((double)n) - 10 * std::log10((double)k);

    auto capacity = [](double EbN0dB_sup) {
        BI_AWGN ch(EbN0dB_sup);
        return ch.get_capacity();
    };

    double lo = -2.0 + 10 * std::log10(R), hi = 30.0;
    if (capacity(hi) < R || capacity(lo) > R) return std::numeric_limits<double>::quiet_NaN();

    for (int i = 0; i < 50; ++i) {
        double mid = 0.5 * (lo + hi);
        if (capacity(mid) >= R) hi = mid;
        else                    lo = mid;
    }
    return hi + penalty;
}
#endif
/* ------------------------------------------------------------------------------------------------
 * 2. Channels
 * ---------------------------------------------------------------------------------------------- */
/** @brief Hard channel for one codeword: SDMEC with error ps, erasure px. */
template <class T>
inline Vector<T> channelHard(Vector<T>& c, double px, double ps) {
    SDMEC<T> channel(ps, px);
    return channel(c);
}
/** @brief Hard channel for a codeword matrix (product code), as above. */
template <class T>
inline Matrix<T> channelHard(Matrix<T>& C, double px, double ps) {
    SDMEC<T> channel(ps, px);
    return channel(C);
}

#if FIELD_ID==2
/** @brief Soft channel: BI-AWGN followed by LLR computation.
 * Binary field and its extensions only (FIELD_ID == 2); extension
 * symbols are expanded to bits with as_matrix<Fp<2>> first. */
template <class T>
inline auto channelSoft(Vector<T>& c, double EbN0dB_sup) {
    BI_AWGN bi_awgn(EbN0dB_sup);
    LLRCalculator<T> LLRs(bi_awgn);
    if constexpr (std::is_same_v<T, Fp<2>>) {
        return LLRs(bi_awgn(c));
    } else {
        Matrix<Fp<2>> M = c.template as_matrix<Fp<2>>();
        return LLRs(bi_awgn(M));
    }
}
#endif /* FIELD_ID == 2 */

/* ------------------------------------------------------------------------------------------------
 * 3. Decoders
 * ---------------------------------------------------------------------------------------------- */

/** @brief Decode one received word with the configured hard decoder.
 * ML, BD, recursive, GSA list (via ListProcessor) or Patterson.
 * @note Patterson throws unless the code provides dec_Patterson
 *       (Goppa codes); unknown decoder types throw as well. */
template <class CodeType, class T = codeword_field_t<CodeType>>
inline Vector<T> decodeHard(const CodeType& code, const SERConfigs& cfg, const Vector<T>& r) {
    Vector<T> c_hat;
    ListProcessor lp;
    switch (static_cast<DecType>(cfg.dec.type)) {
        case DecType::ML_DEC:   c_hat = code.dec_ML(r); break;
        case DecType::BD_DEC:   c_hat = code.dec_BD(r); break;
        case DecType::REC_DEC:  c_hat = code.dec_recursive_EE(r); break;
        case DecType::GSA_LDEC:
            c_hat = lp(code.dec_GSA_list(r, cfg.dec.GSA.mul, cfg.dec.GSA.size));
            break;
        case DecType::PAT_DEC: {
            if constexpr (requires { code.dec_Patterson(r); })
                c_hat = code.dec_Patterson(r);
            else
                throw std::invalid_argument("ERROR: Patterson decoder is only supported for "
                                            "Goppa codes");
            break;
        }
        default: throw std::invalid_argument("ERROR: Unsupported hard-decision decoder");
    }
    return c_hat;
}

/** @brief Decode LLRs with the configured soft decoder.
 * ML soft, symbol-wise MAP, BP, LC-OS or KVA list (via
 * ListProcessor). ssMAP returns info symbols, so they are
 * re-encoded to a codeword before returning. */
template <class CodeType, class T = codeword_field_t<CodeType>>
inline Vector<T> decodeSoft(const CodeType& code, const SERConfigs& cfg, const auto& L) {
    Vector<T> c_hat;
    ListProcessor lp;
    switch (static_cast<DecType>(cfg.dec.type)) {
        case DecType::ML_DEC: c_hat = code.dec_ML_soft(L); break;
        case DecType::ss_MAP_DEC: {
            c_hat = code.dec_ssMAP(L);
            auto u_hat = c_hat.get_subvector(0, code.get_k());
            c_hat = code.enc(u_hat);
            break;
        }
        case DecType::BP_DEC: c_hat = code.dec_BP(L, cfg.dec.param); break;
        case DecType::LC_OS_DEC:
            c_hat = code.dec_LC_OSD(L, cfg.dec.lc_osd.delta, cfg.dec.lc_osd.ellMax);
            break;
        case DecType::KVA_LDEC:
            c_hat = lp(code.dec_KVA_list(L, cfg.dec.KVA.strength, cfg.dec.KVA.size));
            break;
        default: throw std::invalid_argument("ERROR: Unsupported soft-decision decoder");
    }
    return c_hat;
}

/* ------------------------------------------------------------------------------------------------
 * 4. Single code: closed-form / bound and simulation
 * ---------------------------------------------------------------------------------------------- */

/** @brief Closed-form value for one data point, no simulation.
 * ML: Bhattacharyya bound; BD: exact word-error formula. The
 * result is appended to perr (symErr/wordFail get 0). */
template <class CodeType, class T = codeword_field_t<CodeType>>
inline void calcDataPoints(const CodeType& code, const SERConfigs& cfg,
                           Perr<double>& perr, double ps, double EbN0dB_sup) {
    switch (static_cast<DecType>(cfg.dec.type)) {
        /* Bhattacharyya bound (stored in word-error) */
        case DecType::ML_DEC: {
            long double gamma = 0;
            if (static_cast<SimType>(cfg.dec.channel) == SimType::HARD) {
                SDMEC<T> channel(ps, perr.px);
                gamma = channel.get_Bhattacharyya_param();
            }
            else {
                BI_AWGN bi_awgn(EbN0dB_sup);
                gamma = bi_awgn.get_Bhattacharyya_param();
            }
            perr.wordErr.push_back(code.Bhattacharyya_bound(gamma));
            break;
        }
        /* Word-error by closed-form formula */
        case DecType::BD_DEC: {
            perr.wordErr.push_back(code.P_word(ps));
            break;
        }
        default:
            break;
    }
    perr.symErr.push_back(0);
    perr.wordFail.push_back(0);
}

/** @brief Monte-Carlo simulation of one data point (one Eb/N0, one px).
 * Random messages until errorWordsGoal error/failure words or
 * maxTotalWords words; rates are appended to perr. A
 * decoding_failure counts as word failure, not word error. */
template <class CodeType, class T = codeword_field_t<CodeType>>
inline void simDataPoints(const CodeType& code, const SERConfigs& cfg,
                          Perr<double>& perr, double ps,
                          double EbN0dB_sup, double EbN0dB_const) {
    SimCounter simCnt;
    auto k = code.get_k();
    constexpr size_t m = details::degree_over_prime_v<T>;
    while ((simCnt.errorWords + simCnt.failureWords) < cfg.sim.errorWordsGoal) {
        try {
            if (simCnt.totalWords >= cfg.sim.maxTotalWords) {
                std::cout << "WARNING: Max number of words reached: " << cfg.sim.maxTotalWords;
                std::cout << " with Eb/N0 constituent = " << EbN0dB_const << " dB" << std::endl;
                break;
            }
            simCnt.totalSyms += k * m;
            simCnt.totalWords++;

            /* ------------- Encoding ------------- */
            auto u = Vector<T>(k).randomize();
            auto c = code.enc(u);

            /* ------------- Decoding ------------- */
            Vector<T> c_hat;
            if (static_cast<SimType>(cfg.dec.channel) == SimType::HARD) {
                auto r = channelHard(c, perr.px, ps);
                c_hat = decodeHard(code, cfg, r);
            }
    #if FIELD_ID==2
            else {
                auto L = channelSoft(c, EbN0dB_sup);
                c_hat = decodeSoft(code, cfg, L);
            }
    #endif
            auto u_hat = code.encinv(c_hat);

            /* Evaluation sym-error */
            auto u_diff = u - u_hat;
            if constexpr (std::is_same_v<T, SUB>)
                simCnt.errorSyms += u_diff.wH();
            else
                simCnt.errorSyms += u_diff.template as_matrix<SUB>().wH();

            /* Evaluation word-error */
            if (u != u_hat) simCnt.errorWords++;
        } catch (decoding_failure&) {
            /* Evaluation word-failure */
            simCnt.failureWords++;
        }
    }
    /* Evaluation data points */
    perr.symErr.push_back((double)simCnt.errorSyms / simCnt.totalSyms);
    perr.wordErr.push_back((double)simCnt.errorWords / simCnt.totalWords);
    perr.wordFail.push_back((double)simCnt.failureWords / simCnt.totalWords);
}

/** @brief Simulate a single code over all px and Eb/N0 points.
 * Also fills the plot axes (EbN0_const, uncoded peVals) and the
 * Shannon limit per px. With isInfoOnly, only the code info text
 * is returned and nothing is simulated. */
template <class CodeType, class T = codeword_field_t<CodeType>>
inline SimRes<double> getSimData(CodeType& code, SERConfigs cfg) {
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
    res.Shannons.reserve(res.lenPerr);

    int points = (cfg.sim.stopEbN0 - cfg.sim.startEbN0) / cfg.sim.stepEbN0;
    for (int j = 0; j < res.lenPerr; j++) {
        /* Initialize simulation data for each px value */
        Perr<double> perr;
        perr.px = j * cfg.sim.stepPx;

        if (static_cast<SimType>(cfg.dec.channel) == SimType::HARD)
            res.Shannons.push_back(ShannonsHard<T>(perr.px, res.k, res.n));
    #if FIELD_ID==2
        else res.Shannons.push_back(ShannonsSoft(res.k, res.n));
    #endif

        for (int i = 0; i <= points; i++) {
            /* Eb per msg symbol (Eb constituent) in dB */
            double EbN0dB_const = (double)(cfg.sim.startEbN0 + i * cfg.sim.stepEbN0);
            /* Compensate loss by rate (n/k) */
            double EbN0dB_sup = EbN0dB_const - 10 * std::log10(res.n) + 10 * std::log10(res.k);
            AWGN awgn(EbN0dB_sup, 0.0, 2.0);
            auto pe = awgn.get_pe();
            auto ps = symbolErrorProb<T>(pe);

            /* Store EbN0_const (dB) and p_e: x-axis (upper and lower) of the graphs */
            if (j == 0) {
                res.EbN0_const.push_back(EbN0dB_const);
                AWGN awgn_uncoded(EbN0dB_const, 0.0, 2.0);
                res.peVals.push_back(awgn_uncoded.get_pe());
            }

            /* Calculation of data points */
            if (cfg.dec.isSim == false)
                calcDataPoints(code, cfg, perr, ps, EbN0dB_sup);

            /* Simulation of data points */
            if (cfg.dec.isSim == true)
                simDataPoints(code, cfg, perr, ps, EbN0dB_sup, EbN0dB_const);
        }
        res.perr.push_back(perr);
    }
    return res;
}

/* ------------------------------------------------------------------------------------------------
 * 5. Product code
 * ---------------------------------------------------------------------------------------------- */

/** @brief Simulate a product code (hard channel, real simulation only).
 * Rows are encoded with codeA, columns with codeB; decoding
 * alternates row/column passes cfg.dec.param times. Both component
 * codes must be over the main field F (checked in getSERData). */
template <class CodeTypeA, class CodeTypeB, class T = codeword_field_t<CodeTypeA>>
inline SimRes<double> getSimDataForProductCode(const CodeTypeA& codeA,
                                               const CodeTypeB& codeB,
                                               const SERConfigs& cfg) {
    auto G_a = codeA.get_G();
    auto G_b = codeB.get_G();
    auto n_a = codeA.get_n();
    auto n_b = codeB.get_n();
    auto k_a = codeA.get_k();
    auto k_b = codeB.get_k();

    if (cfg.sim.isInfoOnly)
        throw std::invalid_argument("ERROR: Code info is not supported for Product code");
    if (!cfg.dec.isSim)
        throw std::invalid_argument("ERROR: Product code supports only real simulation");
    if (static_cast<SimType>(cfg.dec.channel) != SimType::HARD)
        throw std::runtime_error("Compound codes: soft channel not supported yet");

    RNG::seed(cfg.sim.seed);    /* Set deterministic seed for all threads */
    SimRes<double> res;
    res.n = n_a * n_b;
    res.k = k_a * k_b;
    res.lenPerr = getNumOfPxPoints(cfg, res);
    res.perr.reserve(res.lenPerr);
    res.Shannons.reserve(res.lenPerr);

    int points = (cfg.sim.stopEbN0 - cfg.sim.startEbN0) / cfg.sim.stepEbN0;
    for (int j = 0; j < res.lenPerr; j++) {
        /* Initialize simulation data for each px value */
        Perr<double> perr;
        perr.px = j * cfg.sim.stepPx;

        if (static_cast<SimType>(cfg.dec.channel) == SimType::HARD)
            res.Shannons.push_back(ShannonsHard<T>(perr.px, res.k, res.n));
    #if FIELD_ID==2
        else res.Shannons.push_back(ShannonsSoft(res.k, res.n));
    #endif

        for (int i = 0; i <= points; i++) {
            /* Eb per msg symbol (Eb constituent) in dB */
            double EbN0dB_const = (double)(cfg.sim.startEbN0 + i * cfg.sim.stepEbN0);
            /* Compensate loss by rate (n/k) */
            double EbN0dB_sup = EbN0dB_const - 10 * std::log10(res.n) + 10 * std::log10(res.k);
            AWGN awgn(EbN0dB_sup, 0.0, 2.0);
            auto pe = awgn.get_pe();
            auto ps = symbolErrorProb<T>(pe);

            /* Store EbN0_const (dB) and p_e: x-axis (upper and lower) of the graphs */
            if (j == 0) {
                res.EbN0_const.push_back(EbN0dB_const);
                AWGN awgn_uncoded(EbN0dB_const, 0.0, 2.0);
                res.peVals.push_back(awgn_uncoded.get_pe());
            }

            SimCounter simCnt;
            constexpr size_t m = details::degree_over_prime_v<T>;
            while ((simCnt.errorWords + simCnt.failureWords) < cfg.sim.errorWordsGoal) {
                try {
                    if (simCnt.totalWords >= cfg.sim.maxTotalWords) {
                        std::cout << "WARNING: Max number of words reached: "
                                  << cfg.sim.maxTotalWords;
                        std::cout << " with Eb/N0 constituent = " << EbN0dB_const << " dB"
                                  << std::endl;
                        break;
                    }
                    simCnt.totalSyms += res.k * m;
                    simCnt.totalWords++;

                    /* ------------- Encoding ------------- */
                    auto U = Matrix<T>(k_b, k_a).randomize();
                    auto C = transpose(transpose(U * G_a) * G_b);

                    /* ----- Channel (on F symbols) ----- */
                    auto R = channelHard(C, perr.px, ps);

                    /* ------------- Decoding ------------- */
                    for (size_t it = 0; it < cfg.dec.param; ++it) {
                        /* Row pass, then column pass */
                        for (size_t i = 0; i < n_b; i++) {
                            auto temp = decodeHard(codeA, cfg, R.get_row(i));
                            R.set_submatrix(i, 0, Matrix<T>(temp));
                        }
                        R.transpose();
                        for (size_t i = 0; i < n_a; i++) {
                            auto temp = decodeHard(codeB, cfg, R.get_row(i));
                            R.set_submatrix(i, 0, Matrix<T>(temp));
                        }
                        R.transpose();
                    }
                    /* Encoding is in standard form, so the info symbols are in the first
                     * k_b x k_a entries */
                    auto U_hat = R.get_submatrix(0, 0, k_b, k_a);

                    /* Evaluation sym-error */
                    auto U_diff = U - U_hat;
                    if constexpr (std::is_same_v<T, SUB>)
                        simCnt.errorSyms += U_diff.wH();
                    else
                        simCnt.errorSyms +=
                            U_diff.to_vector().template as_matrix<SUB>().wH();

                    /* Evaluation word-error */
                    if (U != U_hat) simCnt.errorWords++;
                } catch (decoding_failure&) {
                    /* Evaluation word-failure */
                    simCnt.failureWords++;
                }
            }
            /* Evaluation data points */
            perr.symErr.push_back((double)simCnt.errorSyms / simCnt.totalSyms);
            perr.wordErr.push_back((double)simCnt.errorWords / simCnt.totalWords);
            perr.wordFail.push_back((double)simCnt.failureWords / simCnt.totalWords);
        }
        res.perr.push_back(perr);
    }
    return res;
}

/* ------------------------------------------------------------------------------------------------
 * 6. Concatenated code (outer over F, inner over SUB)
 * ---------------------------------------------------------------------------------------------- */

#if EXTEND_FIELD && FIELD_ID==2
/** @brief Simulate a concatenated code: outer over F, inner over SUB.
 * Soft inner decoding per block gives a hard outer symbol plus a
 * GMD reliability; the outer code is then decoded with dec_GMD.
 * Requires inner dimension k_i = [F:SUB] (see below). */
template <class OuterCode, class InnerCode, class T = codeword_field_t<OuterCode>>
inline SimRes<double> getSimDataForConcatCode(const OuterCode& outer,
                                              const InnerCode& inner,
                                              const SERConfigs& cfg) {
    auto n_o = outer.get_n(), k_o = outer.get_k();
    auto n_i = inner.get_n(), k_i = inner.get_k();

    /* m = [F : SUB]; the inner dimension must match it */
    constexpr size_t m = details::degree_over_prime_v<T>;
    if (k_i != m)
        throw std::invalid_argument(
            "ERROR: Concatenated code requires inner dimension k = [F:SUB] = " +
            std::to_string(m) + ", but inner code has k = " + std::to_string(k_i));

    SimRes<double> res;

    if (cfg.sim.isInfoOnly)
        throw std::invalid_argument("ERROR: Code info is not supported for Concatenated code");
    if (!cfg.dec.isSim)
        throw std::invalid_argument("ERROR: Concatenated code supports only real simulation");
    if (static_cast<SimType>(cfg.dec.channel) != SimType::SOFT)
        throw std::invalid_argument("ERROR: ONLY soft-decision is supported for inner decoding");

    /* Candidate inner codewords for the GMD reliabilities: k_i = m, so each
     * outer symbol is one inner message; scoring all 2^m candidates against
     * the block LLRs gives best/second-best as in the CECCO GMD example
     * (cost = sum_t c_t * LLR_t, LLR = log P(y|0)/P(y|1)). Large m: keep
     * the old n_i - dist weight instead of enumerating. */
    constexpr bool exactReliability = (m <= 10);
    std::vector<Vector<SUB>> candCode;
    if constexpr (exactReliability) {
        candCode.reserve(size_t(1) << m);
        for (size_t mask = 0; mask < (size_t(1) << m); ++mask) {
            Matrix<SUB> msgRow(1, m);
            for (size_t t = 0; t < m; ++t)
                msgRow.set_component(0, t, ((mask >> t) & 1) ? SUB(1) : SUB(0));
            candCode.push_back((msgRow * inner.get_G()).get_row(0));
        }
    }

    /* Set deterministic seed for all threads */
    RNG::seed(cfg.sim.seed);
    res.n = n_o * n_i;            /* in SUB symbols */
    res.k = k_o * m;              /* in SUB symbols */
    res.lenPerr = getNumOfPxPoints(cfg, res);
    res.perr.reserve(res.lenPerr);
    res.Shannons.reserve(res.lenPerr);

    int points = (cfg.sim.stopEbN0 - cfg.sim.startEbN0) / cfg.sim.stepEbN0;
    for (int j = 0; j < res.lenPerr; j++) {
        /* Initialize simulation data for each px value */
        Perr<double> perr;
        perr.px = j * cfg.sim.stepPx;

        if (static_cast<SimType>(cfg.dec.channel) == SimType::HARD)
            res.Shannons.push_back(ShannonsHard<T>(perr.px, res.k, res.n));
    #if FIELD_ID==2
        else res.Shannons.push_back(ShannonsSoft(res.k, res.n));
    #endif

        for (int i = 0; i <= points; i++) {
            double EbN0dB_const = (double)(cfg.sim.startEbN0 + i * cfg.sim.stepEbN0);
            /* Compensate loss by rate (n/k) */
            double EbN0dB_sup = EbN0dB_const - 10 * std::log10(res.n) + 10 * std::log10(res.k);
            AWGN awgn(EbN0dB_sup, 0.0, 2.0);
            auto pe = awgn.get_pe();
            auto ps = symbolErrorProb<T>(pe);

            if (j == 0) {
                res.EbN0_const.push_back(EbN0dB_const);
                AWGN awgn_uncoded(EbN0dB_const, 0.0, 2.0);
                res.peVals.push_back(awgn_uncoded.get_pe());
            }

            SimCounter simCnt;
            while ((simCnt.errorWords + simCnt.failureWords) < cfg.sim.errorWordsGoal) {
                try {
                    if (simCnt.totalWords >= cfg.sim.maxTotalWords) {
                        std::cout << "WARNING: Max number of words reached: "
                                  << cfg.sim.maxTotalWords;
                        std::cout << " with Eb/N0 constituent = " << EbN0dB_const << " dB"
                                  << std::endl;
                        break;
                    }
                    simCnt.totalSyms += res.k;
                    simCnt.totalWords++;

                    /* ------------- Encoding -------------
                     * 1. Draw a random outer message u_o (length k_o over F) and encode it
                     *    with the outer code to get c_o (length n_o).
                     * 2. Expand each outer symbol into m symbols of the subfield SUB:
                     *    as_matrix<SUB>() gives an m x n_o matrix, column j = symbol j.
                     * 3. Transpose so that row j is the inner message of block j (n_o x m).
                     * 4. Multiply by the inner generator matrix G (m x n_i): row j of C is the
                     *    inner codeword of block j, so C is n_o x n_i over SUB. This is the
                     *    same layout the decoder reads back with R.get_row(b). */
                    auto u_o = Vector<T>(k_o).randomize();
                    auto c_o = outer.enc(u_o);
                    auto Mo = c_o.template as_matrix<SUB>();
                    Mo.transpose();
                    auto C = Mo * inner.get_G();
                    Matrix<SUB> D(m, n_o);
                    Vector<double> w(n_o);
                    for (size_t b = 0; b < n_o; ++b) {
                        /* ----- Channel (on SUB symbols) ----- */
                        Vector<SUB> c_b = C.get_row(b);
                        auto llr_b = channelSoft(c_b, EbN0dB_sup);

                        /* ------------- Decoding -------------
                        * Inner-decoding setup:
                        * - D (m x n_o): column b will hold the decoded inner message of block b.
                        *   Each column is later packed into one outer symbol.
                        * - w (n_o): reliability weight of each block, filled during inner decoding
                        *   and passed to the outer GMD decoder.
                        * - For every block b, take the received row y_b (length n_i) and count its
                        *   erased symbols, since erasures add to the block's distance. */
                        try {
                            /* Inner decoding of block b:
                             * 1. Decode softly (configured decoder), then reliability
                             *    w_b = tanh(lambda / 2) from the candidate costs below
                             *    (fallback for large m: w_b = n_i - dist). A large w_b
                             *    means the block is trusted more by the GMD decoder.
                             * 2. Recover the inner message with encinv and store it as
                             *    column b of D (m x 1), later one outer symbol.
                             * 3. If the inner decoder fails (decoding_failure), the
                             *    block gets weight 0 so GMD erases it first; column b
                             *    of D stays 0 as a placeholder symbol. */
                            auto c_hat_b = decodeSoft(inner, cfg, llr_b);
                            /* Reliability as in the CECCO GMD example:
                             * w_b = tanh(lambda / 2), lambda = second-best
                             * candidate cost - decoded candidate cost. */
                            if constexpr (exactReliability) {
                                double decodedCost = std::numeric_limits<double>::infinity();
                                double secondCost = std::numeric_limits<double>::infinity();
                                for (const auto& cand : candCode) {
                                    double cost = 0.0;
                                    for (size_t t = 0; t < n_i; ++t)
                                        if (cand[t] == SUB(1)) cost += llr_b[t];
                                    if (cand == c_hat_b) decodedCost = cost;
                                    else if (cost < secondCost) secondCost = cost;
                                }
                                double lambda = secondCost - decodedCost;
                                w.set_component(b, std::tanh(std::max(lambda, 0.0) / 2.0));
                            } else {
                                size_t dist = 0;
                                for (size_t t = 0; t < n_i; ++t) {
                                    auto y_hard = (llr_b[t] < 0) ? SUB(1) : SUB(0);
                                    if (y_hard != c_hat_b[t]) ++dist;
                                }
                                w.set_component(b, double(n_i) - dist);
                            }
                            Matrix<SUB> col(inner.encinv(c_hat_b));     /* 1 x m */
                            col.transpose();                            /* m x 1 */
                            D.set_submatrix(0, b, col);
                        } catch (const decoding_failure&) {
                            w.set_component(b, 0.0);
                        }
                    }
                    auto r_o = D.template as_vector<T>();

                    /* ------------- Outer decoding: GMD ------------- */
                    auto c_hat = outer.dec_GMD(r_o, w);     /* erases least reliable blocks */
                    auto u_hat = outer.encinv(c_hat);       /* Vector<F>, length k_o */

                    /* Evaluation sym-error (in SUB symbols) */
                    auto u_diff = u_o - u_hat;
                    simCnt.errorSyms += u_diff.template as_matrix<SUB>().wH();

                    /* Evaluation word-error */
                    if (u_o != u_hat) simCnt.errorWords++;
                } catch (decoding_failure&) {
                    simCnt.failureWords++;
                }
            }
            perr.symErr.push_back((double)simCnt.errorSyms / simCnt.totalSyms);
            perr.wordErr.push_back((double)simCnt.errorWords / simCnt.totalWords);
            perr.wordFail.push_back((double)simCnt.failureWords / simCnt.totalWords);
        }
        res.perr.push_back(perr);
    }
    return res;
}
#endif /* EXTEND_FIELD */

/* ------------------------------------------------------------------------------------------------
 * 7. Entry point
 * ---------------------------------------------------------------------------------------------- */

/** @brief Entry point: build the configured code and simulate it.
 * Dispatches on cfg.code.type: "Prod" and "Concat" take their two
 * component codes from cfg.comps, everything else is a single code.
 * std::visit instantiates this for every SupportedCodes type. */
inline SimRes<double> getSERData(SERConfigs cfg) {
    if (cfg.code.type == "Prod") {
        /* Assertion ensuring the availability of 2 linear codes */
        if (cfg.comps.size() != 2)
            throw std::invalid_argument(
                "ERROR: Cannot construct Product code -> require 2 linear codes, but got " +
                std::to_string(cfg.comps.size()));
        /* Ensure isStandard is checked in the components */
        SupportedCodes codeA = getCode(cfg.comps[0]);
        SupportedCodes codeB = getCode(cfg.comps[1]);
        return std::visit(
            [&](const auto& cA, const auto& cB) -> SimRes<double> {
                using A = std::decay_t<decltype(cA)>;
                using B = std::decay_t<decltype(cB)>;
                if constexpr (std::is_same_v<codeword_field_t<A>, F> &&
                              std::is_same_v<codeword_field_t<B>, F>) {
                    std::cout << "INFO: Product code with same decodings for Inner/Outer"
                              << std::endl;
                    return getSimDataForProductCode(cA, cB, cfg);
                } else {
                    throw std::invalid_argument(
                        "ERROR: Product code requires both codes over the main field");
                }
            },
            codeA, codeB);
    }
#if EXTEND_FIELD && FIELD_ID==2
    if (cfg.code.type == "Concat") {
        if (cfg.comps.size() != 2)
            throw std::invalid_argument(
                "ERROR: Cannot construct Concatenated code "
                "-> require 2 linear codes (outer, inner), but got " +
                std::to_string(cfg.comps.size()));
        SupportedCodes outerCode = getCode(cfg.comps[0]);
        SupportedCodes innerCode = getCode(cfg.comps[1], ImplType::FIELD_Q);
        return std::visit(
            [&](const auto& cO, const auto& cI) -> SimRes<double> {
                using O = std::decay_t<decltype(cO)>;
                using I = std::decay_t<decltype(cI)>;
                if constexpr (std::is_same_v<codeword_field_t<O>, F> &&
                              std::is_same_v<codeword_field_t<I>, SUB>) {
                    std::cout << "INFO: Concatenated Code with dec_GMD (hard) for Outer decoding"
                              << std::endl;
                    return getSimDataForConcatCode(cO, cI, cfg);
                } else {
                    throw std::invalid_argument(
                        "ERROR: Concatenated code requires outer over the main field "
                        "and inner over its subfield");
                }
            },
            outerCode, innerCode);
    }
#endif
    SupportedCodes code = getCode(cfg.code);
    return std::visit(
        [&](auto& c) { return getSimData(c, cfg); },
        code);
}