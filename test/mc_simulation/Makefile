# ------------------------------------------------------------------------------------ #
#  @file test/mc_simulation/Makefile                                                   #
#  @author Thien Bui Vinh                                                              #
#  Assisted-by: Mityl (Muse Spark 1.3)                                                 #
#  Assisted-by: Claude (Sonnet 5.5)                                                    #
#  @brief Compile one Monte Carlo simulation case for the host machine.                #
#  @note Normally use ./run.sh "Your Name" [stem ...]; it derives                      #
#        FIELD_ID, POLY_VEC and EXTEND_FIELD from the case filename                    #
#        and runs the binary. Needs CECCO_LIB set and clang++-18.                      #
# ------------------------------------------------------------------------------------ #

# ------------------------------------------------------------------------------------ #
#  Structure:                                                                          #
#    1. Compiler, Paths And Includes                                                   #
#    2. Field Configuration And Defines                                                #
#    3. Case Build And Directory Targets                                               #
#    4. Cleaning Targets                                                               #
# ------------------------------------------------------------------------------------ #

# ------------------------- 1. Compiler, Paths And Includes -------------------------- #
# Includes cover CECCO, this repo root (commons.hpp), codes/, and the
# local include/ test headers. CECCO_WEB_ROOT defaults to the repo root.
CXX = clang++-18
CXXFLAGS = -std=c++20 -O3
CECCO_WEB_ROOT ?= $(abspath ../..)
CECCO_INCLUDE ?= $(CECCO_LIB)/cecco
INCLUDES = -I$(CECCO_INCLUDE) -I$(CECCO_WEB_ROOT) \
           -I$(CECCO_WEB_ROOT)/codes -Iinclude

# ------------------------ 2. Field Configuration And Defines ------------------------ #
# Defaults are the binary prime field; run.sh overrides all three per
# case. DEFINES also sets CECCO_ERASURE_SUPPORT, as commons.hpp does.
EXTEND_FIELD ?= 0
FIELD_ID ?= 2
POLY_VEC ?= std::array{1,0,1,1}
DEFINES = -DEXTEND_FIELD=$(EXTEND_FIELD) -DFIELD_ID=$(FIELD_ID) \
          -DPOLY_VEC="$(POLY_VEC)" -DCECCO_ERASURE_SUPPORT

# ----------------------- 3. Case Build And Directory Targets ------------------------ #
# @brief Compile cases/<stem>.cpp to out/<stem>.out.
#        Compiler stderr goes to log/<stem>.log and is printed on failure.
# @note Make does not track the -D field settings, so run.sh deletes
#        the old binary first to force a rebuild with new settings.
out/%.out: cases/%.cpp | out log
	$(CXX) $(CXXFLAGS) $(INCLUDES) $(DEFINES) $< -o $@ 2> log/$*.log || { cat log/$*.log; exit 1; }

# @brief Create the out/, log/ or report/ directory as needed.
# @note report/ holds the HTML reports written when cases run.
out log report:
	mkdir -p $@

# ------------------------------- 4. Cleaning Targets -------------------------------- #
# @brief Remove out/ and log/, keeping the reports.
clean:
	rm -rf out log

# @brief Remove report/ and its HTML reports.
clean-reports:
	rm -rf report
.PHONY: clean clean-reports
