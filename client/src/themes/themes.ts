export interface ThemePalette {
  bg: string;
  surface: string;
  surfaceHover: string;
  text: string;
  sub: string;
  subAlt: string;
  accent: string;
  accentHover: string;
  error: string;
  errorExtra: string;
  caret: string;
  border: string;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  isDark: boolean;
  palette: ThemePalette;
}

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: "midnight",
    name: "Midnight",
    isDark: true,
    palette: {
      bg: "#111318",
      surface: "#191d26",
      surfaceHover: "#222734",
      text: "#e6ecf5",
      sub: "#6d7891",
      subAlt: "#4b5468",
      accent: "#38bdf8",
      accentHover: "#7dd3fc",
      error: "#f87171",
      errorExtra: "#b91c1c",
      caret: "#38bdf8",
      border: "#262c3b",
    },
  },
  {
    id: "paper",
    name: "Paper",
    isDark: false,
    palette: {
      bg: "#f6f1e7",
      surface: "#ece5d7",
      surfaceHover: "#e2d8c5",
      text: "#26221d",
      sub: "#8a7e6e",
      subAlt: "#a99e8e",
      accent: "#c2410c",
      accentHover: "#ea580c",
      error: "#b91c1c",
      errorExtra: "#7f1d1d",
      caret: "#c2410c",
      border: "#d8ceb8",
    },
  },
  {
    id: "forest",
    name: "Pine",
    isDark: true,
    palette: {
      bg: "#101a16",
      surface: "#17251f",
      surfaceHover: "#20332b",
      text: "#e2efe8",
      sub: "#6b8a7b",
      subAlt: "#4a6357",
      accent: "#34d399",
      accentHover: "#6ee7b7",
      error: "#fb7185",
      errorExtra: "#be123c",
      caret: "#fbbf24",
      border: "#263c33",
    },
  },
  {
    id: "cobalt",
    name: "Harbor",
    isDark: true,
    palette: {
      bg: "#0e172a",
      surface: "#15213b",
      surfaceHover: "#1e2e4f",
      text: "#e8eefc",
      sub: "#6e82ab",
      subAlt: "#4d5f82",
      accent: "#fbbf24",
      accentHover: "#fcd34d",
      error: "#f87171",
      errorExtra: "#dc2626",
      caret: "#fbbf24",
      border: "#243558",
    },
  },
  {
    id: "ember",
    name: "Ember",
    isDark: true,
    palette: {
      bg: "#171312",
      surface: "#231c1a",
      surfaceHover: "#2f2522",
      text: "#f3ebe8",
      sub: "#8f7a73",
      subAlt: "#66544e",
      accent: "#fb923c",
      accentHover: "#fdba74",
      error: "#f43f5e",
      errorExtra: "#9f1239",
      caret: "#fb923c",
      border: "#362b28",
    },
  },
  {
    id: "nordic",
    name: "Glacier",
    isDark: true,
    palette: {
      bg: "#1d222b",
      surface: "#262d38",
      surfaceHover: "#303947",
      text: "#e5edf5",
      sub: "#7e8ca1",
      subAlt: "#5c687a",
      accent: "#67e8f9",
      accentHover: "#a5f3fc",
      error: "#f28b82",
      errorExtra: "#c5221f",
      caret: "#67e8f9",
      border: "#36404f",
    },
  },
  {
    id: "sandstone",
    name: "Sandstone",
    isDark: false,
    palette: {
      bg: "#f2efe9",
      surface: "#e6e1d6",
      surfaceHover: "#dad3c4",
      text: "#1f2933",
      sub: "#6d7882",
      subAlt: "#98a2ab",
      accent: "#0f766e",
      accentHover: "#0d9488",
      error: "#c81e1e",
      errorExtra: "#7f1d1d",
      caret: "#0f766e",
      border: "#d1cab9",
    },
  },
  {
    id: "plum",
    name: "Dusk Plum",
    isDark: true,
    palette: {
      bg: "#1a1322",
      surface: "#251c30",
      surfaceHover: "#312540",
      text: "#f0e8f7",
      sub: "#8f7ba3",
      subAlt: "#665678",
      accent: "#c084fc",
      accentHover: "#d8b4fe",
      error: "#fb7185",
      errorExtra: "#be123c",
      caret: "#f9a8d4",
      border: "#3b2c4c",
    },
  },
  {
    id: "espresso",
    name: "Roast",
    isDark: true,
    palette: {
      bg: "#181310",
      surface: "#241c17",
      surfaceHover: "#30261f",
      text: "#efe7df",
      sub: "#917d6e",
      subAlt: "#69574b",
      accent: "#d6a46f",
      accentHover: "#e4bf97",
      error: "#e86a6a",
      errorExtra: "#a33030",
      caret: "#d6a46f",
      border: "#3b2e26",
    },
  },
  {
    id: "seafoam",
    name: "Lagoon",
    isDark: true,
    palette: {
      bg: "#0f1c20",
      surface: "#16282e",
      surfaceHover: "#1f373f",
      text: "#e2f2f5",
      sub: "#6a8e96",
      subAlt: "#4b6970",
      accent: "#2dd4bf",
      accentHover: "#5eead4",
      error: "#fb7185",
      errorExtra: "#be123c",
      caret: "#2dd4bf",
      border: "#253e47",
    },
  },
  {
    id: "mono",
    name: "Obsidian",
    isDark: true,
    palette: {
      bg: "#0c0c0d",
      surface: "#161618",
      surfaceHover: "#222226",
      text: "#f4f4f5",
      sub: "#71717a",
      subAlt: "#4f4f57",
      accent: "#e4e4e7",
      accentHover: "#ffffff",
      error: "#ef4444",
      errorExtra: "#991b1b",
      caret: "#f4f4f5",
      border: "#2a2a30",
    },
  },
  {
    id: "daybreak",
    name: "Daybreak",
    isDark: false,
    palette: {
      bg: "#f8fafc",
      surface: "#eef2f7",
      surfaceHover: "#e2e8f0",
      text: "#0f172a",
      sub: "#64748b",
      subAlt: "#94a3b8",
      accent: "#2563eb",
      accentHover: "#1d4ed8",
      error: "#dc2626",
      errorExtra: "#991b1b",
      caret: "#2563eb",
      border: "#cbd5e1",
    },
  },
  {
    id: "botanical",
    name: "Botanical",
    isDark: false,
    palette: {
      bg: "#f0f5f1",
      surface: "#e2ebe4",
      surfaceHover: "#d4e1d7",
      text: "#182c21",
      sub: "#607c6b",
      subAlt: "#88a393",
      accent: "#15803d",
      accentHover: "#166534",
      error: "#b91c1c",
      errorExtra: "#7f1d1d",
      caret: "#15803d",
      border: "#c7d6ca",
    },
  },
  {
    id: "horizon",
    name: "Horizon",
    isDark: true,
    palette: {
      bg: "#131320",
      surface: "#1c1c2e",
      surfaceHover: "#272740",
      text: "#ececf7",
      sub: "#7b7ba3",
      subAlt: "#565678",
      accent: "#f472b6",
      accentHover: "#f9a8d4",
      error: "#f87171",
      errorExtra: "#b91c1c",
      caret: "#fbbf24",
      border: "#2e2e4a",
    },
  },
];

export const DEFAULT_CUSTOM_PALETTE: ThemePalette = { ...THEMES[0].palette };

export const FONT_OPTIONS = [
  { id: "JetBrains Mono", label: "JetBrains Mono", css: '"JetBrains Mono", ui-monospace, monospace' },
  { id: "Fira Code", label: "Fira Code", css: '"Fira Code", ui-monospace, monospace' },
  { id: "IBM Plex Mono", label: "IBM Plex Mono", css: '"IBM Plex Mono", ui-monospace, monospace' },
  { id: "Space Mono", label: "Space Mono", css: '"Space Mono", ui-monospace, monospace' },
  { id: "System Mono", label: "System Mono", css: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
] as const;

export function getThemeById(id: string): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function applyThemePalette(palette: ThemePalette, fontId: string, reducedMotion: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--kf-bg", palette.bg);
  root.style.setProperty("--kf-surface", palette.surface);
  root.style.setProperty("--kf-surface-hover", palette.surfaceHover);
  root.style.setProperty("--kf-text", palette.text);
  root.style.setProperty("--kf-sub", palette.sub);
  root.style.setProperty("--kf-sub-alt", palette.subAlt);
  root.style.setProperty("--kf-accent", palette.accent);
  root.style.setProperty("--kf-accent-hover", palette.accentHover);
  root.style.setProperty("--kf-error", palette.error);
  root.style.setProperty("--kf-error-extra", palette.errorExtra);
  root.style.setProperty("--kf-caret", palette.caret);
  root.style.setProperty("--kf-border", palette.border);

  const font = FONT_OPTIONS.find((f) => f.id === fontId) ?? FONT_OPTIONS[0];
  root.style.setProperty("--kf-font-mono", font.css);

  if (reducedMotion) {
    root.classList.add("reduced-motion");
  } else {
    root.classList.remove("reduced-motion");
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", palette.bg);
  }
}
