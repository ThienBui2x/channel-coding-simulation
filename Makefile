# Compiler
EMCC = emcc
CXX = clang++-18

# Inputs (can be overridden from CLI)
ROOT ?= /home/thienbui/Desktop/wa_ws/web-assembly-test
SRC_JS ?= $(ROOT)/app_bind.cpp
SRC_BIN ?= $(ROOT)/codes/build.cpp
OUT_DIR ?= $(ROOT)/output

# Output
OUT_JS = $(OUT_DIR)/module.js
OUT_BIN = $(OUT_DIR)/build.out
LOG_BIN = $(OUT_DIR)/build.log
RES_BIN = $(OUT_DIR)/result.json

# Compiling Flags
CXXFLAGS = \
  -O3 \
  -std=c++20

# Include Headers
INCLUDES = \
  -I/home/thienbui/Desktop/wa_ws/cecco \
  -I$(ROOT) \
  -I$(ROOT)/codes \

# Defined Macros for preprocessing - controlled by server!
# For local test only
#   -DOCTAL_LIST={5,7}
DEFINES = \
  -DEXTEND_FIELD=1					\
  -DFIELD_ID=2						\
  -DPOLY_VEC="std::array{1,1,1}"	\
  -DK_CC=2							\
  -DOCTAL_LIST="Matrix<Polynomial<F>>({{Polynomial<F>(1),Polynomial<F>(0),Polynomial<F>({1,2})},{Polynomial<F>(0),Polynomial<F>(1),Polynomial<F>({2,1})}})"

# Flags
EM_FLAGS = \
  $(CXXFLAGS) \
  -s WASM=1 \
  -s MODULARIZE=1 \
  -s EXPORT_NAME="createModule" \
  -s NO_DISABLE_EXCEPTION_CATCHING \
  -s ASSERTIONS=2 \
  -s ALLOW_MEMORY_GROWTH=1 \
  -s INITIAL_MEMORY=64MB \
  -lembind \
  $(INCLUDES) \
  -s ENVIRONMENT=web,worker \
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

###################### TEST .CPP BUILD RULE #######################
# $<       	: first prerequisite (the .cpp file in this case)
# $@       	: (output) target name (what you type after 'make')
# 2>		: redirect descripter for stderr (2) to .log file 
%.out: %.cpp
	$(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) $< -o $@ 2> $*.log

###################################################################

########################## CLEANING RULE ##########################
clean-wasm:
	rm -rf $(OUT_DIR)/wasm
clean-native:
	rm -rf $(OUT_DIR)/native
clean-all:
	rm -rf $(OUT_DIR)
###################################################################