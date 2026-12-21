// CLAUDE.md §8 tokens for the app. Same values as the website's globals.css.
export const colors = {
  paper: "#F6F1E7",
  ink: "#1C1917",
  inkSoft: "#57534E",
  accent: "#E85D3F",
  accentSoft: "#F2C6B5",
  indigo: "#312E81",
  /** border border-ink/10 */
  line: "rgba(28, 25, 23, 0.10)",
  /** bg-ink/[0.05] */
  wash: "rgba(28, 25, 23, 0.05)",
} as const;

export const radius = { sm: 8, card: 12, pill: 999 } as const;

/** Font families as loaded in src/app/_layout.tsx. Display never below 20px. */
export const fonts = {
  display: "BricolageGrotesque_800ExtraBold",
  displayBold: "BricolageGrotesque_700Bold",
  sans: "Gabarito_400Regular",
  sansMedium: "Gabarito_500Medium",
  sansBold: "Gabarito_700Bold",
  mono: "SpaceMono_400Regular",
  monoBold: "SpaceMono_700Bold",
} as const;
