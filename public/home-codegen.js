/* No imports: this module is pure so Node (test/code_generation/generate.mjs)
 * can import generateCppCode(cfg) directly. The browser passes its live
 * Config/UI through exportCppCode(config, ui) below. */

/* "1_1_0_0_1" -> "std::array{1,1,0,0,1}" (was home-utils.js toCppArray). */
function toCppArray(vecStr) {
    if (vecStr === "0") return vecStr;
    return `std::array{${String(vecStr).split("_").filter(Boolean).join(",")}}`;
}

/* ==================================================================================
 * home-codegen.js - "Download Code Construction"
 *
 * Generates a stand-alone C++ program reproducing the selected configuration.
 * The generated code deliberately mirrors the backend (codes/construct.hpp +
 * codes/sims.hpp): codes are built with the same constructors and decoding calls
 * the member functions code.enc / code.dec_* / code.encinv directly, so decoder
 * parameters (BP iterations, LC-OS delta/ell_max, GSA/KVA list parameters,
 * product iterations) are carried into the download. Single codes prefer the
 * chain pipeline Enc/Dec/Encinv (confirmed by Thiên 2026-12-17): Dec has
 * parameter setters set_bp_max_iterations / set_osd_order /
 * set_lc_osd_delta / set_lc_osd_ell_max, so UI parameters are set on Dec
 * instead of direct dec_BP/dec_LC_OSD calls. method_t names from the old
 * template: ML, BD, recursive, ML_soft, ssMAP, BP, LC_OSD. Explicit calls
 * remain where a chain cannot work: Patterson (confirmed by Thiên
 * 2026-12-17: no method_t, only Vector<SUB> dec_Patterson(const
 * Vector<SUB>&) on the Goppa code - which also confirms BCH/Alt/Gop symbols
 * over SUB; Thiên approved a lambda processor stage, so the one-line chain
 * u >> enc >> channel >> dec_patterson >> encinv >> u_hat is used), ssMAP
 * (backend decodeSoft takes the first k symbols of dec_ssMAP output as
 * u_hat, assuming standard form - no Encinv stage), and Prod/Concat
 * (matrix/blockwise).
 *
 * List decoders (GSA/KVA) chain through CECCO Dec_list + ListProcessor
 * (confirmed by Thiên 2026-12-17, like his decodedHard()):
 * Enc enc(C); Dec_list dec_list(C, list_method_t::GSA/KVA) plus setters
 * set_gsa_multiplicity/set_gsa_list_size resp.
 * set_kva_strength/set_kva_list_size with the UI values; ListProcessor lp
 * (pick_first default, throws decoding_failure on an empty list);
 * Encinv encinv(C); u >> enc >> channel/LLRs >> dec_list >> lp >> encinv
 * >> u_hat. This mirrors backend sims.hpp decodeHard/decodeSoft, where
 * ListProcessor lp reduces code.dec_GSA_list/dec_KVA_list output and an
 * empty list is counted as decoding failure. Channel stages likewise
 * mirror sims.hpp: hard SDMEC<T>(ps, px); soft exactly backend
 * channelSoft<T> without its #if FIELD_ID==2 guard (parseToConfig already
 * asserts soft decoding only for fields 2^m): BI_AWGN + LLRCalculator<T>,
 * Fp<2> directly LLRs(bi_awgn(c)), extension symbols first expanded with
 * Matrix<Fp<2>> M = c.template as_matrix<Fp<2>>() (no DEMUX wrapper for
 * as_matrix), then LLRs(bi_awgn(M)).
 *
 * Vector<T> is built sized + set_component; Matrix<T> uses an initializer
 * list, rows on separate lines (verified compiling 2026-12-18, LinCode).
 * The only
 * initializer-list option is ConvolutionalCode (octal generator polynomials,
 * e.g. ConvolutionalCode<F2>({05, 07}, L, termination_t::zero_terminated)).
 *
 * Hard channel is SDMEC<T>(ps, px) (confirmed by Thiên 2026-12-17): px = 0
 * is the plain SDMC. If erasure support is enabled in the UI, the download
 * defines CECCO_ERASURE_SUPPORT at the very top (before cecco.hpp) and fixes
 * px = 0.01, just like EbN0dB_const = 4.0; otherwise px = 0.0, no define.
 *
 * Concatenated GMD follows Thiên's CECCO example (2026-12-17) as far as the
 * concatenated structure allows: DEMUX<F, Fp<2>> expands the outer codeword,
 * BI_AWGN + LLRCalculator feed the inner decoder, and the outer stage is
 * hard decision r + Vector<double> reliabilities -> Co.dec_GMD(r, reliabilities)
 * inside try/catch (decoding_failure). The example's LLRCalculator<F>
 * per-symbol LLR matrix with tanh(best-vs-second) reliabilities applies when
 * the outer codeword itself goes over the channel; here the inner codeword
 * bits do, and the library has no SISO inner decoder to produce
 * per-outer-symbol LLRs, so reliabilities keep the backend value
 * n_i - dist (0 on inner decoding_failure) instead of inventing SISO output.
 * ================================================================================== */

const MOD_NAMES = ["Idle", "Extend", "Unextend", "Augment", "Unaugment",
                   "Lengthen", "Unlengthen", "Puncture", "Expurgate", "Shorten"];

/* Codes whose symbols live over the subfield SUB (prime field), not over F:
 * Gol/RM/CC exist only over SUB, BCH/Alt/Gop are subfield subcodes. */
const SUBFIELD_CODES = new Set(["Gol", "RM", "CC", "BCH", "Alt", "Gop"]);

/* Standard-form / dual availability per code (report chap2,
 * tab:code-properties; identical to frontend CODE_SPEC noStdForm/noDual
 * in home-config.js, which blocks these selections in the UI). The
 * generator re-checks so an imported/hand-edited config throws here
 * instead of emitting C++ calling a get_dual() /
 * get_equivalent_code_in_standard_form() the code does not support:
 *   std+dual: Lin Rep SPC Ham Sim GRS; std only: RS Gol;
 *   neither: RM BCH Alt Gop CC. (Modification: available for all.) */
const NO_STD_FORM = new Set(["RM", "BCH", "Alt", "Gop", "CC"]);
const NO_DUAL = new Set(["Gol", "RM", "RS", "BCH", "Alt", "Gop", "CC"]);

/* Pure entry point for Node/tests. cfg = { config, ui } where ui is plain
 * data: { extField: bool, channel: "hard"|"soft", decode: "ML_dec"|...,
 * erasure: bool }. config has the same shape as the browser Config. */
export function generateCppCode(cfg) {
    const ui = {
        extFieldBox: { checked: cfg.ui.extField === true },
        channelType: { value: cfg.ui.channel },
        decode: { value: cfg.ui.decode },
    };
    if (cfg.ui.erasure !== undefined) ui.erasureBox = { checked: cfg.ui.erasure === true };
    return buildCppCode(cfg.config, ui);
}

/* Browser entry point: live Config + DOM UI objects. */
export function exportCppCode(config, ui) {
    return buildCppCode(config, ui);
}

function buildCppCode(config, ui) {
    const compound = config.code.type === "Prod" || config.code.type === "Concat";
    const body = compound ? buildCompound(config, ui) : buildSingle(config, ui);
    /* CECCO_ERASURE_SUPPORT must be defined before cecco.hpp is included.
     * Needed when the generated SDMEC actually erases (px != 0), and always
     * for Concat: buildConcat emits Co.dec_GMD(...), which CECCO only
     * declares with erasure support enabled (found 2026-12-18 compiling
     * Concat_GMD.cpp: "no member named 'dec_GMD'"). */
    const erasureDefine = usesErasure(config, ui) || config.code.type === "Concat"
        ? "#define CECCO_ERASURE_SUPPORT\n" : "";
    return `${erasureDefine}#include "cecco.hpp"
#include <cmath>
#include <iostream>
#include <type_traits>
#include <vector>

using namespace CECCO;

${buildCppField(config, ui)}

int main() {
${body}
    return 0;
}
`;
}

/* ----------------------------------------------------------------------------------
 * Field
 * ---------------------------------------------------------------------------------- */
function fieldInfo(config, ui) {
    const ext = ui.extFieldBox.checked === true;
    const deg = ext ? config.poly.deg : 1;
    const base = ext ? Math.round(config.code.fieldVal ** (1 / deg))
                     : config.code.fieldVal;
    if (!Number.isInteger(base) || base ** deg !== config.code.fieldVal)
        throw new Error(`Code construction: field size ${config.code.fieldVal} ` +
                        `is not a ${deg}-th power of a prime field size`);
    return { ext, deg, base };
}

function buildCppField(config, ui) {
    const { ext, base } = fieldInfo(config, ui);
    if (!ext)
        return `using F = Fp<${base}>;\nusing SUB = F;`;
    return `using SUB = Fp<${base}>;\n` +
           `using F = Ext<SUB, ${toCppArray(config.poly.vec)}>;`;
}

/* Symbol field ("F" or "SUB") of a code configuration */
function symbolField(code) {
    return SUBFIELD_CODES.has(code.type) ? "SUB" : "F";
}

/* ----------------------------------------------------------------------------------
 * Code construction (mirrors getTypeImpl + getCode in codes/construct.hpp:
 * create, then dual, then standard form, then modification)
 * Returns C++ lines defining `const auto& <name>` plus its symbol field.
 * ---------------------------------------------------------------------------------- */
function buildCode(code, name, indent = "    ") {
    if (code.isDual && NO_DUAL.has(code.type))
        throw new Error(`Code construction: dual code is not available for ${code.type} ` +
                        `(report tab:code-properties / frontend CODE_SPEC)`);
    if (code.isSys && NO_STD_FORM.has(code.type))
        throw new Error(`Code construction: standard form is not available for ${code.type} ` +
                        `(report tab:code-properties / frontend CODE_SPEC)`);
    const T = symbolField(code);
    const lines = [];
    let cur = `${name}_base`;

    switch (code.type) {
        case "Rep": lines.push(`RepetitionCode<F> ${cur}(${int(code.paramVal, "param")});`); break;
        case "SPC": lines.push(`SingleParityCheckCode<F> ${cur}(${int(code.paramVal, "param")});`); break;
        case "Ham": lines.push(`HammingCode<F> ${cur}(${int(code.paramVal, "param")});`); break;
        case "Sim": lines.push(`SimplexCode<F> ${cur}(${int(code.paramVal, "param")});`); break;
        case "Gol": lines.push(`GolayCode<SUB> ${cur};`); break;
        case "RM":  lines.push(`RMCode ${cur}(${int(code.orderVal, "order")}, ${int(code.paramVal, "param")});`); break;
        case "RS":  lines.push(`RSCode<F> ${cur}(${int(code.alpha, "alpha")}, ${int(code.b, "b")}, ${int(code.paramVal, "param")});`); break;
        case "BCH": lines.push(`BCHCode<RSCode<F>> ${cur}(${int(code.alpha, "alpha")}, ${int(code.b, "b")}, ${int(code.paramVal, "param")});`); break;
        case "GRS":
            lines.push(...buildVector(`${name}_a`, "F", code.locator));
            lines.push(...buildVector(`${name}_d`, "F", code.multiplier));
            lines.push(`GRSCode<F> ${cur}(${name}_a, ${name}_d, ${int(code.paramVal, "param")});`);
            break;
        case "Alt":
            lines.push(...buildVector(`${name}_a`, "F", code.locator));
            lines.push(...buildVector(`${name}_d`, "F", code.multiplier));
            lines.push(`AlternantCode<GRSCode<F>> ${cur}(${name}_a, ${name}_d, ${int(code.paramVal, "param")});`);
            break;
        case "Gop":
            lines.push(...buildVector(`${name}_a`, "F", code.locator));
            lines.push(`GoppaCode<F> ${cur}(${name}_a, ${int(code.paramVal, "param")});`);
            break;
        case "CC": {
            /* Only ConvolutionalCode takes an initializer list: octal generator
             * polynomials, one row per input stream (UI: octal list + size L;
             * backend buildConvolutionalCode always zero-terminates, there is
             * no tailbitten option in the UI). Keep the octal notation with a
             * leading 0 so e.g. UI "13" stays 013, not decimal 13. */
            const rows = parseOctalRows(code.octalList);
            const lit = rows.length === 1
                ? `{${rows[0].join(", ")}}`
                : `{${rows.map(r => `{${r.join(", ")}}`).join(", ")}}`;
            lines.push(`ConvolutionalCode<SUB> ${cur}(${lit}, ${int(code.paramVal, "param")}, termination_t::zero_terminated);`);
            break;
        }
        case "Lin": {
            const rows = parseMatrixRows(code.matrix.value);
            const matName = code.matrix.type === "H" ? `${name}_H` : `${name}_G`;
            const n = rows[0].length, r = rows.length;
            lines.push(...buildMatrix(matName, "F", rows));
            lines.push(code.matrix.type === "H"
                ? `LinearCode<F> ${cur}(${n}, ${n - r}, ${matName});`
                : `LinearCode<F> ${cur}(${n}, ${r}, ${matName});`);
            break;
        }
        default:
            throw new Error(`Code construction: unsupported code type "${code.type}"`);
    }

    if (code.isDual) {
        lines.push(`auto ${name}_dual = ${cur}.get_dual();`);
        cur = `${name}_dual`;
    }
    if (code.isSys) {
        lines.push(`auto ${name}_sys = ${cur}.get_equivalent_code_in_standard_form();`);
        cur = `${name}_sys`;
    }
    const mod = modName(code.mod);
    if (mod !== "Idle") {
        lines.push(...buildMod(code, mod, cur, `${name}_mod`, T));
        cur = `${name}_mod`;
    }
    lines.push(`const auto& ${name} = ${cur};`);
    return { lines: lines.map(l => indent + l), field: T };
}

function buildMod(code, mod, cur, out, T) {
    const pos = (code.mod.pos ?? []).map(p => int(p, "mod position"));
    const vec = code.mod.vec ? `${out}_vec` : null;
    /* Inverse operations act on the exact code type (construct.hpp getMod) */
    if (mod === "Unextend")   return [`auto ${out} = unextend(${cur});`];
    if (mod === "Unaugment")  return [`auto ${out} = unaugment(${cur});`];
    if (mod === "Unlengthen") return [`auto ${out} = unlengthen(${cur});`];
    /* All other operations work on the LinearCode view of the code */
    const lines = [`const LinearCode<${T}>& ${out}_base = ${cur};`];
    if (vec) lines.push(...buildVector(vec, T, code.mod.vec));
    const need = (cond, what) => { if (!cond) throw new Error(`Code construction: ${mod} needs ${what}`); };
    switch (mod) {
        case "Extend":
            lines.push(vec === null ? `auto ${out} = extend(${out}_base);`
                                    : (need(pos.length >= 1, "a position"),
                                       `auto ${out} = extend(${out}_base, ${pos[0]}, ${vec});`));
            break;
        case "Augment":
            need(pos.length >= 1 && vec, "a position and a vector");
            lines.push(`auto ${out} = augment(${out}_base, ${pos[0]}, ${vec});`); break;
        case "Lengthen":
            need(pos.length >= 1 && vec, "a position and a vector");
            lines.push(`auto ${out} = lengthen(${out}_base, ${pos[0]}, ${vec});`); break;
        case "Puncture":
            need(pos.length >= 1, "a position");
            lines.push(`auto ${out} = puncture(${out}_base, ${pos[0]});`); break;
        case "Expurgate":
            need(pos.length >= 1, "a position");
            lines.push(`auto ${out} = expurgate(${out}_base, ${pos[0]});`); break;
        case "Shorten":
            need(pos.length >= 2, "two positions");
            lines.push(`auto ${out} = shorten(${out}_base, ${pos[0]}, ${pos[1]});`); break;
        default:
            throw new Error(`Code construction: unsupported modification "${mod}"`);
    }
    return lines;
}

function modName(mod) {
    if (!mod || mod.op === undefined || mod.op === null) return "Idle";
    if (typeof mod.op === "number") return MOD_NAMES[mod.op] ?? "Idle";
    return mod.op;
}

/* ----------------------------------------------------------------------------------
 * Decoder call (mirrors decodeHard / decodeSoft in codes/sims.hpp).
 * `code` = C++ code object, `input` = received word (hard) or LLRs (soft).
 * Returns lines assigning Vector<field> c_hat.
 * ---------------------------------------------------------------------------------- */
function buildDecode(config, ui, code, input, field, indent = "    ") {
    const dec = config.dec;
    const lines = [];
    const push = s => lines.push(indent + s);
    if (ui.channelType.value === "hard") {
        switch (ui.decode.value) {
            /* No Viterbi case: DEC_SPEC/UI has no Viterbi decoder (verified
             * 2026-12-17); CC uses the generic ML/BD/ssMAP/BP/LC-OS options,
             * mirroring decodeHard/decodeSoft in codes/sims.hpp. */
            case "ML_dec": push(`Vector<${field}> c_hat = ${code}.dec_ML(${input});`); break;
            case "BD_dec": push(`Vector<${field}> c_hat = ${code}.dec_BD(${input});`); break;
            case "RM_dec": push(`Vector<${field}> c_hat = ${code}.dec_recursive_EE(${input});`); break;
            case "GSA_list_dec":
                lines.push(...buildListDecode(code, input, field, "GSA",
                    [["set_gsa_multiplicity", int(dec.GSA.mul, "GSA multiplicity")],
                     ["set_gsa_list_size", int(dec.GSA.size, "GSA list size")]], indent));
                break;
            case "Pat_dec": push(`Vector<${field}> c_hat = ${code}.dec_Patterson(${input});`); break;
            default: throw new Error(`Code construction: unsupported hard-decision decoder "${ui.decode.value}"`);
        }
    } else if (ui.channelType.value === "soft") {
        switch (ui.decode.value) {
            case "ML_dec": push(`Vector<${field}> c_hat = ${code}.dec_ML_soft(${input});`); break;
            case "ss_MAP_dec":
                /* Backend decodeSoft: first k symbols are u_hat (standard
                 * form assumed), re-encoded to return c_hat. Single-code
                 * download takes u_hat directly instead (see buildSingle);
                 * this c_hat form is for Concat inner blocks. */
                push(`Vector<${field}> c_hat = ${code}.dec_ssMAP(${input});`);
                push(`c_hat = ${code}.enc(c_hat.get_subvector(0, ${code}.get_k()));`);
                break;
            case "BP_dec":
                push(`Vector<${field}> c_hat = ${code}.dec_BP(${input}, ${int(dec.param, "BP iteration max")});`);
                break;
            case "LC_OS_dec":
                push(`Vector<${field}> c_hat = ${code}.dec_LC_OSD(${input}, ${int(dec.LC_OS.delta, "LC-OS delta")}, ${int(dec.LC_OS.ellMax, "LC-OS ell_max")});`);
                break;
            case "KVA_list_dec":
                lines.push(...buildListDecode(code, input, field, "KVA",
                    [["set_kva_strength", int(dec.KVA.strength, "KVA strength")],
                     ["set_kva_list_size", int(dec.KVA.size, "KVA list size")]], indent));
                break;
            default: throw new Error(`Code construction: unsupported soft-decision decoder "${ui.decode.value}"`);
        }
    } else {
        throw new Error(`Code construction: please select a channel type first`);
    }
    return lines;
}

/* List decoder via Dec_list + parameter setters (UI values), reduced by
 * ListProcessor (pick_first default; throws decoding_failure on an empty
 * list) exactly like backend sims.hpp decodeHard/decodeSoft:
 * ListProcessor lp; c_hat = lp(code.dec_GSA_list/dec_KVA_list(...)).
 * Used explicitly for Prod/Concat rows/blocks; single codes chain
 * dec_list >> lp instead (see buildSingle). */
function buildListDecode(code, input, field, method, setters, indent) {
    const lines = [
        `Dec_list<${field}> dec_list(${code}, list_method_t::${method});`,
        ...setters.map(([setter, value]) => `dec_list.${setter}(${value});`),
        `ListProcessor lp;`,
        `Vector<${field}> c_hat = lp(dec_list(${input}));`,
    ];
    return lines.map(l => indent + l);
}

/* Erasure enabled in the UI? The checkbox is authoritative when present;
 * parseToConfig() (called before export) persists it as
 * Config.sim.stopPxVal != 0 (unchecked -> stopPxVal = 0), which is the
 * fallback for imported/mocked configs without a live UI. */
function erasureEnabled(config, ui) {
    if (typeof ui?.erasureBox?.checked === "boolean")
        return ui.erasureBox.checked;
    return Number(config.sim?.stopPxVal ?? 0) !== 0;
}

/* Only the hard SDMEC channel erases; soft BI-AWGN has no erasures
 * (the UI unchecks/disables the erasure box there). */
function usesErasure(config, ui) {
    return ui.channelType.value === "hard" && erasureEnabled(config, ui);
}

/* px line for SDMEC<T>(ps, px): fixed 0.01 if erasure is enabled in the UI
 * (like EbN0dB_const = 4.0), else 0.0 - SDMEC with px = 0 is the SDMC. */
function pxLine(config, ui, indent = "    ") {
    return usesErasure(config, ui)
        ? `${indent}double px = 0.01;  /* erasure probability, fixed example value (erasure enabled in the UI) */`
        : `${indent}double px = 0.0;  /* erasure probability (px = 0: SDMEC is the plain SDMC) */`;
}

/* Eb/N0 block shared by all variants. EbN0dB_const is the UI x-axis value;
 * the super-channel value compensates the code rate (as in sims.hpp). */
function ebN0Lines(indent = "    ") {
    return [
        `${indent}/* Eb per message symbol (constituent channel), in dB - as on the plot x-axis */`,
        `${indent}double EbN0dB_const = 4.0;`,
        `${indent}/* Eb per message symbol (super channel), in dB */`,
        `${indent}double EbN0dB_sup = EbN0dB_const - 10 * std::log10(n) + 10 * std::log10(k);`,
    ];
}


/* Chain-pipeline decoder for single codes: method_t name + Dec setters
 * carrying UI parameters, or null where explicit decoding is required
 * (GSA/KVA list - see listChainDecoder, Patterson, ssMAP). */
function chainDecoder(config, ui) {
    const dec = config.dec;
    if (ui.channelType.value === "hard") {
        switch (ui.decode.value) {
            case "ML_dec": return { method: "ML", setters: [] };
            case "BD_dec": return { method: "BD", setters: [] };
            case "RM_dec": return { method: "recursive", setters: [] };
            default: return null;
        }
    }
    if (ui.channelType.value === "soft") {
        switch (ui.decode.value) {
            case "ML_dec": return { method: "ML_soft", setters: [] };
            case "BP_dec": return { method: "BP",
                setters: [["set_bp_max_iterations", int(dec.param, "BP iteration max")]] };
            case "LC_OS_dec": return { method: "LC_OSD",
                setters: [["set_lc_osd_delta", int(dec.LC_OS.delta, "LC-OS delta")],
                          ["set_lc_osd_ell_max", int(dec.LC_OS.ellMax, "LC-OS ell_max")]] };
            default: return null;
        }
    }
    return null;
}

/* Chain-pipeline list decoder for single codes (GSA hard / KVA soft):
 * list_method_t name + Dec_list setters carrying UI parameters, or null.
 * The chain is u >> enc >> channel/LLRs >> dec_list >> lp >> encinv,
 * ListProcessor lp reducing the list (pick_first, empty = failure). */
function listChainDecoder(config, ui) {
    const dec = config.dec;
    if (ui.channelType.value === "hard" && ui.decode.value === "GSA_list_dec")
        return { method: "GSA",
            setters: [["set_gsa_multiplicity", int(dec.GSA.mul, "GSA multiplicity")],
                      ["set_gsa_list_size", int(dec.GSA.size, "GSA list size")]] };
    if (ui.channelType.value === "soft" && ui.decode.value === "KVA_list_dec")
        return { method: "KVA",
            setters: [["set_kva_strength", int(dec.KVA.strength, "KVA strength")],
                      ["set_kva_list_size", int(dec.KVA.size, "KVA list size")]] };
    return null;
}

/* ----------------------------------------------------------------------------------
 * Single code
 * ---------------------------------------------------------------------------------- */
function buildSingle(config, ui) {
    const { lines: codeLines, field: T } = buildCode(config.code, "C");
    const { deg, base } = fieldInfo(config, ui);
    const m = T === "F" ? deg : 1;   /* symbols per prime-field symbol */
    const chain = chainDecoder(config, ui);
    const listChain = listChainDecoder(config, ui);
    /* Patterson: no method_t, only C.dec_Patterson(r) over SUB (Gop only,
     * DEC_SPEC). Thiên approved a lambda processor stage for the chain. */
    const patterson = ui.channelType.value === "hard" && ui.decode.value === "Pat_dec";
    const lines = [...codeLines, ``,
        `    const size_t n = C.get_n();`,
        `    const size_t k = C.get_k();`,
        ``, ...ebN0Lines(), ``,
        `    auto u = Vector<${T}>(k).randomize();`,
        `    std::cout << "Random message:    u = " << u << std::endl;`];
    if (chain) {
        lines.push(
            `    Enc enc(C);`,
            `    Dec dec(C, method_t::${chain.method});`,
            ...chain.setters.map(([setter, v]) => `    dec.${setter}(${v});  /* UI value */`),
            `    Encinv encinv(C);`,
            `    Vector<${T}> u_hat;`,
            ``);
    } else if (listChain) {
        lines.push(
            `    Enc enc(C);`,
            `    Dec_list<${T}> dec_list(C, list_method_t::${listChain.method});`,
            ...listChain.setters.map(([setter, v]) => `    dec_list.${setter}(${v});  /* UI value */`),
            `    ListProcessor lp;  /* pick_first; empty list throws decoding_failure */`,
            `    Encinv encinv(C);`,
            `    Vector<${T}> u_hat;`,
            ``);
    } else if (patterson) {
        lines.push(
            `    Enc enc(C);`,
            `    auto dec_patterson = [&](const Vector<${T}>& r) { return C.dec_Patterson(r); };  /* Patterson has no method_t */`,
            `    Encinv encinv(C);`,
            `    Vector<${T}> u_hat;`,
            ``);
    } else {
        lines.push(`    auto c = C.enc(u);`, ``);
    }

    if (ui.channelType.value === "hard") {
        lines.push(
            `    AWGN awgn(EbN0dB_sup, 0.0, 2.0);`,
            `    auto pe = awgn.get_pe();`,
            m > 1 ? `    auto ps = 1.0 - std::pow(1.0 - pe, ${m});  /* symbol error probability over F */`
                  : `    auto ps = pe;`,
            pxLine(config, ui),
            `    SDMEC<${T}> channel(ps, px);`);
        if (chain) {
            lines.push(`    u >> enc >> channel >> dec >> encinv >> u_hat;`);
        } else if (listChain) {
            lines.push(`    u >> enc >> channel >> dec_list >> lp >> encinv >> u_hat;`);
        } else if (patterson) {
            lines.push(`    u >> enc >> channel >> dec_patterson >> encinv >> u_hat;`);
        } else {
            lines.push(`    auto r = channel(c);`, ``,
                ...buildDecode(config, ui, "C", "r", T), ``,
                `    auto u_hat = C.encinv(c_hat);`);
        }
    } else if (ui.channelType.value === "soft") {
        lines.push(
            `    BI_AWGN bi_awgn(EbN0dB_sup);`,
            `    LLRCalculator<${T}> LLRs(bi_awgn);`);
        /* Backend channelSoft<T>, without the #if FIELD_ID==2 guard
         * (parseToConfig asserts soft only for 2^m; an invalid imported
         * config fails in the library, as Thiên specified): Fp<2> goes
         * straight through BI-AWGN, extension symbols are expanded with
         * c.template as_matrix<Fp<2>>() - no DEMUX/as_matrix wrapper, so
         * the chain is split at c/L for every soft extension case
         * (ML_soft, KVA, ssMAP alike) and resumes at the decoder. */
        const isFp2 = base === 2 && (T === "SUB" || deg === 1);
        if ((chain || listChain) && isFp2) {
            lines.push(chain
                ? `    u >> enc >> bi_awgn >> LLRs >> dec >> encinv >> u_hat;`
                : `    u >> enc >> bi_awgn >> LLRs >> dec_list >> lp >> encinv >> u_hat;`);
        } else {
            if (chain || listChain)
                lines.push(`    auto c = enc(u);`);
            if (isFp2) {
                lines.push(`    auto L = LLRs(bi_awgn(c));`);
            } else {
                lines.push(
                    `    Matrix<Fp<2>> M = c.template as_matrix<Fp<2>>();`,
                    `    auto L = LLRs(bi_awgn(M));`);
            }
            lines.push(``);
            if (chain) {
                lines.push(`    L >> dec >> encinv >> u_hat;`);
            } else if (listChain) {
                lines.push(`    L >> dec_list >> lp >> encinv >> u_hat;`);
            } else if (ui.decode.value === "ss_MAP_dec") {
                /* Like backend decodeSoft, assuming standard form was
                 * chosen: first k symbols of dec_ssMAP output are the
                 * message - no re-encode, no Encinv stage. */
                lines.push(
                    `    auto c_hat = C.dec_ssMAP(L);`,
                    `    auto u_hat = c_hat.get_subvector(0, C.get_k());  /* standard form assumed */`);
            } else {
                lines.push(
                    ...buildDecode(config, ui, "C", "L", T), ``,
                    `    auto u_hat = C.encinv(c_hat);`);
            }
        }
    } else {
        throw new Error(`Code construction: please select a channel type first`);
    }
    lines.push(`    std::cout << "Message estimated: u_hat = " << u_hat << std::endl;`);
    return lines.join("\n") + "\n";
}

/* ----------------------------------------------------------------------------------
 * Compound codes (mirrors getSimDataForProductCode / getSimDataForConcatCode)
 * Config.comps holds the two component code configurations.
 * ---------------------------------------------------------------------------------- */
function buildCompound(config, ui) {
    if (!Array.isArray(config.comps) || config.comps.length !== 2)
        throw new Error(`Code construction: compound code needs 2 combined components first`);
    return config.code.type === "Prod" ? buildProduct(config, ui)
                                       : buildConcat(config, ui);
}

function buildProduct(config, ui) {
    if (ui.channelType.value !== "hard")
        throw new Error(`Code construction: product code supports hard-decision decoding only`);
    /* Backend getSERData: both components must be over the main field F
     * (codeword_field_t<A/B> == F), otherwise it throws. Mirror that here
     * instead of emitting F-typed matrices around SUB-symbol codes. */
    for (const comp of config.comps)
        if (symbolField(comp) !== "F")
            throw new Error(`Code construction: product code requires both codes over the main field`);
    /* Frontend forces isSys=true on combined components (home-data.js) and
     * the backend extraction U_hat = R[0:k_b, 0:k_a] is only the message
     * (encinv) in standard form - force it here too, imported configs may
     * not carry it. */
    const a = buildCode({ ...config.comps[0], isSys: true }, "Ca");
    const b = buildCode({ ...config.comps[1], isSys: true }, "Cb");
    const { deg } = fieldInfo(config, ui);
    const lines = [...a.lines, ...b.lines, ``,
        `    const size_t n = Ca.get_n() * Cb.get_n();`,
        `    const size_t k = Ca.get_k() * Cb.get_k();`,
        ``, ...ebN0Lines(), ``,
        `    RNG::seed(${int(config.sim?.seedVal ?? 1234, "RNG seed")});  /* as in getSimDataForProductCode */`,
        ``,
        `    /* Encoding exactly as backend: U (k_b x k_a), rows encoded with`,
        `     * Ca (U * G_a), then columns with Cb via transpose. Components`,
        `     * in standard form, so info symbols stay in the first k_b x k_a. */`,
        `    auto U = Matrix<F>(Cb.get_k(), Ca.get_k()).randomize();`,
        `    std::cout << "Random message:\\n" << U << std::endl;`,
        `    auto Cmat = transpose(transpose(U * Ca.get_G()) * Cb.get_G());`,
        ``,
        `    AWGN awgn(EbN0dB_sup, 0.0, 2.0);`,
        `    auto pe = awgn.get_pe();`,
        deg > 1 ? `    auto ps = 1.0 - std::pow(1.0 - pe, ${deg});`
                : `    auto ps = pe;`,
        pxLine(config, ui),
        `    SDMEC<F> channel(ps, px);`,
        `    auto R = channel(Cmat);`,
        ``,
        `    /* Iterative decoding exactly as backend: cfg.dec.param iterations,`,
        `     * each = row pass with Ca (n_b rows), transpose, column pass with`,
        `     * Cb (n_a rows), transpose back. Same decoder for both components.`,
        `     * A decoding_failure in any row/column fails the whole word in`,
        `     * the Monte Carlo sim (counted as word failure), so catch it. */`,
        `    try {`,
        `        for (size_t it = 0; it < ${int(config.dec.param, "product iterations")}; ++it) {`,
        `            for (size_t i = 0; i < Cb.get_n(); i++) {`,
        ...buildDecode(config, ui, "Ca", "R.get_row(i)", "F", "                "),
        `                R.set_submatrix(i, 0, Matrix<F>(c_hat));`,
        `            }`,
        `            R.transpose();`,
        `            for (size_t i = 0; i < Ca.get_n(); i++) {`,
        ...buildDecode(config, ui, "Cb", "R.get_row(i)", "F", "                "),
        `                R.set_submatrix(i, 0, Matrix<F>(c_hat));`,
        `            }`,
        `            R.transpose();`,
        `        }`,
        ``,
        `        /* encinv: standard form, info symbols are first k_b x k_a */`,
        `        auto U_hat = R.get_submatrix(0, 0, Cb.get_k(), Ca.get_k());`,
        `        std::cout << "Message estimated:\\n" << U_hat << std::endl;`,
        `        std::cout << (U_hat == U ? "... this is correct decoding."`,
        `                                 : "... this is wrong decoding/a word error.") << std::endl;`,
        `    } catch (const decoding_failure& e) {`,
        `        std::cout << "Product decoding failure: " << e.what() << std::endl;`,
        `    }`];
    return lines.join("\n") + "\n";
}

function buildConcat(config, ui) {
    if (ui.channelType.value !== "soft")
        throw new Error(`Code construction: concatenated code supports soft-decision inner decoding only`);
    const outer = buildCode(config.comps[0], "Co");
    const inner = buildCode(config.comps[1], "Ci");
    /* Inner code is built over SUB in the backend, whatever the UI field was */
    const innerLines = inner.lines.map(l => l.replaceAll("<F>", "<SUB>"));
    const lines = [...outer.lines, ...innerLines, ``,
        `    const size_t n = Co.get_n() * Ci.get_n();  /* in SUB symbols */`,
        `    const size_t k = Co.get_k() * Ci.get_k();  /* in SUB symbols, Ci.get_k() = [F:SUB] */`,
        ``, ...ebN0Lines(), ``,
        `    /* Encoding (CECCO GMD example pattern): DEMUX expands each outer`,
        `     * symbol into SUB symbols, then every block is inner-encoded. */`,
        `    DEMUX<F, Fp<2>> demux;`,
        `    auto u_o = Vector<F>(Co.get_k()).randomize();`,
        `    std::cout << "Random message:    u = " << u_o << std::endl;`,
        `    auto c_o = Co.enc(u_o);`,
        `    auto Mo = demux(c_o);  /* m x n_o, column blk = outer symbol blk */`,
        `    Mo.transpose();`,
        `    auto Cmat = Mo * Ci.get_G();`,
        ``,
        `    /* RX: BI-AWGN on the inner codeword bits. LLRCalculator<SUB>, not`,
        `     * LLRCalculator<F> as in the single-code GMD example, because the`,
        `     * channel sees inner (SUB) symbols; there is no SISO inner decoder`,
        `     * in the library to turn these into per-outer-symbol LLRs. */`,
        `    BI_AWGN channel(EbN0dB_sup);`,
        `    LLRCalculator<SUB> llrcalculator(channel);`,
        `    Matrix<SUB> D(Ci.get_k(), Co.get_n());`,
        `    Vector<double> reliabilities(Co.get_n());`,
        `    for (size_t blk = 0; blk < Co.get_n(); ++blk) {`,
        `        Vector<SUB> c_b = Cmat.get_row(blk);`,
        `        auto y_b = channel(c_b);`,
        `        auto llr_b = llrcalculator(y_b);`,
        `        try {`,
        ...buildDecode(config, ui, "Ci", "llr_b", "SUB", "            "),
        `            size_t dist = 0;`,
        `            for (size_t t = 0; t < Ci.get_n(); ++t) {`,
        `                auto y_hard = (llr_b[t] < 0) ? SUB(1) : SUB(0);`,
        `                if (y_hard != c_hat[t]) ++dist;`,
        `            }`,
        `            /* Reliability for outer GMD: backend value n_i - dist. The`,
        `             * example's tanh(best-vs-second) needs a per-outer-symbol`,
        `             * LLR matrix, i.e. SISO inner output - not available. */`,
        `            reliabilities.set_component(blk, double(Ci.get_n()) - dist);`,
        `            Matrix<SUB> col(Ci.encinv(c_hat));`,
        `            col.transpose();`,
        `            D.set_submatrix(0, blk, col);`,
        `        } catch (const decoding_failure&) {`,
        `            reliabilities.set_component(blk, 0.0);  /* GMD erases this block first */`,
        `        }`,
        `    }`,
        ``,
        `    /* Outer GMD decoding, exactly as in the CECCO example: hard`,
        `     * decision r plus reliabilities, failure via decoding_failure. */`,
        `    auto r = D.template as_vector<F>();`,
        `    std::cout << "Hard decision r: " << std::endl << r << std::endl;`,
        `    std::cout << "Reliabilities: " << std::endl << reliabilities << std::endl;`,
        `    try {`,
        `        auto c_hat = Co.dec_GMD(r, reliabilities);`,
        `        auto u_hat = Co.encinv(c_hat);`,
        `        std::cout << "GMD decoding message estimate: " << u_hat << std::endl;`,
        `        if (u_hat == u_o) {`,
        `            std::cout << "... this is correct decoding." << std::endl;`,
        `        } else {`,
        `            std::cout << "... this is wrong decoding/a word error with " << dH(u_o, u_hat)`,
        `                      << " (message) symbol errors" << std::endl;`,
        `        }`,
        `    } catch (const decoding_failure& e) {`,
        `        std::cout << "GMD decoding failure: " << e.what() << std::endl;`,
        `    }`];
    return lines.join("\n") + "\n";
}

/* ----------------------------------------------------------------------------------
 * Literal helpers
 * ---------------------------------------------------------------------------------- */
function int(value, what) {
    const v = Number(value);
    if (!Number.isInteger(v))
        throw new Error(`Code construction: ${what} is not an integer (${value})`);
    return v;
}

/* "{1,2,3}" (Config form) -> backend-style Vector construction lines.
 * Vector<T> has no initializer-list constructor: size it, then set_component
 * each entry (codes/construct.hpp getVector). */
function buildVector(name, field, input) {
    const nums = String(input ?? "").match(/-?\d+/g);
    if (!nums || nums.length === 0)
        throw new Error(`Code construction: empty vector (${input})`);
    return [`Vector<${field}> ${name}(${nums.length});`,
            ...nums.map((v, i) => `${name}.set_component(${i}, ${field}(${v}));`)];
}

/* Matrix<T> likewise: sized, then set_component(i, j, T(v)) for every entry
 * (codes/construct.hpp buildLinearCode). */
function buildMatrix(name, field, rows) {
    const body = rows.map(r => `{${r.join(",")}}`).join(",\n        ");
    return [`Matrix<${field}> ${name}({${body}});`];
}

/* "{{1,0,1},{0,1,1}}" (Config form) -> [[1,0,1],[0,1,1]] */
function parseMatrixRows(input) {
    const rows = [...String(input ?? "").matchAll(/\{([^{}]*)\}/g)]
        .map(m => (m[1].match(/-?\d+/g) ?? []).map(Number))
        .filter(r => r.length > 0);
    if (rows.length === 0)
        throw new Error(`Code construction: cannot parse the matrix`);
    if (rows.some(r => r.length !== rows[0].length))
        throw new Error(`Code construction: all matrix rows must have the same length`);
    return rows;
}

/* "{{7,5}}" / "{05, 07}" octal generator polynomials -> rows of C++ octal
 * literals ("07", "013", ...), matching the backend's base-8 parse in
 * buildConvolutionalCode and the CECCO example {05, 07}. */
function parseOctalRows(input) {
    const s = String(input ?? "").replace(/\s+/g, "");
    const inner = s.startsWith("{{") ? [...s.matchAll(/\{([^{}]*)\}/g)].map(m => m[1])
                                     : [s.replace(/[{}]/g, "")];
    const rows = inner.map(r => r.split(",").filter(Boolean).map(tok => {
        if (!/^[0-7]+$/.test(tok))
            throw new Error(`Code construction: "${tok}" is not an octal generator polynomial`);
        return "0" + tok.replace(/^0+(?=\d)/, "");
    }));
    if (rows.length === 0 || rows.some(r => r.length === 0))
        throw new Error(`Code construction: cannot parse the generator polynomials (${input})`);
    return rows;
}
