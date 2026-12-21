const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The installer build sets this, because one worker per processor core needs more memory than a small PC has
if (process.env.DRDERMA_METRO_WORKERS) {
  config.maxWorkers = Number(process.env.DRDERMA_METRO_WORKERS);
}

module.exports = config;
