CXX ?= g++
CXXFLAGS ?= -std=c++20 -O2 -Wall
CECCO_INCLUDE ?= ../../codes
SRC := $(wildcard out/*.cpp)
BIN := $(SRC:.cpp=)
all: $(BIN)
out/%: out/%.cpp
	$(CXX) $(CXXFLAGS) -I$(CECCO_INCLUDE) $< -o $@
run: all
	@for b in $(BIN); do echo "== $$b"; timeout 10 ./$$b || echo "FAIL $$b"; done
clean:
	rm -f $(BIN)
.PHONY: all run clean
