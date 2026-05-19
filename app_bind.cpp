#include <emscripten/bind.h>
#include "commons.hpp"
#include "hamming.hpp"
#include "repetition.hpp"

#if GOLAY_BINDING
#include "golay.hpp"
#endif

std::string get_irr_poly_coe(size_t m);

#if FULL_BINDING
EMSCRIPTEN_BINDINGS(my_polynomials) {
    emscripten::function("get_irr_poly_coe", &get_irr_poly_coe);
}
#endif

EMSCRIPTEN_BINDINGS(my_codes) {
    // Emscripten could not convert type std::vector<T> automatically -> explicitly register
    emscripten::register_vector<double>("VectorDouble");
    // Self-defined structures need to be explicitly registered
    emscripten::value_object<Perr<double>>("PerrDouble")
        .field("codeLen", &Perr<double>::n)
        .field("codeDim", &Perr<double>::k)
        .field("bitErr", &Perr<double>::bitErr)
        .field("wordErr", &Perr<double>::wordErr);
    emscripten::function("repetition", &repetition);
    emscripten::function("hamming", &hamming); 
}

#if GOLAY_BINDING
#include "golay.hpp"
EMSCRIPTEN_BINDINGS(my_golay_code) {
    emscripten::function("golay", &golay);  
}
#endif

/* get-irreducible-polynomial-coefficients */
std::string get_irr_poly_coe(size_t m) {
    cout << "Finite Field is " << FIELD_ID << endl;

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