// src/layout-engine/measure/featureFlags.ts
function isWorkerFontMetricsEnabled() {
  return globalThis.__folioFeatureFlags?.workerFontMetrics === true;
}
function setFolioMeasurementFlags(flags) {
  globalThis.__folioFeatureFlags = flags;
}
export {
  isWorkerFontMetricsEnabled,
  setFolioMeasurementFlags
};
