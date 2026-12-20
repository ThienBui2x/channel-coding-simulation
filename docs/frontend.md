# Frontend implementation

The frontend is written in JavaScript and runs entirely in the user's browser. It loads the WebAssembly module compiled for the chosen field, sends the simulation configuration to it, and plots the results. This page follows the frontend chapter of the thesis report.

## Wasm module loading and usage

Loading a module runs in three steps, in the `loadWasm` function:

1. `createWasmJob` sends the request to the server and returns the job id.
2. `waitForWasmJob` polls until the job is finished and returns the JS code of the module.
3. `instantiateWasm` turns that code into a usable Wasm module.

Since the module is always compiled for the base field, `createWasmJob` derives the field value from the extension field value and the polynomial degree. Polling stops with an error when the compilation fails or does not finish within a timeout.

The factory function is called `createModule` — the name comes from the Emscripten flags (see [Backend](backend.md#working-principle-the-emscripten-compile-flags)). The JS code is evaluated to obtain this factory function, and the runtime hook `locateFile` makes the loader fetch `module.wasm` from the module's output directory instead of its own location. The output of the C++ simulation (`cout` and `cerr`) is redirected to the log function `postLog`, which forwards it to the frontend log.

The object returned by `loadWasm` is named `Module`, and it is the entry point for calling the Embind functions. The simulation configuration is built in plain JS, which cannot directly create Embind C++ structures, so the JS arrays (for example `pos` and `comps`) are converted into C++ vectors using `Module.VectorSizet()` and `Module.VectorCodeConfig()` before being passed to `Module.getSERData`. The returned data is in C++ form, which JS cannot parse directly, so it is converted back into plain arrays and stored for plotting.

## Home interface and features

The interface divides into two primary panels. The left panel collects the input parameters and controls the simulation, while the right panel shows the results by plotting error curves and showing code information.

- **Field information** — generation of a polynomial vector from a given polynomial degree, and generation of the lookup table (LUT) for a given finite field.
- **Simulation information** — the simulation settings (Eb/N0 range, erasure probability, stop goals, seed) and the run controls.
- **Code information** — the selected code family and its parameters, the decoder and the channel, with the code's length, dimension and properties once it is built.
- **Decoding information** — the decoder settings, including the list-decoder parameters.
- **Plots** — the error curves for the simulation, with an erasure slider, an uncoded reference curve and the Shannon limit.

## Web Worker workflow

The simulation runs in a Web Worker (`home-services.js`), so long simulations keep the interface responsive. The worker handles the run event, the code-information event, the polynomial-calculation event and the LUT-table event, and posts the results back to the interface as they arrive.

## Data parsing, processing and caching

Simulation results are parsed from the C++ structures into plain JS arrays, processed into the per-point error rates, and stored in a cache. A duplication check on both sides prevents existing files and simulation results from being overwritten or generated multiple times, so a configuration that has already been run is served from the cache instead of being simulated again.

## Data visualisation

The simulation results are plotted using Plotly. Each plot shows the error curves over the Eb/N0 range, with one curve per erasure probability, selected with the erasure slider. An uncoded reference curve and the Shannon limit are plotted alongside for comparison. Configurations and results can be exported, and imported again later to restore them.

The interface has been tested in Opera, Firefox and Chrome.
