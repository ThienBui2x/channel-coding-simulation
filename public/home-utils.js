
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


export function toUnderscore(vecStr) {     // toUnderscoreString()
    return vecStr
        .replace(/[\[\]\(\)\{\}\s]/g, "")
        .replace(/[;,]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "");
}