% Public entry point: \documentclass[english]{template/inuepresentation}.
% Use german for localized template labels, logos, and dates. Presentation text,
% plot labels, and acronym definitions must be translated in their source files.
% Metadata and content belong in main.tex; talk-specific packages in setup/packages.
% Language strings and logo selection are defined here; styling lives in layout.tex.
\NeedsTeXFormat{LaTeX2e}
\ProvidesClass{template/inuepresentation}[2026/10/04 INUE Beamer presentation]
% English uses American date order; German uses current German spelling.
\def\inuepresentation@language{american}
\DeclareOption{english}{\def\inuepresentation@language{american}}
\DeclareOption{german}{\def\inuepresentation@language{ngerman}}
% Keep the former Babel option names working in existing presentations.
\DeclareOption{american}{\def\inuepresentation@language{american}}
\DeclareOption{ngerman}{\def\inuepresentation@language{ngerman}}
\DeclareOption*{\PassOptionsToClass{\CurrentOption}{beamer}}
\ProcessOptions*\relax
% Babel also reads global class options (the raw list in newer releases).
% Remove our aliases from both lists so it receives
% only the canonical language passed below (never english AND american).
\@for\inuepresentation@option:=english,american,german,ngerman\do{%
  \edef\inuepresentation@remove{\noexpand\@removeelement{\inuepresentation@option}%
    {\@classoptionslist}\noexpand\@classoptionslist}%
  \inuepresentation@remove
  \@ifundefined{@raw@classoptionslist}{}{%
    \edef\inuepresentation@remove{\noexpand\@removeelement{\inuepresentation@option}%
      {\@raw@classoptionslist}\noexpand\@raw@classoptionslist}%
    \inuepresentation@remove
  }%
}
% Allow Computer Modern and lasy symbols at Beamer's fractional font sizes.
\RequirePackage{fix-cm}
\LoadClass[9pt]{beamer}
\def\tightlayout{1}

\RequirePackage{times}
\renewcommand{\familydefault}{\sfdefault}
% \RequirePackage[sfdefault]{roboto} % Suggested alternative font with a more comfortable baseline.
\RequirePackage[scaled]{helvet} % if using pdfLaTeX, this command uses the font "Helvetica" instead of default "CMU Sans Serif"
\RequirePackage[T1]{fontenc}
\RequirePackage{multirow, multicol}

%% If another font is desired, uncomment the following lines and compile with XeLaTeX:
%\RequirePackage{fontspec} 
%\setsansfont{Arial}%{CMU Sans Serif}
%\setmainfont{Times New Roman}%{CMU Serif}
%\setmonofont{Consolas}%{CMU Typewriter Text}

\RequirePackage[utf8]{inputenc}
\setcounter{secnumdepth}{1}
\setcounter{tocdepth}{1} 
\RequirePackage{amsmath}
\RequirePackage{amssymb}
% Use LaTeX's Computer Modern math fonts, as in standard IEEEtran.
\RequirePackage{circuitikz}
\RequirePackage[nolist]{acronym}
\expandafter\PassOptionsToPackage\expandafter{\inuepresentation@language}{babel}
\RequirePackage{babel}
\def\inuepresentation@german{ngerman}
\ifx\inuepresentation@language\inuepresentation@german
  \newcommand{\inueagendatitle}{Gliederung}
  \newcommand{\inuereferencestitle}{Literatur}
  \newcommand{\mastersThesis}{Masterarbeit}
  \newcommand{\bachelorsThesis}{Bachelorarbeit}
  \newcommand{\researchThesis}{Forschungsarbeit}
  \newcommand{\inueheaderlogofile}{template/assets/inue_logo_de.pdf}
  \newcommand{\inuetitlelogofile}{template/assets/inue_logo_prof_de.pdf}
  \def\inuepresentation@institutename{Institut f\"ur Nachrichten\"ubertragung, Universit\"at Stuttgart}
  \def\inuepresentation@advisorlabel{Betreuer}
  \def\inuepresentation@advisorslabel{Betreuer}
  \newcommand{\inuethankyoutext}{Vielen Dank f\"ur Ihre Aufmerksamkeit!}
\else
  \newcommand{\inueagendatitle}{Outline}
  \newcommand{\inuereferencestitle}{References}
  \newcommand{\mastersThesis}{Master's Thesis}
  \newcommand{\bachelorsThesis}{Bachelor's Thesis}
  \newcommand{\researchThesis}{Research Thesis}
  \newcommand{\inueheaderlogofile}{template/assets/inue_logo_en.pdf}
  \newcommand{\inuetitlelogofile}{template/assets/inue_logo_prof_en.pdf}
  \def\inuepresentation@institutename{Institute of Telecommunications, University of Stuttgart}
  \def\inuepresentation@advisorlabel{Advisor}
  \def\inuepresentation@advisorslabel{Advisors}
  \newcommand{\inuethankyoutext}{Thank You for Your Attention!}
\fi
\RequirePackage{rotating}
\RequirePackage[dash,dot]{dashundergaps}
\RequirePackage{graphicx}
\RequirePackage{xparse}
\RequirePackage{verbatim}
\RequirePackage{calc}
\RequirePackage{ifthen}
\RequirePackage{xifthen}
\RequirePackage{cancel}
\RequirePackage{bm}
% Use Beamer's native citations to preserve author-year labels and hyperlinks.
% The cite package conflicts with Beamer and can print bibliography keys instead.
\RequirePackage{relsize}
\RequirePackage{colortbl}
% Recent colortbl versions use this helper for paragraph columns. Older
% array versions use \insert@column for all columns and lack the helper.
% Preserve the native implementation when the installed array provides it.
\@ifundefined{insert@pcolumn}{\let\insert@pcolumn\insert@column}{}
\RequirePackage{multimedia}
\RequirePackage{subcaption}
\RequirePackage{comment}
\RequirePackage{xcolor}
\RequirePackage{amsbsy, latexsym}
\RequirePackage{pifont}

\RequirePackage{tikz}
\input{template/assets/tikzlibrarydsp_code.tex}
\usetikzlibrary{chains}
\usetikzlibrary{patterns}
\RequirePackage{pgfplots}
\pgfplotsset{compat=1.18}
\usetikzlibrary{arrows,shapes,graphs,graphs.standard,quotes,arrows.meta,decorations.markings}
\usetikzlibrary{matrix}
\tikzset{>=latex}

\input{template/layout}	% INUE layout and navigation

% Keep author underlining on slides while storing plain names in PDF metadata.
\pdfstringdefDisableCommands{\def\underline#1{#1}}

\newcommand{\typeOfWork}{}
\newcommand{\presentationtype}[1]{\renewcommand{\typeOfWork}{#1}}
% Both commands fill Beamer's existing institute slot on the title page.
\makeatletter
\let\inuepresentation@setinstitute\institute
\renewcommand{\institute}{%
  \inuepresentation@setinstitute{\inuepresentation@institutename}}
\ExplSyntaxOn
\box_new:N \l__inue_title_name_box
\cs_new_protected:Npn \__inue_print_title_name:n #1 {
  \leavevmode
  \hbox_set:Nn \l__inue_title_name_box {\tl_trim_spaces:n {#1}}
  \dim_compare:nNnTF {\box_wd:N \l__inue_title_name_box} > {\linewidth}
    {\resizebox{\linewidth}{!}{\box_use:N \l__inue_title_name_box}}
    {\box_use:N \l__inue_title_name_box}
}

\tl_new:N \l__inue_author_list_tl
\seq_new:N \l__inue_authors_seq
\cs_new_protected:Npn \__inue_print_author:w #1\q_stop {
  \__inue_print_title_name:n {#1}
}
\NewDocumentCommand{\__inue_author_newline:}{s o}{
  \use:x {\exp_not:N \\ \IfBooleanT{#1}{*} \IfValueT{#2}{[\exp_not:n{#2}]}}
  \__inue_print_author:w
}
\cs_new_protected:Npn \inueinserttitleauthors {
  \cs_set_eq:NN \inst \beamer@insttitle
  \cs_set_eq:NN \and \beamer@andtitle
  \seq_map_inline:Nn \l__inue_authors_seq {##1\q_stop}
}
\cs_new_eq:NN \inuepresentation@setauthor \author
\RenewDocumentCommand{\author}{o +m}{
  \IfNoValueTF{#1}{\inuepresentation@setauthor{#2}}
    {\inuepresentation@setauthor[#1]{#2}}
  \seq_clear:N \l__inue_authors_seq
  \tl_if_blank:nF {#2} {
    % Keep separators between the boxes. Braced commas stay within a name.
    \tl_set:Nn \l__inue_author_list_tl {\__inue_print_author:w #2}
    \tl_replace_all:Nnn \l__inue_author_list_tl {,}
      {,\__inue_author_split:\space\__inue_print_author:w}
    \tl_replace_all:Nnn \l__inue_author_list_tl {\and}
      {\__inue_author_split:\beamer@andtitle\__inue_print_author:w}
    \tl_replace_all:Nnn \l__inue_author_list_tl {\\}
      {\__inue_author_split:\__inue_author_newline:}
    \seq_set_split:NnV \l__inue_authors_seq {\__inue_author_split:} \l__inue_author_list_tl
  }
}

\seq_new:N \l__inue_advisors_seq
\cs_new:Npn \inuepresentation@advisorheading {
  \int_compare:nNnTF {\seq_count:N \l__inue_advisors_seq} = {1}
    {\inuepresentation@advisorlabel}
    {\inuepresentation@advisorslabel}
  :
}
\cs_new_protected:Npn \inuepresentation@printadvisors {
  \seq_if_empty:NF \l__inue_advisors_seq {
    \group_begin:
    \fontsize{7.5}{10}\selectfont
    \seq_map_indexed_inline:Nn \l__inue_advisors_seq {
      \int_compare:nNnT {##1} > {1} {\space}
      % Keep each name with its punctuation, and the label with the first name.
      \__inue_print_title_name:n {
        \int_compare:nNnT {##1} = {1} {\inuepresentation@advisorheading\space}
        ##2
        \int_compare:nNnT {##1} < {\seq_count:N \l__inue_advisors_seq} {,}
      }
    }
    \group_end:
  }
}
\NewDocumentCommand{\advisors}{m}{
  \seq_set_from_clist:Nn \l__inue_advisors_seq {#1}
  \inuepresentation@setinstitute{\inuepresentation@printadvisors}
}
\ExplSyntaxOff
\makeatother
\input{template/closing}

\DeclareMathOperator*{\maxstar}{max^\ast}
\DeclareMathOperator*\bigboxplus{\ensuremath{\boxplus}}



% Original document initialization, kept here so entry files contain only
% presentation details and slide content.
\AtBeginDocument{%
  \renewcommand{\makebeamertitle}{}%
}
