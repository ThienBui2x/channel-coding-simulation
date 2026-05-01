# Compiler
EMCC = emcc
CXX = g++

# Inputs (can be overridden from CLI)
ROOT ?= /home/thienbui/Desktop/wa_ws/web-assembly-test
SRC = $(ROOT)/app_bind.cpp
X ?= 2	# Binary finite field
OUT_DIR = $(ROOT)/output

# Output
OUT_JS = $(OUT_DIR)/module.js

# Compiling Flags
CXXFLAGS = \
  -O3 \
  -std=c++20 

# Include Headers
INCLUDES = \
  -I$(ROOT)/hello-code 

# Defined Macros for preprocessing
DEFINES = \
  -DUSER_ID=$(X)

# Flags
EM_FLAGS = \
  $(CXXFLAGS) \
  -s WASM=1 \
  -s MODULARIZE=1 \
  -s EXPORT_NAME="createModule" \
  -lembind \
  $(INCLUDES) \
  -s ENVIRONMENT=web \
  $(DEFINES)

###################### EMSCRIPTEN BUILD RULE ######################
$(OUT_JS): $(SRC)
	@mkdir -p $(OUT_DIR)
	$(EMCC) $(SRC) $(EM_FLAGS) -o $(OUT_JS)
###################################################################

###################### TEST .CPP BUILD RULE #######################
.PHONY: hello-code clean-hello-code 

# $<       : first prerequisite (the .cpp file in this case)
# $@       : target name (what you type after 'make')
%.out: %.cpp
	$(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) $< -o $@

hello-code:
	$(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) \
	hello-code/hello.cpp \
	-o hello-code/hello.out
###################################################################

########################## CLEANING RULE ##########################
# If not defined OUT_DIR, all data in output/ will be deleted
clean-wasm:
	rm -rf $(OUT_DIR)

clean-hello-code:
	rm -f hello-code/*.out

###################################################################