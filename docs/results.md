# Simulation and comparison

This page summarises how the simulated curves were checked against reference data. It follows the results chapter of the thesis report. Because simulating every available code would take a very long time, only a selection of codes was compared.

## Comparison with the RPTU code database

Simulated curves were compared with the RPTU code database for BCH and Reed–Solomon codes under soft-input ML decoding. For soft-input ML decoding, the results agree with the reference to within the same order of magnitude.

LDPC codes (BG2, parsed from the WebDemo) were simulated with BP and LC-OS decoding and show reasonable trends compared with the optimal ML reference from RPTU.

## Decoder comparisons

- **ML versus BD decoding** — the curves reproduce the theoretical relation between the word error rate of ML and BD decoding.
- **Different symbol error rate evaluations** — the symbol error rate was evaluated in different ways and the results compared.
- **Word error rate with the Bhattacharyya bound** — the bound is plotted alongside the simulated word error rate; it is also what the closed-form path (`DecConfig.isSim = false`) uses for ML decoding.
- **Symbol-wise MAP decoding** — the comparison confirms that symbol-wise MAP decoding operates on a code in standard form.
- **LC-OS decoding for LDPC codes** — LC-OS ordered-statistics decoding was compared on LDPC codes.
- **GSA decoding for Reed–Solomon codes** — with a proper setup, GSA list decoding achieves a higher decoding radius, but at the cost of a significantly longer simulation time.
- **Iterative decoding for product codes** — the product code is decoded by alternating row and column passes.
- **GMD decoding for concatenated codes** — GMD decoding of a concatenated code built from a convolutional code and a Reed–Solomon code improves on the convolutional code alone, converging faster and aligning with the Reed–Solomon code at higher Eb/N0.
- **Reed–Muller decoding** — the decoding algorithms for some Reed–Muller codes were compared with each other, and the curves show similar behaviour even though the algorithms were designed independently.

## Limitations

- Long-running simulations of high-complexity decoders can take a very long time; for decoders such as GSA and KVA list decoding, the choice of parameters is left entirely to the user, and a poor choice can make a simulation run for hours.
- The soft-input channel is binary-only.
- There is no native option for long-running simulations; everything runs in the browser.
- The interface has been tested in Opera, Firefox and Chrome.
