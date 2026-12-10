// Conventional Commits, so releases and the changelog can be generated from the history.
// Format: type(scope)?: subject, for example "feat(catalog): add variant sources".

// Six early commits, already public, have headers over the 100 character limit. Rewriting a
// published history is worse than excusing them; every new commit must keep to the limit.
const LONG_HEADERS_BEFORE_CI = [
  "perf: read_project pages itself when a project does not fit one answer",
  "feat(examples): schwibbogen with template and a flat star",
  "feat(materials): thickness rules, switching variants with sheet note",
  "feat(checks): checks for outside bounds, sheet format, loose islands",
  "feat(studio): objects in the editor — group, enter, move, scale",
  "docs(plan): add market overview and adopt Immer history",
];

export default {
  extends: ["@commitlint/config-conventional"],
  ignores: [(message) => LONG_HEADERS_BEFORE_CI.some((header) => message.startsWith(header))],
  rules: {
    // Bodies hold URLs and pasted output; do not fail on their line length.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
    // Proper names and commands appear in subjects; do not force lower case.
    "subject-case": [0],
  },
};
