#include <emscripten/bind.h>
#include "hello.hpp"
#include "hamming.hpp"
#include "repetition.hpp"
#include "golay.hpp"

EMSCRIPTEN_BINDINGS(my_module) {
    emscripten::function("hello_user", &hello_user);
    emscripten::function("repetition", &repetition);
    emscripten::function("hamming", &hamming);
    emscripten::function("golay", &golay);
}

