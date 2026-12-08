// Pure sidebar-label comparison for `control-v3 labels`.
//
// Normative coverage (reported, not reworded): WCAG 2.2
// https://www.w3.org/TR/WCAG22/
// - 3.2.3 Consistent Navigation (AA)
// - 3.2.4 Consistent Identification (AA)
// - 2.4.6 Headings and Labels (AA)
// - 4.1.2 Name, Role, Value (A)
// These criteria are normative when a policy adopts WCAG. Label wording
// guidance (short, clear, no vague verbs) is advisory only and is not
// asserted by this check; see LABEL_WORDING_NOTE.

export const WCAG_NAVIGATION = [
  {
    id: "3.2.3",
    title: "Consistent Navigation",
    level: "AA",
    covers:
      "every sidebar destination opens the same screen in the same order for every role",
  },
  {
    id: "3.2.4",
    title: "Consistent Identification",
    level: "AA",
    covers: "the sidebar label names the same screen everywhere it appears",
  },
  {
    id: "2.4.6",
    title: "Headings and Labels",
    level: "AA",
    covers: "the landed screen heading describes its purpose",
  },
  {
    id: "4.1.2",
    title: "Name, Role, Value",
    level: "A",
    covers:
      "each sidebar link exposes its name and current state to assistive technology",
  },
];

export const WCAG_SOURCE = "https://www.w3.org/TR/WCAG22/";

export const LABEL_WORDING_NOTE =
  "Label wording guidance (short, clear, no vague verbs) is advisory only and is not asserted by this check.";

export function normalizeLabel(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase();
}

// A sidebar entry matches when its declared label names the landed screen or
// the landed main heading. Anchors without a sidebar entry are not checked.
//
// View destinations: `/blowing` and `/blowing-documents` are two modes of one
// shared screen, so each landed heading names its own sidebar entry plus the
// unit (`Sổ quỹ Máy thổi`, `Chứng từ Máy thổi`, owned by glossary §13). The
// table below is the only place this exception lives; every other destination
// still needs exact equality. Both halves must match: a renamed sidebar entry
// or a heading that lands anywhere else still mismatches, so this table
// cannot silence a real drift.
export const VIEW_TITLES = {
  "/blowing": { declared: "Sổ quỹ", headings: ["Sổ quỹ Máy thổi"] },
  "/blowing-documents": {
    declared: "Chứng từ",
    headings: ["Chứng từ Máy thổi"],
  },
};

export function compareEntry(entry) {
  const declared = normalizeLabel(entry.declared);
  const screen = normalizeLabel(entry.screen);
  const heading = normalizeLabel(entry.heading);
  if (declared === "") {
    return {
      ...entry,
      match: false,
      reason: "the sidebar entry has no label text",
    };
  }
  if (declared === screen) {
    return {
      ...entry,
      match: true,
      reason: "declared label matches the landed screen",
    };
  }
  if (heading !== "" && declared === heading) {
    return {
      ...entry,
      match: true,
      reason: "declared label matches the landed heading",
    };
  }
  const accepted = VIEW_TITLES[entry.route];
  if (
    heading !== "" &&
    accepted !== undefined &&
    normalizeLabel(accepted.declared) === declared &&
    accepted.headings.some((title) => normalizeLabel(title) === heading)
  ) {
    return {
      ...entry,
      match: true,
      reason: "declared sidebar entry opens its documented view title",
    };
  }
  return {
    ...entry,
    match: false,
    reason: `declared ${JSON.stringify(entry.declared)} landed on screen ${JSON.stringify(entry.screen)} with heading ${JSON.stringify(entry.heading)}`,
  };
}
