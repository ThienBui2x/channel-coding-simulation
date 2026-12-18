# MC simulation tests. Normally use ./run.sh "Your Name" [stem ...]
# (it derives FIELD_ID/POLY_VEC/EXTEND_FIELD from the case filename).
CXX = clang++-18
CXXFLAGS = -std=c++20 -O3
CECCO_WEB_ROOT ?= $(abspath ../..)
CECCO_INCLUDE ?= $(CECCO_LIB)/cecco
INCLUDES = -I$(CECCO_INCLUDE) -I$(CECCO_WEB_ROOT) \
           -I$(CECCO_WEB_ROOT)/codes -Iinclude
EXTEND_FIELD ?= 0
FIELD_ID ?= 2
POLY_VEC ?= std::array{1,0,1,1}
DEFINES = -DEXTEND_FIELD=$(EXTEND_FIELD) -DFIELD_ID=$(FIELD_ID) \
          -DPOLY_VEC="$(POLY_VEC)" -DCECCO_ERASURE_SUPPORT
out/%.out: cases/%.cpp | out log
	$(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) $< -o $@ 2> log/$*.log || { cat log/$*.log; exit 1; }
out log report:
	mkdir -p $@
clean:
	rm -rf out log
clean-reports:
	rm -rf report
.PHONY: clean clean-reports
