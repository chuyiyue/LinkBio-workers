import type { AdvancedFeatures, Settings } from "./types";

/** Public feature is on only when advanced mode and that switch are both on. */
export function featureOn(settings: Settings, key: keyof AdvancedFeatures): boolean {
  return settings.advancedMode === true && settings.features?.[key] === true;
}
