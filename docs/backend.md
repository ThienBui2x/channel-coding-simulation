# Backend implementation

The backend is a JavaScript server that acts as a **compile service**: it builds a WebAssembly module for the requested finite field and polynomial on demand, caches the result, and serves it to the browser, where all simulations run. The simulation core is the [CECCO](https://cecco.senger.eu) C++ library, compiled to WebAssembly with Emscripten.

This page follows the backend chapter of the thesis report. The overall flow is shown in the sequence diagram in the [README](../README.md#design).

## Working principle: the Emscripten compile flags

Each `.wasm` binary is built from `app_bind.cpp` with `em++`, using the flags in the `Makefile` (`make wasm`). The flags fall into three groups: what is fixed at compile time, how the code is optimised and linked, and how the module behaves in the browser.

### Compile-time defines

These `-D` defines are passed by the server to `make wasm` for every new configuration, and they are baked into the resulting binary:

- `-DFIELD_ID=<fieldVal>` — the base field characteristic, restricted to prime numbers. It fixes the prime field `SUB = Fp<FIELD_ID>`.
- `-DEXTEND_FIELD=<0|1>` — `0` if the polynomial degree is 1, `1` otherwise. When it is 1, the main field is the extension field `F = Ext<SUB, POLY_VEC>`; otherwise `F` is `SUB` (see `commons.hpp`).
- `-DPOLY_VEC=std::array{...}` — the coefficients of the irreducible polynomial of the extension field, stored as a `std::array`.

Because these three values are fixed at compile time, a new field or polynomial needs a new compile — and a new binary. Everything else is chosen at runtime inside an already-compiled module (see [What is compiled, and what is runtime?](#what-is-compiled-and-what-is-runtime)).

### Optimisation and language flags

- `-O3 -std=c++20` — the native C++ compile flags from the `Makefile`: optimisation level 3 and the C++20 standard. CECCO is compiled on demand — only the parts required by the requested simulation, not the whole library — which keeps compilation time short and the binary small.
- `-fwasm-exceptions` — uses native WebAssembly exceptions, so that `throw` in the library, for example for decoding failures, works in the browser.
- `-s DEFAULT_TO_CXX=1` — links the code as C++.
- `-lembind` — provides the runtime for the C++/JS bindings (Embind), which is how the three functions in [Functions exposed to JavaScript](#functions-exposed-to-javascript) are called from the browser.

### Module shape and memory

- `-s WASM=1` — generates the binary `.wasm` file and its JS glue loader `.js`.
- `-s MODULARIZE=1` and `-s EXPORT_NAME="createModule"` — wrap the module in a factory function, so that several instances can be created. The frontend calls `createModule` after evaluating the loader.
- `-s INITIAL_MEMORY=64MB` and `-s ALLOW_MEMORY_GROWTH=1` — the default memory of 16 MB is too small for the simulation, so the memory starts at 64 MB and may grow if needed. The value documented here is the one set by the `Makefile`, which is the actual build; the thesis report text mentions a different figure, and that difference is still an open question for review.
- `-s ASSERTIONS=2` — enables runtime checks and error messages.
- `-s ENVIRONMENT=web,worker` — restricts the module to the browser and to Web Workers, in which the simulation runs, so that the user interface stays responsive.

The build command in the `Makefile` is:

```
em++ app_bind.cpp $(EM_FLAGS) -o output/module.js
```

with `EM_FLAGS` holding all of the flags above plus the include paths for the CECCO headers and the project sources.

## What is compiled, and what is runtime?

`FIELD_ID`, `EXTEND_FIELD` and `POLY_VEC` are `-D` defines fixed for each `.wasm` binary: they are passed by `server.js` to `make wasm` as `-DFIELD_ID=<fieldVal> -DEXTEND_FIELD=<0|1> -DPOLY_VEC=std::array{...}`. `SUB` is always `Fp<FIELD_ID>`; `F` is `Ext<SUB, POLY_VEC>` when `EXTEND_FIELD` is 1, otherwise `F` is `SUB` (see `commons.hpp`).

Everything in `SERConfigs` — the simulation settings, the code, and the decoder — is chosen at runtime inside an already-compiled module. That is why a new field or polynomial needs a new compile, but a new code, decoder, or Eb/N0 range does not.

## Configuration and result types

There is no simulation class hierarchy in this repository. The design is plain config structs, a `std::variant` of CECCO code types, and template free functions. The diagram below therefore shows composition, not inheritance.

`SERConfigs` is the one object that crosses the JS/Wasm boundary. `comps` holds the two component codes for `Prod` / `Concat`. `DecConfig.isSim = false` selects the closed-form / Bhattacharyya path instead of Monte-Carlo simulation.

```mermaid
classDiagram
    class SERConfigs {
        +SimConfig sim
        +CodeConfig code
        +DecConfig dec
        +CodeConfig[] comps
    }
    class SimConfig {
        +uint32_t errorWordsGoal
        +uint32_t maxTotalWords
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
        +uint32_t errorBits
        +uint32_t totalBits
        +uint32_t errorWords
        +uint32_t failureWords
        +uint32_t totalWords
    }
    class SupportedCodes {
        <<variant>>
        +RepetitionCode
        +SPCCode
        +HammingCode
        +SimplexCode
        +RMCode
        +BCHCode
        +RSCode
        +GRSCode
        +AlternantCode
        +GoppaCode
        +GolayCode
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
    SERConfigs *-- SimConfig
    SERConfigs *-- CodeConfig
    SERConfigs *-- DecConfig
    SERConfigs *-- CodeConfig : comps
    DecConfig *-- LC_OS_Dec
    DecConfig *-- GSA_LDec
    DecConfig *-- KVA_LDec
    SimRes *-- Perr
    getSERData ..> SERConfigs : takes
    getSERData ..> SimRes : returns
    getSERData ..> SupportedCodes : visits
    SupportedCodes ..> LinearCode : alternatives are CECCO code types
    note for SupportedCodes "std::variant over CECCO code types. Full list is gated by FIELD_ID and EXTEND_FIELD in codes/construct.hpp; not every code exists for every field."
    note for LinearCode "CECCO library (cecco.hpp), not in this repo. Only the methods used by codes/sims.hpp are listed."
```

- `SimConfig` holds the stop goals (`errorWordsGoal`, `maxTotalWords`), the seed, `isInfoOnly`, and the Eb/N0 and erasure-probability sweeps.
- `CodeConfig.type` selects the code family. The meaning of `param` depends on `type` (see the table below). `pos` is used for puncturing / shortening positions.
- `DecConfig.channel` is `HARD` or `SOFT`, `type` is the `DecType`, and the nested `LC_OS_Dec`, `GSA_LDec` and `KVA_LDec` structs carry the list-decoder parameters.
- `SimRes<double>` is what `getSERData` returns: one `Perr` row per erasure probability, with bit, word and failure error rates per Eb/N0 point.

## How a code is built from a config

`getCode()` in `codes/construct.hpp` builds a code from a `CodeConfig` in this order: `getType()` → optional `getDual()` → `getStandard()` → `getMod()`. `SupportedCodes` is a `std::variant` over CECCO code types, dispatched with `std::visit` in `getSERData()` in `codes/sims.hpp`.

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

A worked example of the construction — the `SupportedCodes` variant, the `getType` / `getStandard` / `getMod` functions and a sample lookup table — is in [Code construction and LUT tables](code-construction-and-lut.md).

## Functions exposed to JavaScript

Only the three functions in `app_bind.cpp` are exposed to JavaScript: `getSERData(SERConfigs)`, `get_irr_poly_coe(deg)` and `get_lut_table(op)`. `get_irr_poly_coe` is registered only when `EXTEND_FIELD` is 0. No C++ class is exposed to JS — only these plain structs and three functions.

## The simulation loop

`getSimData()` runs one Monte-Carlo simulation per (erasure probability, Eb/N0) point: seed the RNG, draw a random information word `u`, encode it with `code.enc(u)`, pass it through the channel, decode it, recover `u_hat` with `code.encinv(c_hat)`, and count bit, word and failure errors in `SimCounter`. It repeats until `errorWords + failureWords` reaches `errorWordsGoal` or `totalWords` reaches `maxTotalWords`.

The channel is a combined "super channel": `pe` is derived from `EbNO_sup = EbNO_const - 10·log10(n) + 10·log10(k)` via `AWGN(EbNO_sup)`, and combined with the erasure probability `px`. The hard channel is `SDMEC(pe, px)`; the soft channel is `BI_AWGN` with an `LLRCalculator`, and is binary-only in the current code — for `FIELD_ID != 2` it returns an empty result.

Two special cases: `Prod` requires exactly two `comps`, both over the main field, hard channel only, and simulates a product code. `Concat` (only when `EXTEND_FIELD` is 1) uses `comps[0]` as the outer code over `F` and `comps[1]` as the inner code over `SUB`, with inner ML/BD decoding and outer GMD decoding using reliability weights. If `DecConfig.isSim` is false, `calcDataPoints()` is used instead: ML uses the Bhattacharyya bound and BD uses a closed-form word-error probability.
