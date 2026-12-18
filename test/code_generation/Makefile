# ------------------------------------------------------------------------------------ #
#  @file test/code_generation/Makefile                                                 #
#  @author Thien Bui Vinh                                                              #
#  Assisted-by: Mityl (Muse Spark 1.3)                                                 #
#  Assisted-by: Claude (Sonnet 5.5)                                                    #
#  @brief Compile and run the downloaded code-construction cases.                      #
#  @note Needs CECCO_LIB set (headers in $(CECCO_LIB)/cecco) and node                  #
#        for generation. SUCCESS means a case compiled and ran without                 #
#        crashing; a decoder exception therefore shows as FAIL.                        #
# ------------------------------------------------------------------------------------ #

# ------------------------------------------------------------------------------------ #
#  Structure:                                                                          #
#    1. Compiler And Paths                                                             #
#    2. Generated Sources And Binaries                                                 #
#    3. Generation And Build Targets                                                   #
#    4. Run And Clean Targets                                                          #
# ------------------------------------------------------------------------------------ #

# ------------------------------ 1. Compiler And Paths ------------------------------- #
# Repo root, for generate.mjs to find public/home-codegen.js.
# An exported CECCO_WEB_ROOT in the environment wins over this default;
# it is exported so the node child process sees the value used here.
CXX = clang++-18
CXXFLAGS = -std=c++20 -O3
CECCO_INCLUDE ?= $(CECCO_LIB)/cecco
CECCO_WEB_ROOT ?= $(abspath ../..)
export CECCO_WEB_ROOT

# ------------------------ 2. Generated Sources And Binaries ------------------------- #
# SRC is every generated .cpp in this directory; BIN maps each one to
# out/<name>.out. := fixes both at startup, so generate in a separate
# make invocation before building or running newly generated cases.
SRC := $(wildcard *.cpp)
BIN := $(patsubst %.cpp,out/%.out,$(SRC))

# ------------------------- 3. Generation And Build Targets -------------------------- #
# @brief Build every generated case (default target).
# @note Does not generate sources first; run make generate if no
#        .cpp files exist yet, otherwise there is nothing to build.
all: $(BIN)

# @brief Generate the case .cpp files from cases.json via generate.mjs.
# @note Uses the same generateCppCode as the website download.
generate:
	node generate.mjs

# @brief Compile one generated case, e.g. make out/HamCode.out.
# @note Only the CECCO include path is passed; the generated code
#        is self-contained apart from CECCO.
out/%.out: %.cpp | out
	$(CXX) $(CXXFLAGS) -I$(CECCO_INCLUDE) $< -o $@

# @brief Create the out/ directory (order-only prerequisite above).
out:
	mkdir -p out

# ----------------------------- 4. Run And Clean Targets ----------------------------- #
# @brief Compile and run every case, continuing past failures.
#        Each run is capped at 10 s; ------- separators and green SUCCESS /
#        red FAIL lines mark the result, and any failure makes make exit 1.
# @note Recompiles each source itself instead of using $(BIN).
run:
	@mkdir -p out; fail=0; \
	for src in $(SRC); do \
	  b=out/$${src%.cpp}.out; echo "-------"; echo "== $$src"; \
	  if $(CXX) $(CXXFLAGS) -I$(CECCO_INCLUDE) $$src -o $$b && timeout 10 ./$$b; then \
	    printf '\033[32mSUCCESS %s\033[0m\n' "$$src"; \
	  else printf '\033[31mFAIL %s\033[0m\n' "$$src"; fail=1; fi; \
	done; echo "-------"; exit $$fail

# @brief Remove the built binaries in out/.
# @note The generated .cpp files and out/ itself are kept.
clean:
	rm -f $(BIN)
.PHONY: all run clean generate
