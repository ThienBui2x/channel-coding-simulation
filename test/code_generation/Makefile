CXX = clang++-18
CXXFLAGS = -std=c++20 -O3
CECCO_INCLUDE ?= $(CECCO_LIB)/cecco
# Repo root, for generate.mjs to find public/home-codegen.js.
# An exported CECCO_WEB_ROOT in the environment wins over this default.
CECCO_WEB_ROOT ?= $(abspath ../..)
export CECCO_WEB_ROOT
SRC := $(wildcard *.cpp)
BIN := $(patsubst %.cpp,out/%.out,$(SRC))
all: $(BIN)
generate:
	node generate.mjs
out/%.out: %.cpp | out
	$(CXX) $(CXXFLAGS) -I$(CECCO_INCLUDE) $< -o $@
out:
	mkdir -p out
run:
	@mkdir -p out; fail=0; \
	for src in $(SRC); do \
	  b=out/$${src%.cpp}.out; echo "-------"; echo "== $$src"; \
	  if $(CXX) $(CXXFLAGS) -I$(CECCO_INCLUDE) $$src -o $$b && timeout 10 ./$$b; then \
	    printf '\033[32mSUCCESS %s\033[0m\n' "$$src"; \
	  else printf '\033[31mFAIL %s\033[0m\n' "$$src"; fail=1; fi; \
	done; echo "-------"; exit $$fail
clean:
	rm -f $(BIN)
.PHONY: all run clean generate
