# Background

This project is a web-based simulation environment for linear codes and channel coding, built so the theory from the error-control-coding courses can be tried out and visualised in a browser, with no installation. You configure a finite field, a code, a decoder and a channel, and the Monte Carlo simulation runs entirely in the browser.

This page follows the theoretical background of the thesis report. For how the pieces fit together in the implementation, see [Backend](backend.md) and [Frontend](frontend.md).

## Supported codes

- **Repetition and single parity-check** — the two simplest baselines. A repetition code repeats one symbol many times; its dual, the single parity-check code, adds one parity symbol and can detect, but not correct, a single error.
- **Hamming and simplex** — Hamming codes correct a single error, identified from its syndrome, and are perfect codes; simplex codes are their duals, with every non-zero codeword having the same weight.
- **Reed–Muller** — binary multiple-error-correcting codes built from Boolean polynomials. Raising the order trades rate for correction power; the family includes the repetition code and the even-weight code as special cases.
- **BCH** — cyclic codes designed around a chosen minimum distance, built from consecutive cyclotomic cosets. A practical workhorse family, and the parent of Reed–Solomon codes.
- **Reed–Solomon and generalised Reed–Solomon (GRS)** — Reed–Solomon codes are optimal in distance for their length and dimension, and can be read as evaluating polynomials at field elements. GRS codes generalise them with free locators and multipliers; Reed–Solomon is the special case with consecutive powers and unit multipliers.
- **Alternant and Goppa** — subfield subcodes of GRS codes. Alternant codes keep the designed distance while working over a smaller field; Goppa codes are the special case defined by a Goppa polynomial, with a guaranteed minimum distance and their own dedicated Patterson decoder.
- **Golay** — one of the only non-trivial perfect codes besides Hamming and repetition codes, existing only in binary and ternary form. The extended binary version is self-dual.
- **Product and concatenated codes** — long codes built from two short component codes. A product code arranges codewords in a table and decodes them by alternating row and column passes. A concatenated code encodes in series, outer code first and inner code second, and decodes in reverse order, so errors the inner code cannot fix stay confined to a few blocks.
- **Convolutional codes** — unlike the block codes above, the encoder remembers past message blocks, so each output depends on the current and previous blocks. They are specified in octal notation and decoded on a trellis with the Viterbi algorithm.
- **Arbitrary linear codes** — any linear code given by its generator or parity-check matrix can be simulated as well. This is also how LDPC codes are run here: their parity-check matrices are imported and simulated as plain linear codes.

Decoders available are ML and bounded-distance decoding, recursive decoding for Reed–Muller codes, Viterbi and symbol-wise MAP decoding, belief propagation, LC-OS ordered-statistics decoding, GSA and KVA list decoding for Reed–Solomon-type codes, Patterson decoding for binary Goppa codes, and GMD decoding as the outer decoder for concatenated codes. List decoders can correct beyond the usual unique-decoding radius, at the price of much longer simulation times.

## How it works

You pick a field, a code, a decoder and a channel in the browser. The server compiles a WebAssembly module for that field and polynomial only — identical requests are deduplicated and cached — and the simulation then runs in Web Workers in your browser, sweeping the Eb/N0 range and the erasure probability until a target number of word errors is reached. Results are shown as symbol error rate, word error rate and decoding failure rate, plotted together with an uncoded reference curve and the Shannon limit.

## Validation

Simulated curves were compared with the RPTU code database for BCH and Reed–Solomon codes under soft-input ML decoding, and with reference data for Reed–Muller, LDPC, Golay, GSA and concatenated codes. The curves agree with the references within the same order of magnitude. Long-running simulations of high-complexity decoders can take a very long time, and the soft-input channel is binary-only.

See [Results](results.md) for the comparison in more detail.
