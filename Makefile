# Compiler
EMCC = emcc
CXX = g++

# Inputs (can be overridden from CLI)
ROOT ?= /home/thienbui/Desktop/wa_ws/web-assembly-test
SRC = $(ROOT)/app_bind.cpp
OUT_DIR ?= $(ROOT)/output

# For Local tests only
F ?= 2	# Finite prime field (binary at default)

# Output
OUT_JS = $(OUT_DIR)/module.js

# Compiling Flags
CXXFLAGS = \
  -O3 \
  -std=c++20 \
  -fpermissive

# Include Headers
INCLUDES = \
  -I/home/thienbui/Desktop/wa_ws/cecco \
  -I$(ROOT) \
  -I$(ROOT)/cecco-golay-code \
  -I$(ROOT)/cecco-hamming-code \
  -I$(ROOT)/cecco-repetition-code

# Defined Macros for preprocessing - controlled by server!
# For local test only
DEFINES = \
  -DFIELD_ID=$(F) 

# Flags
EM_FLAGS = \
  $(CXXFLAGS) \
  -s WASM=1 \
  -s MODULARIZE=1 \
  -s EXPORT_NAME="createModule" \
  -s NO_DISABLE_EXCEPTION_CATCHING \
  -s ASSERTIONS=2 \
  -lembind \
  $(INCLUDES) \
  -s ENVIRONMENT=web \
  ${DEFINES}

###################### EMSCRIPTEN BUILD RULE ######################
$(OUT_JS): $(SRC)
	@mkdir -p $(OUT_DIR)
	$(EMCC) $(SRC) $(EM_FLAGS) -o $(OUT_JS)
###################################################################

###################### TEST .CPP BUILD RULE #######################
# $<       : first prerequisite (the .cpp file in this case)
# $@       : target name (what you type after 'make')
%.out: %.cpp
	$(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) $< -o $@

###################################################################

########################## CLEANING RULE ##########################
# If not defined OUT_DIR, all data in output/ will be deleted
clean-wasm:
	rm -rf $(OUT_DIR)

clean-golay-code:
	rm -f cecco-golay-code/*.out

clean-hamming-code:
	rm -f cecco-hamming-code/*.out

clean-repetition-code:
	rm -f cecco-repetition-code/*.out

###################################################################