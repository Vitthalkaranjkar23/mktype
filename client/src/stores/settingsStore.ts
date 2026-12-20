import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CaretStyle, TestConfig } from "../engine/types";
import { DEFAULT_TEST_CONFIG } from "../engine/types";
import type { SoundProfile } from "../lib/audio";
import {
  applyThemePalette,
  DEFAULT_CUSTOM_PALETTE,
  getThemeById,
  type ThemePalette,
} from "../themes/themes";

export interface SettingsData {
  themeId: string;
  useCustomTheme: boolean;
  customPalette: ThemePalette;
  fontFamily: string;
  fontSize: number; // px, 18..40
  caretStyle: CaretStyle;
  smoothCaret: boolean;
  soundProfile: SoundProfile;
  soundVolume: number; // 0..1
  reducedMotion: boolean;
  focusMode: boolean;
  showLiveWpm: boolean;
  showProgressBar: boolean;
  showKeyHeatmapBelow: boolean;
  testConfig: TestConfig;
}

export const DEFAULT_SETTINGS: SettingsData = {
  themeId: "midnight",
  useCustomTheme: false,
  customPalette: { ...DEFAULT_CUSTOM_PALETTE },
  fontFamily: "JetBrains Mono",
  fontSize: 24,
  caretStyle: "line",
  smoothCaret: true,
  soundProfile: "off",
  soundVolume: 0.45,
  reducedMotion: false,
  focusMode: false,
  showLiveWpm: true,
  showProgressBar: true,
  showKeyHeatmapBelow: false,
  testConfig: DEFAULT_TEST_CONFIG,
};

interface SettingsState extends SettingsData {
  updateSettings: (partial: Partial<SettingsData>) => void;
  updateTestConfig: (partial: Partial<TestConfig>) => void;
  updateTestOptions: (partial: Partial<TestConfig["options"]>) => void;
  updateCustomPalette: (partial: Partial<ThemePalette>) => void;
  setTheme: (themeId: string) => void;
  resetSettings: () => void;
  applyCurrentTheme: () => void;
  exportJson: () => string;
  importJson: (json: string) => { ok: boolean; error?: string };
}

function resolvePalette(state: SettingsData): ThemePalette {
  if (state.useCustomTheme) return state.customPalette;
  return getThemeById(state.themeId).palette;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,

      updateSettings: (partial) => {
        set((state) => {
          const next = { ...state, ...partial };
          applyThemePalette(resolvePalette(next), next.fontFamily, next.reducedMotion);
          return partial;
        });
      },

      updateTestConfig: (partial) =>
        set((state) => ({
          testConfig: { ...state.testConfig, ...partial },
        })),

      updateTestOptions: (partial) =>
        set((state) => ({
          testConfig: {
            ...state.testConfig,
            options: { ...state.testConfig.options, ...partial },
          },
        })),

      updateCustomPalette: (partial) =>
        set((state) => {
          const customPalette = { ...state.customPalette, ...partial };
          applyThemePalette(customPalette, state.fontFamily, state.reducedMotion);
          return { customPalette, useCustomTheme: true };
        }),

      setTheme: (themeId) =>
        set((state) => {
          const theme = getThemeById(themeId);
          applyThemePalette(theme.palette, state.fontFamily, state.reducedMotion);
          return { themeId: theme.id, useCustomTheme: false };
        }),

      resetSettings: () => {
        applyThemePalette(
          getThemeById(DEFAULT_SETTINGS.themeId).palette,
          DEFAULT_SETTINGS.fontFamily,
          DEFAULT_SETTINGS.reducedMotion,
        );
        set({ ...DEFAULT_SETTINGS });
      },

      applyCurrentTheme: () => {
        const state = get();
        applyThemePalette(resolvePalette(state), state.fontFamily, state.reducedMotion);
      },

      exportJson: () => {
        const s = get();
        const payload: SettingsData = {
          themeId: s.themeId,
          useCustomTheme: s.useCustomTheme,
          customPalette: s.customPalette,
          fontFamily: s.fontFamily,
          fontSize: s.fontSize,
          caretStyle: s.caretStyle,
          smoothCaret: s.smoothCaret,
          soundProfile: s.soundProfile,
          soundVolume: s.soundVolume,
          reducedMotion: s.reducedMotion,
          focusMode: s.focusMode,
          showLiveWpm: s.showLiveWpm,
          showProgressBar: s.showProgressBar,
          showKeyHeatmapBelow: s.showKeyHeatmapBelow,
          testConfig: s.testConfig,
        };
        return JSON.stringify(payload, null, 2);
      },

      importJson: (json) => {
        try {
          const parsed = JSON.parse(json) as Partial<SettingsData>;
          if (!parsed || typeof parsed !== "object") {
            return { ok: false, error: "Invalid settings JSON object." };
          }

          const merged: SettingsData = {
            ...DEFAULT_SETTINGS,
            ...parsed,
            customPalette: {
              ...DEFAULT_CUSTOM_PALETTE,
              ...(parsed.customPalette ?? {}),
            },
            testConfig: {
              ...DEFAULT_TEST_CONFIG,
              ...(parsed.testConfig ?? {}),
              options: {
                ...DEFAULT_TEST_CONFIG.options,
                ...(parsed.testConfig?.options ?? {}),
              },
            },
          };

          if (typeof merged.fontSize !== "number" || merged.fontSize < 16 || merged.fontSize > 48) {
            merged.fontSize = DEFAULT_SETTINGS.fontSize;
          }

          set(merged);
          applyThemePalette(resolvePalette(merged), merged.fontFamily, merged.reducedMotion);
          return { ok: true };
        } catch {
          return { ok: false, error: "Failed to parse JSON file." };
        }
      },
    }),
    {
      name: "keyflow-settings",
      onRehydrateStorage: () => (state) => {
        state?.applyCurrentTheme();
      },
    },
  ),
);

export function pickSettingsPayload(state: SettingsData): SettingsData {
  return {
    themeId: state.themeId,
    useCustomTheme: state.useCustomTheme,
    customPalette: state.customPalette,
    fontFamily: state.fontFamily,
    fontSize: state.fontSize,
    caretStyle: state.caretStyle,
    smoothCaret: state.smoothCaret,
    soundProfile: state.soundProfile,
    soundVolume: state.soundVolume,
    reducedMotion: state.reducedMotion,
    focusMode: state.focusMode,
    showLiveWpm: state.showLiveWpm,
    showProgressBar: state.showProgressBar,
    showKeyHeatmapBelow: state.showKeyHeatmapBelow,
    testConfig: state.testConfig,
  };
}
