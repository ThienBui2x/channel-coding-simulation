const select = document.getElementById("code-select");
const shared = document.getElementById("shared-fields");

const sections = {
    repetition: document.getElementById("repetition-fields"),
    hamming: document.getElementById("hamming-fields"),
    golay: document.getElementById("golay-fields")
};

select.addEventListener("change", function () {
    const value = this.value;

    // Hide all sections
    Object.values(sections).forEach(sec => sec.style.display = "none");
    shared.style.display = "none";

    if (!value) return;

    // Show shared fields
    shared.style.display = "block";

    // Show selected section
    if (sections[value]) {
        sections[value].style.display = "block";
    }
});