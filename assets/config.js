/* Configuración de la web de CaesarGit. Sin telemetría. */
var RELEASES_REPO = "cesargarridor/caesargit";
var DOWNLOAD_URL = "https://github.com/" + RELEASES_REPO + "/releases/latest";
var ASSET_PATTERNS = {
  mac: [/universal.*\.dmg$/i, /\.dmg$/i, /\.app\.tar\.gz$/i],
  windows: [/_x64-setup\.exe$/i, /setup\.exe$/i, /\.msi$/i],
  linux: [/\.AppImage$/i],
  "linux-deb": [/\.deb$/i]
};
