#ifndef MISC_H
#define MISC_H

#pragma once
#include "commons.hpp"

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

inline std::vector<double> get_lut_table(string op) {
#if (EXTEND_FIELD)
    size_t Q = sqm(Fp<FIELD_ID>::get_size(), POLY_VEC.size()-1); 
#else
    size_t Q = Fp<FIELD_ID>::get_size();
#endif
    
    std::vector<double> lutTable;
    for (F::label_t i = 0; i < Q; i++) {
        for (F::label_t j = 0; j < Q; j++) {
            if (op == "add") 
                lutTable.push_back((int)F::lut_add(i,j));
            else if (op == "sub")
                lutTable.push_back((int)F::lut_add(i,(F::label_t)F::lut_neg(j)));
            else if (op == "mul")
                lutTable.push_back((int)F::lut_mul(i,j));
            else if (op == "div")
                lutTable.push_back((int)F::lut_mul(i,(F::label_t)F::lut_inv(j)));
            else
                cout << "ERROR: Invalid operation " << op << endl;
        }
    }
    return lutTable;
}

#endif /* MISC_H */