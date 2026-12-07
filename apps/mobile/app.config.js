// Web builds hosted under a sub-path (e.g. GitHub Pages /Fahsa/app) set EXPO_BASE_URL. Native builds ignore it.
module.exports = ({ config }) =>
  process.env.EXPO_BASE_URL ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL } } : config;
