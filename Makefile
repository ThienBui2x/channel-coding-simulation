# ------------------------------------------------------------------------------------ #
#  @file Makefile                                                                      #
#  @author Thien Bui Vinh                                                              #
#  Assisted-by: Mityl (Muse Spark 1.3)                                                 #
#  Assisted-by: Claude (Sonnet 5.5)                                                    #
#  @brief Build the Web CECCO WebAssembly module and manual C++ tests.                 #
#  @note CECCO_LIB and CECCO_WEB_ROOT are expected from the environment;               #
#        they are not set in this file. Field settings default to the                  #
#        binary prime field and can be overridden on the make command line,            #
#        e.g. make wasm EXTEND_FIELD=1 FIELD_ID=2 POLY_VEC="std::array{1,0,1,1}".      #
# ------------------------------------------------------------------------------------ #

# ------------------------------------------------------------------------------------ #
#  Structure:                                                                          #
#    1. Compilers And Inputs                                                           #
#    2. Outputs And Compiler Flags                                                     #
#    3. Field Configuration And Defines                                                #
#    4. Emscripten Flags                                                               #
#    5. WebAssembly Build Targets                                                      #
#    6. Manual C++ Test Build Target                                                   #
#    7. Cleaning Target                                                                #
# ------------------------------------------------------------------------------------ #

# ----------------------------- 1. Compilers And Inputs ------------------------------ #
# em++ builds the browser module; clang++-18 builds native test programs.
# Inputs use ?=, so a command-line or environment value wins over the default.
# SRC_BIN is declared only; no rule below uses it.
EMCC = em++
CXX = clang++-18

SRC_JS ?= $(CECCO_WEB_ROOT)/app_bind.cpp
SRC_BIN ?= $(CECCO_WEB_ROOT)/codes/build.cpp
OUT_DIR ?= $(CECCO_WEB_ROOT)/output

# -------------------------- 2. Outputs And Compiler Flags --------------------------- #
# OUT_JS is the modularized Emscripten output (module.wasm is written
# beside it). RES_BIN is declared only; no rule below writes result.json.
# CXXFLAGS is shared by the native and Emscripten builds. INCLUDES covers
# CECCO, this repo root (commons.hpp), codes/, and the MC test headers.
OUT_JS = $(OUT_DIR)/module.js
RES_BIN = $(OUT_DIR)/result.json

CXXFLAGS =                        \
  -O3                             \
  -std=c++20

INCLUDES =                        \
  -I$(CECCO_LIB)/cecco            \
  -I$(CECCO_WEB_ROOT)             \
  -I$(CECCO_WEB_ROOT)/codes       \
  -I$(CECCO_WEB_ROOT)/test/mc_simulation/include  \

# ------------------------ 3. Field Configuration And Defines ------------------------ #
# Compile-time field selection read by commons.hpp: FIELD_ID is the prime,
# EXTEND_FIELD switches to Ext<SUB, POLY_VEC>, and POLY_VEC holds the
# extension-polynomial coefficients. POLY_VEC is passed either way.
EXTEND_FIELD ?= 0
FIELD_ID ?= 2
POLY_VEC ?= std::array{1,0,1,1}

DEFINES =                         \
  -DEXTEND_FIELD=$(EXTEND_FIELD)	\
  -DFIELD_ID=$(FIELD_ID)				  \
  -DPOLY_VEC="$(POLY_VEC)"        \

# ------------------------------- 4. Emscripten Flags -------------------------------- #
# WebAssembly with exceptions and Embind, exported as the modularized
# createModule factory for web/worker use. Memory may grow from 128 MB;
# assertions stay on, and the stack is fixed at 8 MB.
EM_FLAGS =                        \
  $(CXXFLAGS)                     \
  -fwasm-exceptions               \
  -s WASM=1                       \
  -s MODULARIZE=1                 \
  -s EXPORT_NAME="createModule"   \
  -s DEFAULT_TO_CXX=1             \
  -s ASSERTIONS=1                 \
  -s ALLOW_MEMORY_GROWTH=1        \
  -s INITIAL_MEMORY=128MB         \
  -s STACK_SIZE=8MB               \
  -lembind                        \
  $(INCLUDES)                     \
  -s ENVIRONMENT=web,worker       \
  ${DEFINES}

# --------------------------- 5. WebAssembly Build Targets --------------------------- #
# @brief Build the WebAssembly module (the usual entry point).
# @note Phony alias for $(OUT_JS); the file target below does the work.
.PHONY: wasm 
wasm: 	${OUT_JS}

# @brief Compile $(SRC_JS) with em++ into $(OUT_DIR)/module.js.
# @note Depends only on $(SRC_JS): header or field-setting changes are
#        not tracked, so remove the output to force a rebuild.
$(OUT_JS): $(SRC_JS)
	@mkdir -p $(OUT_DIR)
	$(EMCC) $(SRC_JS) $(EM_FLAGS) -o $(OUT_JS)

# ------------------------- 6. Manual C++ Test Build Target -------------------------- #
# @brief Compile one .cpp file natively, e.g. make path/to/test.out.
#        $< is the first prerequisite (the .cpp), $@ is the target name,
#        and compiler stderr (2>) is redirected to the matching .log file.
# @note V=1 echoes the compile command; by default Q=@ hides it,
#        while the "[local] compiling" line and time output remain.
%.out: SHELL := /bin/bash
V ?= 0
ifeq ($(V),1)
  Q :=
else
  Q := @
endif

%.out: %.cpp
	@echo "[local] compiling $<"
	$(Q)time $(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) $< -o $@ 2> $*.log ;

# -------------------------------- 7. Cleaning Target -------------------------------- #
# @brief Remove $(OUT_DIR)/wasm.
# @note This does not remove module.js/module.wasm in $(OUT_DIR),
#              and clean-wasm is not declared .PHONY.
clean-wasm:
	rm -rf $(OUT_DIR)/wasm
