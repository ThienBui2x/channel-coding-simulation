# Compiler
EMCC = em++
CXX = clang++-18

# Inputs (can be overridden from CLI)
SRC_JS ?= $(CECCO_WEB_ROOT)/app_bind.cpp
SRC_BIN ?= $(CECCO_WEB_ROOT)/codes/build.cpp
OUT_DIR ?= $(CECCO_WEB_ROOT)/output

OUT_TEST_DIR ?= $(CECCO_WEB_ROOT)/codes/test
TEST_LOG_DIR := $(OUT_TEST_DIR)/log
TEST_BIN_DIR := $(OUT_TEST_DIR)/out
TEST_REPORT_DIR ?= $(OUT_TEST_DIR)/report

# Output
OUT_JS = $(OUT_DIR)/module.js
OUT_BIN = $(OUT_DIR)/build.out
LOG_BIN = $(OUT_DIR)/build.log
RES_BIN = $(OUT_DIR)/result.json

# Native C++ Compiling Flags
CXXFLAGS =                        \
  -O3                             \
  -std=c++20

# Include Headers
INCLUDES =                        \
  -I$(CECCO_LIB)/cecco            \
  -I$(CECCO_WEB_ROOT)             \
  -I$(CECCO_WEB_ROOT)/codes       \
  -I$(CECCO_WEB_ROOT)/codes/test  \

EXTEND_FIELD ?= 1
FIELD_ID ?= 2
POLY_VEC ?= std::array{1,1,1,1,1}

DEFINES =                         \
  -DEXTEND_FIELD=$(EXTEND_FIELD)	\
  -DFIELD_ID=$(FIELD_ID)				  \
  -DPOLY_VEC="$(POLY_VEC)"        \

# Flags
EM_FLAGS =                        \
  $(CXXFLAGS)                     \
  -fwasm-exceptions               \
  -s WASM=1                       \
  -s MODULARIZE=1                 \
  -s EXPORT_NAME="createModule"   \
  -s DEFAULT_TO_CXX=1             \
  -s ASSERTIONS=2                 \
  -s ALLOW_MEMORY_GROWTH=1        \
  -s INITIAL_MEMORY=64MB          \
  -lembind                        \
  $(INCLUDES)                     \
  -s ENVIRONMENT=web,worker       \
  ${DEFINES}

# Make rules
.PHONY: wasm native
wasm: 	${OUT_JS}
native: ${OUT_BIN}

###################### EMSCRIPTEN BUILD RULE ######################
$(OUT_JS): $(SRC_JS)
	@mkdir -p $(OUT_DIR)
	$(EMCC) $(SRC_JS) $(EM_FLAGS) -o $(OUT_JS)
###################################################################

###################### NATIVE BUILD RULE ######################
$(OUT_BIN): $(SRC_BIN)
	@mkdir -p $(OUT_DIR)
	$(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) -DRESULT_PATH=\"${RES_BIN}\" $< -o $@ 2> $(LOG_BIN)
###################################################################

################## MANUAL TEST .CPP BUILD RULE ####################
# $<       	: first prerequisite (the .cpp file in this case)
# $@       	: (output) target name (what you type after 'make')
# 2>		: redirect descripter for stderr (2) to .log file 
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

###################################################################

################ AUTOMATIC TEST .CPP BUILD RULE ###################
$(TEST_BIN_DIR)/%.out: $(OUT_TEST_DIR)/%.cpp | $(TEST_BIN_DIR) $(TEST_LOG_DIR)
	@echo "[local] compiling $<"
	$(Q)time $(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) $< -o $@ 2> $(TEST_LOG_DIR)/$*.log || { cat $(TEST_LOG_DIR)/$*.log; exit 1; }

$(TEST_BIN_DIR) $(TEST_LOG_DIR):
	mkdir -p $@
###################################################################

########################## CLEANING RULE ##########################
clean-wasm:
	rm -rf $(OUT_DIR)/wasm
clean-native:
	rm -rf $(OUT_DIR)/native
clean-tests:
	rm -rf $(TEST_BIN_DIR) $(TEST_LOG_DIR)  
clean-reports:
	rm -rf $(TEST_REPORT_DIR)
clean-all:
	rm -rf $(OUT_DIR)
###################################################################