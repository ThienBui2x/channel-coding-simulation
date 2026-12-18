/**
 * @file misc.hpp
 * @author Thien Bui Vinh
 * Assisted-by: Mityl (Muse Spark 1.3)
 * Assisted-by: Claude (Sonnet 5.5)
 * @brief Small helpers exposed to the frontend via app_bind.cpp.
 *
 * Irreducible-polynomial coefficients for building an extension
 * field, and finite-field look-up tables (e.g. for the .vh / FPGA
 * export in the frontend).
 *
 * @note The field F and the compile-time settings EXTEND_FIELD,
 *       FIELD_ID and POLY_VEC come from commons.hpp.
 */
#ifndef MISC_H
#define MISC_H

#pragma once
#include "commons.hpp"

/** @brief Coefficients of an irreducible polynomial of degree m over F.
 * Returned as a string without spaces, for the frontend field setup.
 * Only bound in app_bind.cpp when EXTEND_FIELD == 0. */
inline std::string get_irr_poly_coe(size_t m) {
    auto P = find_irreducible<F>(m);

    /* Convert to standard string type */
    std::ostringstream oss;
    oss << P.get_coefficients();
    std::string s = oss.str();

    /* Remove extra spaces */
    s.erase(
        std::remove_if(s.begin(), s.end(),
            [](unsigned char c) { return std::isspace(c); }
        ),
        s.end()
    );
    return s;    
}

/** @brief Look-up table of one field operation, row by row.
 * op is "add", "sub", "mul" or "div"; entry (i, j) is i op j over
 * the Q field elements, flattened to Q * Q values. An unknown op
 * prints an error and adds no entry for that pair. */
inline std::vector<int> get_lut_table(string op) {
#if (EXTEND_FIELD)
    size_t Q = sqm(Fp<FIELD_ID>::get_size(), POLY_VEC.size()-1); 
#else
    size_t Q = Fp<FIELD_ID>::get_size();
#endif
    
    std::vector<int> lutTable;
    for (F::label_t i = 0; i < Q; i++) {
        for (F::label_t j = 0; j < Q; j++) {
            if (op == "add") 
                lutTable.push_back(F::lut_add(i,j));
            else if (op == "sub")
                lutTable.push_back(F::lut_add(i,(F::label_t)F::lut_neg(j)));
            else if (op == "mul")
                lutTable.push_back(F::lut_mul(i,j));
            else if (op == "div")
                lutTable.push_back(F::lut_mul(i,(F::label_t)F::lut_inv(j)));
            else
                cout << "ERROR: Invalid operation " << op << endl;
        }
    }
    return lutTable;
}

#endif /* MISC_H */