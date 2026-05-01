#include <emscripten/bind.h>
#include "hello.hpp"

EMSCRIPTEN_BINDINGS(my_module) {
    emscripten::function("hello_user", &hello_user);
}

