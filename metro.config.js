const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Watch workspace root so changes to @myverse/contracts rebuild live in Expo.
config.watchFolders = [monorepoRoot];

// Resolve dependencies from app node_modules first, then monorepo root.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

// Honor package "exports" (needed by @myverse/contracts + Zod ESM/CJS entries).
config.resolver.unstable_enablePackageExports = true;

module.exports = config;
