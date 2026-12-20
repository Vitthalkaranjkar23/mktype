import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, useSettingsStore } from "./settingsStore";

describe("settingsStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useSettingsStore.getState().resetSettings();
  });

  it("updates theme, options, and custom palette", () => {
    useSettingsStore.getState().setTheme("paper");
    expect(useSettingsStore.getState().themeId).toBe("paper");
    expect(useSettingsStore.getState().useCustomTheme).toBe(false);

    useSettingsStore.getState().updateCustomPalette({ accent: "#ff5500" });
    expect(useSettingsStore.getState().useCustomTheme).toBe(true);
    expect(useSettingsStore.getState().customPalette.accent).toBe("#ff5500");

    useSettingsStore.getState().updateTestOptions({ punctuation: true, numbers: true });
    expect(useSettingsStore.getState().testConfig.options.punctuation).toBe(true);
    expect(useSettingsStore.getState().testConfig.options.numbers).toBe(true);
  });

  it("exports and imports settings JSON cleanly", () => {
    useSettingsStore.getState().setTheme("forest");
    useSettingsStore.getState().updateSettings({ fontSize: 30, smoothCaret: false });
    const json = useSettingsStore.getState().exportJson();

    useSettingsStore.getState().resetSettings();
    expect(useSettingsStore.getState().themeId).toBe(DEFAULT_SETTINGS.themeId);

    const result = useSettingsStore.getState().importJson(json);
    expect(result.ok).toBe(true);
    expect(useSettingsStore.getState().themeId).toBe("forest");
    expect(useSettingsStore.getState().fontSize).toBe(30);
    expect(useSettingsStore.getState().smoothCaret).toBe(false);
  });

  it("rejects malformed JSON on import", () => {
    const res = useSettingsStore.getState().importJson("{not valid json");
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
  });
});
