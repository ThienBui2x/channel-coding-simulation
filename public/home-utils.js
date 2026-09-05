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