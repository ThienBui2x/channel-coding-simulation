# Compiler
EMCC = emcc
CXX = clang++-18

# Inputs (can be overridden from CLI)
ROOT ?= /home/thienbui/Desktop/wa_ws/web-assembly-test
SRC = $(ROOT)/app_bind.cpp
OUT_DIR ?= $(ROOT)/output

# Output
OUT_JS = $(OUT_DIR)/module.js

# Compiling Flags
CXXFLAGS = \
  -O3 \
  -std=c++20

# Include Headers
INCLUDES = \
  -I/home/thienbui/Desktop/wa_ws/cecco \
  -I$(ROOT) \
  -I$(ROOT)/codes \
  -I$(ROOT)/cecco-golay-code \
  -I$(ROOT)/cecco-hamming-code \
  -I$(ROOT)/cecco-repetition-code

# Defined Macros for preprocessing - controlled by server!
# For local test only
DEFINES = \
  -DEXTEND_FIELD=1	\
  -DFIELD_ID=2		\
  -DPOLY_VEC=std::array{1,1,1}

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

###################### EMSCRIPTEN BUILD RULE ######################
$(OUT_JS): $(SRC)
	@mkdir -p $(OUT_DIR)
	$(EMCC) $(SRC) $(EM_FLAGS) -o $(OUT_JS)
###################################################################

###################### TEST .CPP BUILD RULE #######################
# $<       	: first prerequisite (the .cpp file in this case)
# $@       	: (output) target name (what you type after 'make')
# 2>		: redirect descripter for stderr (2) to .log file 
%.out: %.cpp
	$(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) $< -o $@ 2> $*.log

###################################################################

########################## CLEANING RULE ##########################
# If not defined OUT_DIR, all data in output/ will be deleted
clean-wasm:
	rm -rf $(OUT_DIR)
clean-codes:
	rm -f codes/*.out

clean-golay-code:
	rm -f cecco-golay-code/*.out

clean-hamming-code:
	rm -f cecco-hamming-code/*.out

clean-repetition-code:
	rm -f cecco-repetition-code/*.out

###################################################################