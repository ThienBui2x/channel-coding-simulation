
# CECCO Web Simulation
A web-based simulation environment for **linear codes and channel coding schemes**. Code parameters are configured in the browser, a server compiles the matching WebAssembly module from the CECCO C++ library, and the Monte Carlo simulation runs **entirely in the user's browser**, with no installation required.

**Live demo:** [CECCO WEB SIMULATION](http://hopon.inue.science:3000) (required internal network connection of University Stuttgart)

## Why WebAssembly?

The simulation core is high-performance C++. Compiling it to WebAssembly lets users run it at near-native speed in any modern browser. Because finite fields and polynomials are fixed at compile time in this design, every new configuration needs its own `.wasm` binary. The server therefore acts as a **compile service**, while all simulations run on the client.

## Background

This project is a web-based simulation environment for linear codes and channel coding, built so the theory from the error-control-coding courses can be tried out and visualised in a browser, with no installation. You configure a finite field, a code, a decoder and a channel, and the Monte Carlo simulation runs entirely in the browser.

### Supported codes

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

### How it works

You pick a field, a code, a decoder and a channel in the browser. The server compiles a WebAssembly module for that field and polynomial only — identical requests are deduplicated and cached — and the simulation then runs in Web Workers in your browser, sweeping the Eb/N0 range and the erasure probability until a target number of word errors is reached. Results are shown as symbol error rate, word error rate and decoding failure rate, plotted together with an uncoded reference curve and the Shannon limit.

### Validation

Simulated curves were compared with the RPTU code database for BCH and Reed–Solomon codes under soft-input ML decoding, and with reference data for Reed–Muller, LDPC, Golay, GSA and concatenated codes. The curves agree with the references within the same order of magnitude. Long-running simulations of high-complexity decoders can take a very long time, and the soft-input channel is binary-only.

## Design

Finite fields and polynomials are fixed at compile time, so each configuration requires its own WebAssembly module. A JavaScript server acts as a compile service: it builds modules on demand, caches them and serves them to the client, where all simulations run at near-native speed.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as JS server
    participant Q as BullMQ / Redis workers

    B->>S: POST configuration (field, polynomial, code)
    S->>S: Hash configuration
    alt Binary cached
        S-->>B: Cached .wasm
    else New configuration
        S->>Q: Enqueue compile job
        Q->>Q: Compile C++ to WebAssembly
        B->>S: GET job status
        S-->>B: .wasm binary when ready
    end
    B->>B: Run simulation in Web Worker
```

- **Compile service:** BullMQ jobs backed by Redis, processed by parallel workers.
- **Deduplication:** identical configurations are identified by hash, so each binary is compiled only once.
- **Client-side execution:** simulations run in Web Workers and keep the interface responsive.

### What is compiled, and what is runtime?

`FIELD_ID`, `EXTEND_FIELD` and `POLY_VEC` are `-D` defines fixed for each `.wasm` binary: they are passed by `server.js` to `make wasm` as `-DFIELD_ID=<fieldVal> -DEXTEND_FIELD=<0|1> -DPOLY_VEC=std::array{...}`. `SUB` is always `Fp<FIELD_ID>`; `F` is `Ext<SUB, POLY_VEC>` when `EXTEND_FIELD` is 1, otherwise `F` is `SUB` (see `commons.hpp`).

Everything in `BERConfigs` — the simulation settings, the code, and the decoder — is chosen at runtime inside an already-compiled module. That is why a new field or polynomial needs a new compile, but a new code, decoder, or Eb/N0 range does not.

### Configuration and result types

There is no simulation class hierarchy in this repository. The design is plain config structs, a `std::variant` of CECCO code types, and template free functions. The diagram below therefore shows composition, not inheritance.

`BERConfigs` is the one object that crosses the JS/Wasm boundary. `comps` holds the two component codes for `Prod` / `Concat`. `DecConfig.isSim = false` selects the closed-form / Bhattacharyya path instead of Monte-Carlo simulation.

```mermaid
classDiagram
    class BERConfigs {
        +SimConfig sim
        +CodeConfig code
        +DecConfig dec
        +CodeConfig[] comps
    }
    class SimConfig {
        +uint64_t errorWordsGoal
        +uint64_t maxTotalWords
        +uint32_t seed
        +bool isInfoOnly
        +double startEbNO
        +double stopEbNO
        +double stepEbNO
        +double stopPx
        +double stepPx
    }
    class CodeConfig {
        +string type
        +bool isDual
        +bool isSys
        +unsigned op
        +int param
        +int order
        +int alpha
        +int beta
        +string matType
        +string matrix
        +string locator
        +string multiplier
        +string octal
        +size_t[] pos
        +string vec
    }
    class DecConfig {
        +int channel
        +int type
        +bool isSim
        +LC_OS_Dec lc_osd
        +GSA_LDec GSA
        +KVA_LDec KVA
    }
    class LC_OS_Dec {
        +int delta
        +int ellMax
    }
    class GSA_LDec {
        +int mul
        +int size
    }
    class KVA_LDec {
        +int strength
        +int size
    }
    class SimRes {
        +string infoMsg
        +size_t n
        +size_t k
        +int lenPerr
        +Perr[] perr
        +double[] EbNO_const
        +double[] peVals
    }
    class Perr {
        +double px
        +double[] bitErr
        +double[] wordErr
        +double[] wordFail
    }
    class SimCounter {
        +uint64_t errorBits
        +uint64_t totalBits
        +uint64_t errorWords
        +uint64_t failureWords
        +uint64_t totalWords
    }
    class SupportedCodes {
        <<variant>>
        +RepetitionCode
        +HammingCode
        +RSCode
        +GRSCode
        +LinearCode
        +ConvolutionalCode
    }
    class LinearCode {
        <<CECCO library>>
        +get_n() size_t
        +get_k() size_t
        +enc(u) Vector
        +encinv(c) Vector
        +dec_ML(r) Vector
        +dec_BD(r) Vector
        +get_dual() Code
    }
    BERConfigs *-- SimConfig
    BERConfigs *-- CodeConfig
    BERConfigs *-- DecConfig
    BERConfigs *-- CodeConfig : comps
    DecConfig *-- LC_OS_Dec
    DecConfig *-- GSA_LDec
    DecConfig *-- KVA_LDec
    SimRes *-- Perr
    getBERData ..> BERConfigs : takes
    getBERData ..> SimRes : returns
    getBERData ..> SupportedCodes : visits
    SupportedCodes ..> LinearCode : alternatives are CECCO code types
    note for SupportedCodes "std::variant over CECCO code types. Full list is gated by FIELD_ID and EXTEND_FIELD in codes/construct.hpp; not every code exists for every field."
    note for LinearCode "CECCO library (cecco.hpp), not in this repo. Only the methods used by codes/sims.hpp are listed."
```

- `SimConfig` holds the stop goals (`errorWordsGoal`, `maxTotalWords`), the seed, `isInfoOnly`, and the Eb/N0 and erasure-probability sweeps.
- `CodeConfig.type` selects the code family. The meaning of `param` depends on `type` (see the table below). `pos` is used for puncturing / shortening positions.
- `DecConfig.channel` is `HARD` or `SOFT`, `type` is the `DecType`, and the nested `LC_OS_Dec`, `GSA_LDec` and `KVA_LDec` structs carry the list-decoder parameters.
- `SimRes<double>` is what `getBERData` returns: one `Perr` row per erasure probability, with bit, word and failure error rates per Eb/N0 point.

### How a code is built from a config

`getCode()` in `codes/construct.hpp` builds a code from a `CodeConfig` in this order: `getType()` → optional `getDual()` → `getStandard()` → `getMod()`. `SupportedCodes` is a `std::variant` over CECCO code types, dispatched with `std::visit` in `getBERData()` in `codes/sims.hpp`.

| `CodeConfig.type` | CECCO class | `param` means |
|---|---|---|
| `Rep` | `RepetitionCode` | n |
| `SPC` | `SingleParityCheckCode` | n |
| `Ham` | `HammingCode` | s |
| `Sim` | `SimplexCode` | s |
| `Lin` | `LinearCode` | — |
| `Gol` | `GolayCode` | — |
| `RM` | `RMCode` | m |
| `RS` | `RSCode` | k |
| `GRS` | `GRSCode` | k |
| `Alt` | `AlternantCode` | delta |
| `BCH` | `BCHCode` | delta |
| `Gop` | `GoppaCode` | delta |
| `CC` | `ConvolutionalCode` | L |
| `Prod` | product of two component codes | iterations |
| `Concat` | concatenated outer + inner code | — |

`OpType` drives `getMod()`: `EXTEND`, `UNEXTEND`, `AUGMENT`, `UNAUGMENT`, `LENGTHEN`, `UNLENGTHEN`, `PUNCTURE`, `EXPURGATE`, `SHORTEN` (plus `IDLE`). `isDual` selects the dual code, `isSys` selects the standard (systematic) form. `matType` is `"G"` or `"H"` for a `LinearCode` built from a `matrix` string; `octal` configures a convolutional code.

Only the three functions in `app_bind.cpp` are exposed to JavaScript: `getBERData(BERConfigs)`, `get_irr_poly_coe(deg)` and `get_lut_table(op)`. `get_irr_poly_coe` is registered only when `EXTEND_FIELD` is 0. No C++ class is exposed to JS — only these plain structs and three functions.

### Server and client boundary

```mermaid
classDiagram
    class BrowserUI {
        +home.html
        +home.js
        +home-config.js
    }
    class SimWorker {
        <<Web Worker: home-services.js>>
        +loadWasm(Config)
        +onmessage RUN_EVENT
        +onmessage GEN_INFO_EVENT
        +onmessage POLY_CALC_EVENT
        +onmessage LUT_TABLE_EXP_EVENT
    }
    class WasmModule {
        <<Emscripten: createModule>>
        +getBERData(BERConfigs) SimRes
        +get_irr_poly_coe(deg) string
        +get_lut_table(op) double[]
    }
    class ExpressServer {
        <<server.js, port 3000>>
        +POST /wasm
        +GET /wasm/:id
        +makeJobId() SHA1
    }
    class WasmQueue {
        <<BullMQ: wasm-queue>>
        +add(compile, rx)
        +getJob(jobId)
    }
    class WasmWorker {
        <<BullMQ Worker, concurrency 5>>
        +emccCompilation(rx)
    }
    class Compiler {
        <<make wasm>>
        +em++ app_bind.cpp
        +module.js + module.wasm
    }
    BrowserUI --> SimWorker : postMessage
    SimWorker --> ExpressServer : POST /wasm, GET /wasm/:id
    SimWorker --> WasmModule : getBERData(BERConfigs)
    ExpressServer --> WasmQueue : enqueue compile job
    WasmQueue --> WasmWorker : job
    WasmWorker --> Compiler : make wasm
    Compiler --> ExpressServer : output/wasm/finiteField_*/polyVector_*/module.js
    ExpressServer --> SimWorker : module.js
    note for ExpressServer "Job id = SHA1(fieldVal|polyVec). Cache hit only if the module file still exists on disk; MAX_WAITING = 10, otherwise HTTP 429."
    note for WasmModule "Only three functions cross the boundary. Field and polynomial are baked in at compile time via -DFIELD_ID, -DEXTEND_FIELD, -DPOLY_VEC."
```

Job lifecycle: the browser POSTs `{ fieldVal, polyVec, extFieldVal }` to `/wasm`. The server computes `SHA1(fieldVal|polyVec)` as the job id and checks BullMQ: a completed job whose module file still exists on disk under `output/wasm/finiteField_<...>/polyVector_<...>/module.js` is a cache hit. Otherwise it enqueues a compile job (at most 10 waiting, otherwise HTTP 429 with `Retry-After: 30`). Workers compile with `em++` (`-O3 -std=c++20`, `MODULARIZE=1`, `EXPORT_NAME="createModule"`, `INITIAL_MEMORY=64MB`, `ALLOW_MEMORY_GROWTH=1`). The worker polls `GET /wasm/:jobId` every 1 s, with a 10-minute timeout, then instantiates the module with `locateFile` pointing at the same output directory.

### The simulation loop

`getSimData()` runs one Monte-Carlo simulation per (erasure probability, Eb/N0) point: seed the RNG, draw a random information word `u`, encode it with `code.enc(u)`, pass it through the channel, decode it, recover `u_hat` with `code.encinv(c_hat)`, and count bit, word and failure errors in `SimCounter`. It repeats until `errorWords + failureWords` reaches `errorWordsGoal` or `totalWords` reaches `maxTotalWords`.

The channel is a combined "super channel": `pe` is derived from `EbNO_sup = EbNO_const - 10·log10(n) + 10·log10(k)` via `AWGN(EbNO_sup)`, and combined with the erasure probability `px`. The hard channel is `SDMEC(pe, px)`; the soft channel is `BI_AWGN` with an `LLRCalculator`, and is binary-only in the current code — for `FIELD_ID != 2` it returns an empty result.

Two special cases: `Prod` requires exactly two `comps`, both over the main field, hard channel only, and simulates a product code. `Concat` (only when `EXTEND_FIELD` is 1) uses `comps[0]` as the outer code over `F` and `comps[1]` as the inner code over `SUB`, with inner ML/BD decoding and outer GMD decoding using reliability weights. If `DecConfig.isSim` is false, `calcDataPoints()` is used instead: ML uses the Bhattacharyya bound and BD uses a closed-form word-error probability.

## Features

### Field information

- Generation of a polynomial vector from a given polynomial degree
- Generation of the lookup table (LUT) for a given finite field

### Codes and decoders

- Linear block code families: Repetition, Hamming, Golay, RM, BCH, RS/GRS, Alternant, Goppa codes
- **Product codes** and **concatenated codes** built from component codes
- Linear convolutional codes
- Linear code decoders: ML/BD, s/s-MAP, Recursive, LC-OS, Belief-Propagation, Patterson decoding
- Some other list decoders: GSA, KVA, Viterbi list decoding


### Channel and error evaluation

- A combined "super channel": the error probability p_e is derived from a given **Eb/N0** range and combined with an erasure probability p_x
- Error metrics: **symbol error rate** (bit error rate for binary codes), **word error rate** and **decoding failure rate**
- Interactive plots of the error curves

### Export and import

- Export of configurations and results, and import to restore them later

## Acknowledgments

The C++ library [CECCO](https://cecco.senger.eu) is developed by [PD Dr.-Ing. Christian Senger](https://www.inue.uni-stuttgart.de/institute/team/Senger/) and provides the finite-field, code and decoder implementations used in this project.

## Project context
Master's thesis, Electrical Engineering and Information Technology, University of Stuttgart / Vietnamese-German University
