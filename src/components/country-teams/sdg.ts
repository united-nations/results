/** Official SDG colours (as in the UN INFO export) and short names. */
export const sdgs: Record<number, { color: string; name: string }> = {
  1: { color: "#e5243b", name: "No poverty" },
  2: { color: "#dda63a", name: "Zero hunger" },
  3: { color: "#4c9f38", name: "Good health" },
  4: { color: "#c5192d", name: "Quality education" },
  5: { color: "#ff3a21", name: "Gender equality" },
  6: { color: "#26bde2", name: "Clean water" },
  7: { color: "#fcc30b", name: "Clean energy" },
  8: { color: "#a21942", name: "Decent work" },
  9: { color: "#fd6925", name: "Industry and innovation" },
  10: { color: "#dd1367", name: "Reduced inequalities" },
  11: { color: "#fd9d24", name: "Sustainable cities" },
  12: { color: "#bf8b2e", name: "Responsible consumption" },
  13: { color: "#3f7e44", name: "Climate action" },
  14: { color: "#0a97d9", name: "Life below water" },
  15: { color: "#56c02b", name: "Life on land" },
  16: { color: "#00689d", name: "Peace and justice" },
  17: { color: "#19486a", name: "Partnerships" },
};

export const noSdgColor = "#8a8f98";

/** Light SDG goals (yellow, orange) need dark text on their colour. */
export function sdgInk(goal: number) {
  return [2, 7, 9, 11].includes(goal) ? "#1f2328" : "#ffffff";
}

/** Text colour of an SDG on white with AA contrast. */
export function sdgText(goal: number) {
  const dark: Record<number, string> = {
    2: "#8a6414",
    6: "#0b7896",
    7: "#8a6a00",
    9: "#b2440f",
    11: "#a35d07",
    12: "#87611f",
    14: "#08739f",
    15: "#3a7f1c",
    5: "#d02a12",
    3: "#3b7d2b",
    13: "#3f7e44",
  };
  return dark[goal] ?? sdgs[goal]?.color ?? noSdgColor;
}
