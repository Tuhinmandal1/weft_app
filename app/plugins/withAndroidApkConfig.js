const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

/**
 * Configures the Android release APK manifest so that:
 * 1. Both HTTPS and HTTP (LAN / tunnel / self-hosted) server URLs work without
 *    being silently blocked by Android 9+ cleartext restrictions.
 * 2. Encrypted SecureStore preferences are not restored across devices without
 *    their hardware Keystore keys (allowBackup=false).
 */
module.exports = function withAndroidApkConfig(config) {
  return withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:usesCleartextTraffic'] = 'true';
    app.$['android:allowBackup'] = 'false';
    return mod;
  });
};
