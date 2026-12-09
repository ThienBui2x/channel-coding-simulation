# Code construction and LUT tables

This page shows what code construction and the lookup tables (LUTs) look like in this project: how a code is built from a configuration, a sample LUT table, and a standalone code-construction example. It follows the backend chapter and the appendix of the thesis report.

## How a code is built from a configuration

The single entry point is `getCode()` in `codes/construct.hpp`, which builds a code from a `CodeConfig` in this order: `getType()` → optional `getDual()` → `getStandard()` → `getMod()`.

`getType()` selects the code family. Because the family is only chosen at runtime by the user, all code families share one common type: `SupportedCodes` is a `std::variant` over the CECCO code types, and a single call with `std::visit` applies the same operation to whichever code is stored. Not every code exists for every field — preprocessor switches restrict the alternatives to the codes that are valid for the given field, so only valid code types are constructed at compile time.

```cpp
using SupportedCodes = std::variant<
    RepetitionCode<F>, SingleParityCheckCode<F>,
    HammingCode<F>, SimplexCode<F>,
#if ((FIELD_ID==2 || FIELD_ID==3))
    GolayCode<SUB>,
#endif
#if (!EXTEND_FIELD && FIELD_ID==2)
    RMCode,
#endif
#if (FIELD_ID==2)
    ConvolutionalCode<SUB>,
#endif
#if EXTEND_FIELD
    BCHCode<RSCode<F>>, AlternantCode<GRSCode<F>>, GoppaCode<F>,
    LinearCode<SUB>,
    RepetitionCode<SUB>, SingleParityCheckCode<SUB>,
    HammingCode<SUB>, SimplexCode<SUB>,
#endif
    RSCode<F>, GRSCode<F>,
    LinearCode<F>,
    ExtendedCode<F, LinearCode<F>>,
    AugmentedCode<F, LinearCode<F>>,
    ExtendedCode<F, AugmentedCode<F, LinearCode<F>>>
>;
```

`getDual()` returns the dual code, `getStandard()` returns the equivalent code in standard (systematic) form, and `getMod()` applies the modification selected by `CodeConfig.op`: `EXTEND`, `UNEXTEND`, `AUGMENT`, `UNAUGMENT`, `LENGTHEN`, `UNLENGTHEN`, `PUNCTURE`, `EXPURGATE`, `SHORTEN` (plus `IDLE`). The un-operations need the exact code type, because an upcast would lose the information they invert; all other operations act on the `LinearCode<F>` view of the code.

Which codes are available for a given field, and which transformations they support:

| Code | Fields | Std-form | Duality | Mod |
|---|---|---|---|---|
| Lin | All | ✓ | ✓ | ✓ |
| Rep | All | ✓ | ✓ | ✓ |
| SPC | All | ✓ | ✓ | ✓ |
| Ham | All | ✓ | ✓ | ✓ |
| Sim | All | ✓ | ✓ | ✓ |
| RM | q = 2 | — | — | ✓ |
| BCH | GF(q^m) | — | — | ✓ |
| RS | All | ✓ | — | ✓ |
| GRS | All | ✓ | ✓ | ✓ |
| Alt | GF(q^m) | — | — | ✓ |
| Gop | GF(q^m) | — | — | ✓ |
| Gol | q in {2, 3} | ✓ | — | ✓ |
| CC | q = 2 | — | — | ✓ |

The full type-to-code mapping, including what `CodeConfig.param` means for each family, is in [Backend](backend.md#how-a-code-is-built-from-a-config).

## LUT table sample

Finite-field arithmetic in CECCO can use lookup tables. The browser can request a table with `get_lut_table(op)`, and the polynomial coefficients with `get_irr_poly_coe(deg)` — the latter is only registered when `EXTEND_FIELD` is 0. Below is the sample LUT table for the binary field, taken from the report appendix. Each table is stored row by row: `add_lut[0]` and `add_lut[1]` are the first row, `add_lut[2]` and `add_lut[3]` the second, and so on.

```
	/* ########### ADD LUT ########## */
	/* ----------- row[0] ----------- */
	add_lut[0] = 1'd0;
	add_lut[1] = 1'd1;
	/* ----------- row[1] ----------- */
	add_lut[2] = 1'd1;
	add_lut[3] = 1'd0;

	/* ########### SUB LUT ########## */
	/* ----------- row[0] ----------- */
	sub_lut[0] = 1'd0;
	sub_lut[1] = 1'd1;
	/* ----------- row[1] ----------- */
	sub_lut[2] = 1'd1;
	sub_lut[3] = 1'd0;

	/* ########### MUL LUT ########## */
	/* ----------- row[0] ----------- */
	mul_lut[0] = 1'd0;
	mul_lut[1] = 1'd0;
	/* ----------- row[1] ----------- */
	mul_lut[2] = 1'd0;
	mul_lut[3] = 1'd1;

	/* ########### DIV LUT ########## */
	/* ----------- row[0] ----------- */
	div_lut[0] = 1'd0;
	div_lut[1] = 1'd0;
	/* ----------- row[1] ----------- */
	div_lut[2] = 1'd0;
	div_lut[3] = 1'd1;
```

For the binary field, addition and subtraction are the same table (bitwise XOR), and multiplication and division agree except for division by zero. Larger fields have larger tables, generated the same way.

## Code-construction example

The example below is the standalone code-construction download from the report appendix: a convolutional code with generator polynomials (31₈, 33₈), built with the CECCO library, sending a random message through a soft-input AWGN channel and decoding it.

```cpp
#include "cecco.hpp"

using namespace CECCO;

using F = Fp<2>;

int main() {
	const std::initializer_list<unsigned> G_cc = {31,33}
	ConvolutionalCode<F> C(G_cc, 3, termination_t::zero_terminated);
	const size_t n = C.get_n();
	const size_t k = C.get_k();

	Enc enc(RepC);
	Dec dec(RepC, method_t::ML_soft);
	Encinv encinv(RepC);

	/* Eb per msg symbol (Eb constituent) - in dB */
	double EbN0dB = 4.0;
	/* Eb per msg symbol (Eb super channel) - in dB */
	EbN0dB = EbN0dB - 10 * log10(n) + 10 * log10(k);

	auto u = Vector <F>(k).randomize();
	std::cout << "Random message:    u = " << u << std::endl;
	Vector<F> u_hat;

	BI_AWGN bi_awgn(EbN0dB);
	LLRCalculator<F> LLRs(bi_awgn);

	u >> enc >> bi_awgn >> LLRs >> dec >> encinv >> u_hat;

	std::cout << "Message estimated: u_hat = " << u_hat << std::endl;

	return 0;
}
```

The message is encoded, passed through the soft-input AWGN channel, converted to log-likelihood ratios, decoded, and the estimate is recovered — the same encode → channel → decode → compare pipeline the simulation loop in [Backend](backend.md#the-simulation-loop) runs for every Monte-Carlo point.
