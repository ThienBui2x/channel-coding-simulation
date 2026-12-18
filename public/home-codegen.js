/** --------------------------------------------------------------------------------- *
 *  @file home-codegen.js                                                             *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief "Download Code Construction": C++ code generator.                          *
 *  @note Generates a stand-alone C++ program reproducing the                         *
 *        selected configuration, mirroring the backend                               *
 *        (codes/construct.hpp + codes/sims.hpp): same constructors,                  *
 *        decoder parameters (BP, LC-OS, GSA/KVA, product                             *
 *        iterations) carried into the download, chain pipeline                       *
 *        where it can work and explicit calls where it cannot                        *
 *        (Patterson, ssMAP, Prod/Concat). No imports: the module                     *
 *        is pure, so Node (test/code_generation/generate.mjs) can                    *
 *        import generateCppCode(cfg) directly; the browser passes                    *
 *        its live Config/UI through exportCppCode(config, ui).                       *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Small helper and constants                                                   *
 *    2. Entry points                                                                 *
 *    3. Field                                                                        *
 *    4. Code construction                                                            *
 *    5. Decoder construction                                                         *
 *    6. Channel helpers (erasure, px, Eb/N0)                                         *
 *    7. Chain decoders (single codes)                                                *
 *    8. Single code                                                                  *
 *    9. Compound codes (product, concatenated)                                       *
 *    10. Literal helpers                                                             *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Small helper and constants                                                     *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Convert an underscore vector to a C++ std::array literal.
 * @note "1_1_0_0_1" becomes "std::array{1,1,0,0,1}"; "0" is kept
 *       as-is. Local copy of home-utils.js toCppArray, so this
 *       module stays import-free (see the file header).
 */
function toCppArray(vecStr) {
    if (vecStr === "0") return vecStr;
    return `std::array{${String(vecStr).split("_").filter(Boolean).join(",")}}`;
}

/** @brief Modification names by Config mod.op index (Idle = none). */
const MOD_NAMES = ["Idle", "Extend", "Unextend", "Augment", "Unaugment",
                   "Lengthen", "Unlengthen", "Puncture", "Expurgate", "Shorten"];

/**
 * @brief Codes whose symbols live over the subfield SUB, not over F.
 * @note Gol/RM/CC exist only over SUB; BCH/Alt/Gop are subfield
 *       subcodes. Decides the template argument in buildCode().
 */
const SUBFIELD_CODES = new Set(["Gol", "RM", "CC", "BCH", "Alt", "Gop"]);

/**
 * @brief Codes without a standard form / without a dual code.
 * @note Per report chap2, tab:code-properties; identical to the
 *       CODE_SPEC noStdForm/noDual flags in home-config.js, which
 *       block these selections in the UI. The generator re-checks,
 *       so an imported or hand-edited config throws here instead of
 *       emitting C++ that calls an unsupported get_dual() /
 *       get_equivalent_code_in_standard_form(). Standard form and
 *       dual: Lin Rep SPC Ham Sim GRS. Standard form only: RS Gol.
 *       Neither: RM BCH Alt Gop CC. Modification: all codes.
 */
const NO_STD_FORM = new Set(["RM", "BCH", "Alt", "Gop", "CC"]);
const NO_DUAL = new Set(["Gol", "RM", "RS", "BCH", "Alt", "Gop", "CC"]);

/* ---------------------------------------------------------------------------------- *
 *  2. Entry points                                                                   *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Pure entry point for Node and the code-generation tests.
 * @note Builds the plain-data ui object buildCppCode() expects, so
 *       no DOM is needed.
 * @param cfg { config, ui }: config in the browser Config shape;
 *            ui plain data { extField, channel: "hard"|"soft",
 *            decode: "ML_dec"|..., erasure (optional) }.
 * @return the generated C++ program as one string.
 */
export function generateCppCode(cfg) {
    const ui = {
        extFieldBox: { checked: cfg.ui.extField === true },
        channelType: { value: cfg.ui.channel },
        decode: { value: cfg.ui.decode },
    };
    if (cfg.ui.erasure !== undefined) ui.erasureBox = { checked: cfg.ui.erasure === true };
    return buildCppCode(cfg.config, ui);
}

/**
 * @brief Browser entry point: live Config plus DOM UI objects.
 * @return the generated C++ program as one string.
 */
export function exportCppCode(config, ui) {
    return buildCppCode(config, ui);
}

/**
 * @brief Assemble the full C++ program around the generated main body.
 * @note CECCO_ERASURE_SUPPORT is always defined, before cecco.hpp:
 *       dec_GMD and SDMEC need it. Compound codes (Prod/Concat) go
 *       through buildCompound(), everything else buildSingle().
 */
function buildCppCode(config, ui) {
    const compound = config.code.type === "Prod" || config.code.type === "Concat";
    const body = compound ? buildCompound(config, ui) : buildSingle(config, ui);
    /* Always enable erasure support: dec_GMD and SDMEC need it. */
    const erasureDefine = "#define CECCO_ERASURE_SUPPORT\n";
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

/* ---------------------------------------------------------------------------------- *
 *  3. Field                                                                          *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Extension-field facts of the configuration.
 * @note Throws unless the field size is the deg-th power of the
 *       base (prime) field size.
 * @return { ext, deg, base }: extended?, degree, base field size.
 */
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

/**
 * @brief C++ type aliases for the field F and its subfield SUB.
 * @note Non-extended: F is Fp<base> and SUB is F. Extended: SUB is
 *       Fp<base> and F is Ext<SUB, polyVec>.
 */
function buildCppField(config, ui) {
    const { ext, base } = fieldInfo(config, ui);
    if (!ext)
        return `using F = Fp<${base}>;\nusing SUB = F;`;
    return `using SUB = Fp<${base}>;\n` +
           `using F = Ext<SUB, ${toCppArray(config.poly.vec)}>;`;
}

/** @brief Symbol field of a code configuration: "F" or "SUB". */
function symbolField(code) {
    return SUBFIELD_CODES.has(code.type) ? "SUB" : "F";
}

/* ---------------------------------------------------------------------------------- *
 *  4. Code construction                                                              *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief C++ lines constructing one code, mirroring the backend.
 * @note Mirrors getTypeImpl + getCode in codes/construct.hpp:
 *       create, then dual, then standard form, then modification.
 *       Unsupported dual / standard-form requests throw (see
 *       NO_DUAL / NO_STD_FORM). Only ConvolutionalCode takes an
 *       initializer list: octal generator polynomials, one row per
 *       input stream, always zero-terminated (the backend has no
 *       tailbitten option in the UI); the leading 0 keeps the
 *       octal notation, so UI "13" stays 013, not decimal 13.
 *       Vector/Matrix arguments use initializer lists.
 * @param code   one code configuration (Config.code or a component).
 * @param name   C++ variable name of the finished code.
 * @param indent prefix for every generated line.
 * @return { lines, field }: indented lines + symbol field.
 */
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

/**
 * @brief C++ lines applying one code modification.
 * @note Inverse operations (Unextend/Unaugment/Unlengthen) act on
 *       the exact code type; all others work on the LinearCode view
 *       of the code (construct.hpp getMod). Missing positions or
 *       vectors throw instead of emitting broken C++.
 * @param cur current C++ code variable, out result variable,
 *            T symbol field ("F" or "SUB").
 */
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

/**
 * @brief Modification name of a config, "Idle" if there is none.
 * @note mod.op may be the numeric index into MOD_NAMES or already
 *       the name; a missing op means no modification.
 */
function modName(mod) {
    if (!mod || mod.op === undefined || mod.op === null) return "Idle";
    if (typeof mod.op === "number") return MOD_NAMES[mod.op] ?? "Idle";
    return mod.op;
}

/* ---------------------------------------------------------------------------------- *
 *  5. Decoder construction                                                           *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Explicit decoder call, mirroring decodeHard/decodeSoft.
 * @note Mirrors codes/sims.hpp. There is no Viterbi case: the UI
 *       has no Viterbi decoder, so CC uses the generic ML/BD/
 *       ssMAP/BP/LC-OS options. ssMAP re-encodes the first k
 *       symbols here (standard form assumed) to return c_hat;
 *       the single-code download takes u_hat directly instead
 *       (buildSingle), this form serves Concat inner blocks.
 * @param code  C++ code object, input received word (hard) or
 *              LLRs (soft), field symbol field of the code.
 * @return lines assigning Vector<field> c_hat.
 */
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

/**
 * @brief List decoder (GSA/KVA) through Dec_list + ListProcessor.
 * @note Parameter setters carry the UI values; ListProcessor
 *       (pick_first default) reduces the list and throws
 *       decoding_failure on an empty list, exactly like backend
 *       sims.hpp decodeHard/decodeSoft. Used explicitly for
 *       Prod/Concat rows and blocks; single codes chain
 *       dec_list >> lp instead (buildSingle).
 * @param method  "GSA" or "KVA".
 * @param setters [setter name, value] pairs for Dec_list.
 */
function buildListDecode(code, input, field, method, setters, indent) {
    const lines = [
        `Dec_list<${field}> dec_list(${code}, list_method_t::${method});`,
        ...setters.map(([setter, value]) => `dec_list.${setter}(${value});`),
        `ListProcessor lp;`,
        `Vector<${field}> c_hat = lp(dec_list(${input}));`,
    ];
    return lines.map(l => indent + l);
}

/* ---------------------------------------------------------------------------------- *
 *  6. Channel helpers                                                                *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Test whether erasure support is enabled in the UI.
 * @note The checkbox is authoritative when present; parseToConfig()
 *       (called before export) also persists it as
 *       Config.sim.stopPxVal != 0, the fallback for imported or
 *       mocked configs without a live UI.
 */
function erasureEnabled(config, ui) {
    if (typeof ui?.erasureBox?.checked === "boolean")
        return ui.erasureBox.checked;
    return Number(config.sim?.stopPxVal ?? 0) !== 0;
}

/**
 * @brief Test whether the generated channel actually erases.
 * @note Only the hard SDMEC channel erases; soft BI-AWGN has no
 *       erasures (the UI unchecks/disables the erasure box there).
 */
function usesErasure(config, ui) {
    return ui.channelType.value === "hard" && erasureEnabled(config, ui);
}

/**
 * @brief The px line for the SDMEC<T>(ps, px) channel.
 * @note Fixed 0.01 if erasure is enabled in the UI (like
 *       EbN0dB_const = 4.0), else 0.0: SDMEC with px = 0 is the
 *       plain SDMC.
 */
function pxLine(config, ui, indent = "    ") {
    return usesErasure(config, ui)
        ? `${indent}double px = 0.01;  /* erasure probability, fixed example value (erasure enabled in the UI) */`
        : `${indent}double px = 0.0;  /* erasure probability (px = 0: SDMEC is the plain SDMC) */`;
}

/**
 * @brief Eb/N0 block shared by all generated variants.
 * @note EbN0dB_const is the UI x-axis (constituent-channel) value;
 *       the super-channel value compensates the code rate, as in
 *       sims.hpp. Needs n and k in the generated program.
 */
function ebN0Lines(indent = "    ") {
    return [
        `${indent}/* Eb per message symbol (constituent channel), in dB - as on the plot x-axis */`,
        `${indent}double EbN0dB_const = 4.0;`,
        `${indent}/* Eb per message symbol (super channel), in dB */`,
        `${indent}double EbN0dB_sup = EbN0dB_const - 10 * std::log10(n) + 10 * std::log10(k);`,
    ];
}

/* ---------------------------------------------------------------------------------- *
 *  7. Chain decoders (single codes)                                                  *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Chain-pipeline decoder for a single code, or null.
 * @note method_t name plus Dec setters carrying the UI parameters
 *       (BP iterations, LC-OS delta/ell_max). Null where explicit
 *       decoding is required: GSA/KVA list (listChainDecoder),
 *       Patterson and ssMAP.
 * @return { method, setters } or null.
 */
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

/**
 * @brief Chain-pipeline list decoder for a single code, or null.
 * @note GSA (hard) / KVA (soft): list_method_t name plus Dec_list
 *       setters carrying the UI parameters. The chain is u >> enc
 *       >> channel/LLRs >> dec_list >> lp >> encinv, ListProcessor
 *       lp reducing the list (pick_first, empty = failure).
 * @return { method, setters } or null.
 */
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

/* ---------------------------------------------------------------------------------- *
 *  8. Single code                                                                    *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Generated main body for one (non-compound) code.
 * @note Chain pipeline Enc/Dec/Encinv where possible, with the UI
 *       parameters set on Dec; list decoders chain Dec_list +
 *       ListProcessor; Patterson (no method_t, only
 *       C.dec_Patterson(r) over SUB) gets a lambda stage; ssMAP
 *       takes the first k symbols as u_hat (standard form
 *       assumed, no Encinv). Hard channel: SDMEC<T>(ps, px). Soft:
 *       BI_AWGN + LLRCalculator<T> exactly as backend channelSoft
 *       but without its field guard (parseToConfig already asserts
 *       soft decoding only for fields 2^m): Fp<2> feeds the LLR
 *       calculator directly, extension symbols are expanded with
 *       c.template as_matrix<Fp<2>>() first, which splits the
 *       chain at c/L for every soft extension case.
 */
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

/* ---------------------------------------------------------------------------------- *
 *  9. Compound codes                                                                 *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Dispatch to the product or concatenated generator.
 * @note Config.comps must hold the two component configurations;
 *       anything else throws instead of emitting half a program.
 */
function buildCompound(config, ui) {
    if (!Array.isArray(config.comps) || config.comps.length !== 2)
        throw new Error(`Code construction: compound code needs 2 combined components first`);
    return config.code.type === "Prod" ? buildProduct(config, ui)
                                       : buildConcat(config, ui);
}

/**
 * @brief Generated main body for a product code (hard decision only).
 * @note Mirrors getSimDataForProductCode: both components must be
 *       over the main field F (the backend throws otherwise, and
 *       so does this generator), standard form is forced on both
 *       (the message extraction is only encinv in standard form),
 *       encoding and iterative row/column decoding follow the
 *       backend exactly, with config.dec.param iterations and the same
 *       decoder for both components. A decoding_failure in any row
 *       or column fails the whole word, hence the try/catch.
 */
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

/**
 * @brief Generated main body for a concatenated code (soft inner).
 * @note Mirrors getSimDataForConcatCode and the CECCO GMD example:
 *       DEMUX expands each outer symbol, every block is inner-
 *       encoded (inner code over SUB, whatever the UI field was),
 *       BI-AWGN + LLRCalculator<SUB> feed the inner decoder, and
 *       the outer stage is hard decision r plus reliabilities into
 *       Co.dec_GMD(r, reliabilities) inside try/catch. There is no
 *       SISO inner decoder, so reliabilities keep the backend value
 *       n_i - dist (0 on inner decoding_failure) instead of the
 *       example tanh(best-vs-second) per-outer-symbol LLRs.
 */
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

/* ---------------------------------------------------------------------------------- *
 *  10. Literal helpers                                                               *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Coerce a config value to an integer, or throw naming it.
 * @note `what` names the value in the error message, so a bad
 *       imported config points at the offending parameter.
 */
function int(value, what) {
    const v = Number(value);
    if (!Number.isInteger(v))
        throw new Error(`Code construction: ${what} is not an integer (${value})`);
    return v;
}

/**
 * @brief One C++ Vector initializer-list line from a vector string.
 * @note "{1,2,3}" becomes Vector<field> name({1,2,3}); an empty
 *       vector throws.
 */
function buildVector(name, field, input) {
    const nums = String(input ?? "").match(/-?\d+/g);
    if (!nums || nums.length === 0)
        throw new Error(`Code construction: empty vector (${input})`);
    return [`Vector<${field}> ${name}({${nums.join(",")}});`];
}

/** @brief One C++ Matrix initializer-list line, one row per line. */
function buildMatrix(name, field, rows) {
    const body = rows.map(r => `{${r.join(",")}}`).join(",\n        ");
    return [`Matrix<${field}> ${name}({${body}});`];
}

/**
 * @brief Parse a Config matrix string into rows of numbers.
 * @note "{{1,0,1},{0,1,1}}" becomes [[1,0,1],[0,1,1]]. Empty or
 *       ragged matrices throw.
 */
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

/**
 * @brief Parse octal generator polynomials into C++ octal literals.
 * @note "{{7,5}}" / "{05, 07}" become rows of "07", "013", ... ,
 *       matching the backend base-8 parse in buildConvolutionalCode
 *       and the CECCO example {05, 07}. Non-octal tokens throw.
 */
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
