const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('sql');
// Design tokens live outside the app folder (../design-system).
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../design-system')];

module.exports = config;
