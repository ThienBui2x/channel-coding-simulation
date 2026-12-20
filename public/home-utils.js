/** --------------------------------------------------------------------------------- *
 *  @file home-utils.js                                                               *
 *  @author Thien Bui Vinh                                                            *
 *  Assisted-by: Mityl (Muse Spark 1.3)                                               *
 *  Assisted-by: Claude (Sonnet 5.5)                                                  *
 *  @brief Shared helper functions for page and Worker.                               *
 *  @note Imported by the page and by the Worker (home-services.js                    *
 *        uses polyVecToDeg, toSimCfg, toCodeCfg and toDecCfg), so                    *
 *        the top level must stay free of DOM access. The DOM helpers                 *
 *        (triggerChange, downloadBlob) touch the DOM only inside                     *
 *        their function bodies.                                                      *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  Structure:                                                                        *
 *    1. Field helpers                                                                *
 *    2. Config conversion (webpage -> C++ BER config)                                *
 *    3. C++ literal and formatting helpers                                           *
 *    4. DOM and string helpers                                                       *
 * ---------------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------------- *
 *  1. Field helpers                                                                  *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Test whether n is prime (field sizes must be prime).
 * @note Rejects NaN and non-integers too (an empty input gives NaN).
 */
export function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n === 2) return true;
    if (n % 2 === 0) return false;

    for (let i = 3; i * i <= n; i += 2) {
        if (n % i === 0) return false;
    }
    return true;
}

/**
 * @brief Test whether outer is a proper power of inner (extension field).
 * @note Same field does not count; inner < 2 is rejected, which also
 *       avoids an endless loop. Used for concatenated codes.
 */
export function isExtensionOf(outer, inner) {
    if (inner < 2 || inner === outer) return false;
    let v = inner;
    while (v < outer) v *= inner;
    return v === outer;
}

/**
 * @brief Degree of a polynomial given as a coefficient vector string.
 * @note Accepts braces/brackets/parentheses and comma, semicolon or
 *       whitespace separators; the degree is the highest index with a
 *       non-zero coefficient (0 for empty / all-zero input).
 */
export function polyVecToDeg(polyVecStr) {
    if (!polyVecStr) return 0;

    /* 1. Normalize: remove braces, brackets, parentheses */
    const cleaned = polyVecStr
        .replace(/[\[\]\(\)\{\}]/g, " ")
        .trim();

    /* 2. Split by comma OR semicolon OR whitespace */
    const parts = cleaned.split(/[,;\s]+/).filter(Boolean);

    /* 3. Convert to numbers */
    const coeffs = parts.map(Number);

    /* 4. Find highest non-zero index */
    let deg = 0;
    for (let i = 0; i < coeffs.length; i++) {
        if (coeffs[i] !== 0 && !Number.isNaN(coeffs[i])) {
            deg = i;
        }
    }
    return deg;
}

/* ---------------------------------------------------------------------------------- *
 *  2. Config conversion (webpage -> C++ BER config)                                  *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Convert the simulation settings to the plain WASM structure.
 * @note All values are coerced with Number/Boolean, so strings from
 *       the form (or an imported config) are accepted.
 */
export function toSimCfg(sim) {
    return {
        errorWordsGoal  : Number(sim.goalVal),
        maxTotalWords   : Number(sim.maxVal),
        startEbN0       : Number(sim.startVal),
        stopEbN0        : Number(sim.stopVal),
        stepEbN0        : Number(sim.stepVal),
        seed            : Number(sim.seedVal),
        stopPx          : Number(sim.stopPxVal),
        stepPx          : Number(sim.stepPxVal),
        isInfoOnly      : Boolean(sim.isInfoOnly)
    };
}
/**
 * @brief Convert one code configuration to the plain WASM structure.
 * @note pos stays a JS array here; the Worker converts it to a C++
 *       vector before calling the module (home-services.js).
 */
export function toCodeCfg(code) {
    return {
        type            : String(code.type),
        isDual          : Boolean(code.isDual),
        isSys           : Boolean(code.isSys),
        mod             : Number(code.mod.op),
        param           : Number(code.paramVal),
        matType         : String(code.matrix.type),
        matrix          : String(code.matrix.value),
        order           : Number(code.orderVal),
        alpha           : Number(code.alpha),
        b               : Number(code.b),
        locator         : String(code.locator),
        multiplier      : String(code.multiplier),
        octal           : String(code.octalList),
        pos             : code.mod.pos,     /* Still JS array */
        vec             : String(code.mod.vec)
    };
}
/**
 * @brief Convert the decoder settings to the plain WASM structure.
 * @note Nested LC-OS, GSA and KVA parameter blocks are converted
 *       alongside the flat channel / type / parameter fields.
 */
export function toDecCfg(dec) {
    const lc_osd = {
        delta           : Number(dec.LC_OS.delta),
        ellMax          : Number(dec.LC_OS.ellMax)
    };
    const GSA = {
        mul             : Number(dec.GSA.mul),
        size            : Number(dec.GSA.size)
    };
    const KVA = {
        strength        : Number(dec.KVA.strength),
        size            : Number(dec.KVA.size)
    };
    return {
        channel         : Number(dec.channel),
        type            : Number(dec.type),
        isSim           : Boolean(dec.isSim),
        param           : Number(dec.param),
        lc_osd          : lc_osd,
        GSA             : GSA,
        KVA             : KVA
    };
}

/* ---------------------------------------------------------------------------------- *
 *  3. C++ literal and formatting helpers                                             *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Convert an underscore vector to a C++ std::array literal.
 * @note "1_1_0_0_1" becomes "std::array{1,1,0,0,1}"; "0" is kept
 *       as-is (no polynomial / skipped).
 */
export function toCppArray(vecStr) {
    if (vecStr === "0") return vecStr;      /* Skipped! */
    const nums = vecStr
        .split("_")
        .filter(Boolean);
    return `std::array{${nums.join(",")}}`;
}

/** @brief Remove all whitespace from a convolutional-code octal list. */
export function formatOctalList(octalList) {
    /* Normalize whitespace */
    return octalList
        .replace(/\s+/g, "");
}

/* ---------------------------------------------------------------------------------- *
 *  4. DOM and string helpers                                                         *
 * ---------------------------------------------------------------------------------- */
/**
 * @brief Fire a "change" event on an element (re-run its handlers).
 * @note DOM-dependent: only call from the page, never at import time
 *       or from the Worker.
 */
export function triggerChange(element) {
    element.dispatchEvent(new Event("change"));
}

/**
 * @brief Split an underscore vector string into an array of integers.
 * @note Empty input gives an empty array.
 */
export function strToArray(str) {
    if (!str) return [];
    return str.split("_").map(x => parseInt(x));
}

/**
 * @brief Convert a bracketed vector string to underscore form.
 * @note "[1, 0; 1]" becomes "1_0_1": brackets and whitespace are
 *       removed, commas and semicolons become underscores.
 */
export function toUnderscore(vecStr) {
    return vecStr
        .replace(/[\[\]\(\)\{\}\s]/g, "")
        .replace(/[;,]/g, "_");
}

/**
 * @brief Download a Blob as a file through a temporary anchor element.
 * @note DOM-dependent: only call from the page, never at import time
 *       or from the Worker. The object URL is revoked after the click.
 */
export function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
