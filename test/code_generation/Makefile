CXX = clang++-18
CXXFLAGS = -std=c++20 -O3
CECCO_INCLUDE ?= $(CECCO_LIB)/cecco
SRC := $(wildcard *.cpp)
BIN := $(patsubst %.cpp,out/%.out,$(SRC))
all: $(BIN)
generate:
	node generate.mjs
out/%.out: %.cpp | out
	$(CXX) $(CXXFLAGS) -I$(CECCO_INCLUDE) $< -o $@
out:
	mkdir -p out
run: all
	@for b in $(BIN); do echo "== $$b"; timeout 10 ./$$b || echo "FAIL $$b"; done
clean:
	rm -f $(BIN)
.PHONY: all run clean generate