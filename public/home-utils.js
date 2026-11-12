/* ------------------- Prime Number Availability for Finite Field ---------------------- */
export function isPrime(n) {
    if (n < 2) return false;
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
    if (inner === outer) return 0;  /* Cannot be the same field */
    let v = inner;
    while (v < outer) v *= inner;
    return v === outer;
}
/* ----------------- End of Extension Check for Concatenated codes  -------------------- */

/* ------------------- Direct Conversion from PolyVec to PolyDeg ----------------------- */
export function polyVecToDeg(polyVecStr) {
    if (!polyVecStr) return 0;

    // 1. Normalize: remove braces, brackets, parentheses
    let cleaned = polyVecStr
        .replace(/[\[\]\(\)\{\}]/g, " ")
        .trim();

    // 2. Split by comma OR semicolon OR whitespace
    let parts = cleaned.split(/[,;\s]+/).filter(Boolean);

    // 3. Convert to numbers
    let coeffs = parts.map(Number);

    // 4. Find highest non-zero index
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
export function toSimCfg(code) {
    return {
        errorWordsGoal   : Number(code.goalVal),
        maxTotalWords    : Number(code.maxVal),
        startEbNO       : Number(code.startVal),
        stopEbNO        : Number(code.stopVal),
        stepEbNO        : Number(code.stepVal),
        seed            : Number(code.seedVal),
        stopPx          : Number(code.stopPxVal),
        stepPx          : Number(code.stepPxVal),
        isInfoOnly      : Boolean(code.isInfoOnly)        
    };
}
export function toCodeCfg(code) {
    return {
        type            : String(code.type),
        isDual          : Boolean(code.isDual),
        isSys           : Boolean(code.isSys),
        op              : Number(code.mod.op),
        param           : Number(code.paramVal),
        matType         : String(code.matrix.type),
        matrix          : String(code.matrix.value),    
        order           : Number(code.orderVal),
        alpha           : Number(code.alpha),
        beta            : Number(code.b),
        locator         : String(code.locator),
        multiplier      : String(code.multiplier),
        octal           : String(code.octalList),
        pos             : code.mod.pos,     // Still JS array
        vec             : String(code.mod.vec)       
    };
}
export function toDecCfg(code) {
    const lc_osd = {
        delta           : Number(code.LC_OS.delta),
        ellMax          : Number(code.LC_OS.ellMax)
    };
    const GSA = {
        mul             : Number(code.GSA.mul),
        size            : Number(code.GSA.size)
    };
    const KVA = {
        strength        : Number(code.KVA.strength),
        size            : Number(code.KVA.size)
    };    
    return {
        channel         : Number(code.channel),
        type            : Number(code.type),
        isSim           : Boolean(code.isSim),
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