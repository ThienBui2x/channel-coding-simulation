
# CECCO Web Simulation
A web-based simulation environment for **linear codes and channel coding schemes**. Code parameters are configured in the browser, a server compiles the matching WebAssembly module from the CECCO C++ library, and the Monte Carlo simulation runs **entirely in the user's browser**, with no installation required.

**Live demo:** [CECCO WEB SIMULATION](http://hopon.inue.science:3000) (required internal network connection of University Stuttgart)

## Why WebAssembly?

The simulation core is high-performance C++. Compiling it to WebAssembly lets users run it at near-native speed in any modern browser. Because finite fields and polynomials are fixed at compile time in this design, every new configuration needs its own `.wasm` binary. The server therefore acts as a **compile service**, while all simulations run on the client.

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
