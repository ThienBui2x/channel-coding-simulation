#include <emscripten/bind.h>
#include "hamming.hpp"
#include "repetition.hpp"
#include "golay.hpp"

EMSCRIPTEN_BINDINGS(my_module) {
    // Emscripten could not convert type std::vector<T> automatically -> explicitly register
    emscripten::register_vector<double>("VectorDouble");
    emscripten::function("repetition", &repetition);
    emscripten::function("hamming", &hamming);
    emscripten::function("golay", &golay);
}

