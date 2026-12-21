const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Signs release builds with the key in `signing/`. The build script passes the details as environment
 * variables, so no password is ever written into the generated Android project.
 */
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes('DRDERMA_STORE_FILE')) return cfg;

    const withConfig = gradle.replace(
      /signingConfigs\s*\{/,
      `signingConfigs {
        release {
            def storePath = System.getenv('DRDERMA_STORE_FILE')
            if (storePath) {
                storeFile file(storePath)
                storePassword System.getenv('DRDERMA_STORE_PASSWORD')
                keyAlias System.getenv('DRDERMA_KEY_ALIAS')
                keyPassword System.getenv('DRDERMA_STORE_PASSWORD')
            }
        }`
    );
    const withRelease = withConfig.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?signingConfig\s+)signingConfigs\.debug/,
      '$1signingConfigs.release'
    );
    if (withConfig === gradle || withRelease === withConfig) {
      throw new Error('The Android template changed: release signing could not be added to build.gradle.');
    }
    cfg.modResults.contents = withRelease;
    return cfg;
  });
};
