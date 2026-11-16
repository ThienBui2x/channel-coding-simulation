/* ================================================================================== *
 *  home-utils.js - Helper functions                                                  *
 *                                                                                    *
 *  NOTE: this file is imported by the page AND by the Worker (home-services.js uses  *
 *        polyVecToDeg, toSimCfg, toCodeCfg and toDecCfg). Its top level must stay    *
 *        free of DOM access; the DOM-dependent helpers (triggerChange, downloadBlob) *
 *        touch the DOM only inside their function bodies.                            *
 * ================================================================================== */

/* ------------------- Prime Number Availability for Finite Field ---------------------- */
export function isPrime(n) {
    /* Rejects NaN and non-integers as well (an empty input gives NaN) */
    if (!Number.isInteger(n) || n < 2) return false;
    if (n === 2) return true;
    if (n % 2 === 0) return false;

    for (let i = 3; i * i <= n; i += 2) {
        if (n % i === 0) return false;
    }
    return true;
}
/* ----------------- End of Prime Number Availability for Finite Field ----------------- */

/* --------------------- Extension Check for Concatenated codes  ----------------------- */
export function isExtensionOf(outer, inner) {
    /* Cannot be the same field; a field has at least 2 elements (avoids an endless loop) */
    if (inner < 2 || inner === outer) return false;
    let v = inner;
    while (v < outer) v *= inner;
    return v === outer;
}
/* ----------------- End of Extension Check for Concatenated codes  -------------------- */

/* ------------------- Direct Conversion from PolyVec to PolyDeg ----------------------- */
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
/* ----------------- End of Direct Conversion from PolyVec to PolyDeg ------------------ */

/* ------------------- Conversion from JS Config to C++ BER-configs -------------------- */
export function toSimCfg(sim) {
    return {
        errorWordsGoal  : Number(sim.goalVal),
        maxTotalWords   : Number(sim.maxVal),
        startEbNO       : Number(sim.startVal),
        stopEbNO        : Number(sim.stopVal),
        stepEbNO        : Number(sim.stepVal),
        seed            : Number(sim.seedVal),
        stopPx          : Number(sim.stopPxVal),
        stepPx          : Number(sim.stepPxVal),
        isInfoOnly      : Boolean(sim.isInfoOnly)
    };
}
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
/* --------------- End of Conversion from JS Config to C++ BER-configs ----------------- */

/* ------------------ Convert to standard array for Polynomial Vector ------------------ */
export function toCppArray(vecStr) {
    if (vecStr === "0") return vecStr;      /* Skipped! */
    const nums = vecStr
        .split("_")
        .filter(Boolean);
    return `std::array{${nums.join(",")}}`;
}
/* ------------- End of Convert to standard array for Polynomial Vector ---------------- */

/* ---------------- Format the Octal lists for Convolutional Code ---------------------- */
export function formatOctalList(octalList) {
    /* Normalize whitespace */
    return octalList
        .replace(/\s+/g, "");
}
/* ------------ End of Format the Octal lists for Convolutional Code ------------------- */

/* ------------------------------- Auxiliary functions  -------------------------------- */
export function triggerChange(element) {
    element.dispatchEvent(new Event("change"));
}

export function strToArray(str) {
    if (!str) return [];
    return str.split("_").map(x => parseInt(x));
}

export function toUnderscore(vecStr) {
    return vecStr
        .replace(/[\[\]\(\)\{\}\s]/g, "")
        .replace(/[;,]/g, "_");
}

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