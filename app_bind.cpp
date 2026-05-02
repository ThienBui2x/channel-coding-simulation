#include <emscripten/bind.h>
#include "hello.hpp"
#include "hamming.hpp"
#include "repetition.hpp"
#include "golay.hpp"

EMSCRIPTEN_BINDINGS(my_module) {
    // Emscripten could not convert type std::vector<T> automatically -> explicitly register
    emscripten::register_vector<double>("VectorDouble");
    emscripten::function("hello_user", &hello_user);
    emscripten::function("repetition", &repetition);
    emscripten::function("hamming", &hamming);
    emscripten::function("golay", &golay);
}

