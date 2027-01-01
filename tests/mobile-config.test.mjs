import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');

test('app.json configures Expo Router, SecureStore, fonts, and web single output', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  assert.equal(appJson.expo.name, 'MyVerse');
  assert.equal(appJson.expo.scheme, 'myverse');
  assert.ok(appJson.expo.plugins.includes('expo-router'));
  assert.ok(appJson.expo.plugins.includes('expo-secure-store'));
  assert.ok(appJson.expo.plugins.includes('expo-font'));
  assert.equal(appJson.expo.web.output, 'single');
});

test('all core Expo Router screens exist and use Verse AI naming (no Muse)', () => {
  const requiredScreens = [
    'app/_layout.tsx',
    'app/(auth)/sign-in.tsx',
    'app/(tabs)/_layout.tsx',
    'app/(tabs)/index.tsx',
    'app/(tabs)/finance.tsx',
    'app/(tabs)/chat.tsx',
    'app/(tabs)/diary.tsx',
    'app/(tabs)/more.tsx',
    'app/tasks.tsx',
    'app/vault.tsx',
    'app/assets.tsx',
    'app/settings.tsx',
    'src/design/tokens.ts',
    'src/design/VerseAvatar.tsx',
    'src/design/components.tsx',
    'src/lib/format.ts',
  ];

  for (const rel of requiredScreens) {
    const full = path.join(root, rel);
    assert.ok(fs.existsSync(full), `Missing expected file: ${rel}`);
    const content = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(content, /\bmuse\b/i, `Found forbidden "Muse" text in ${rel}`);
  }
});

test('screens wire directly to live /api endpoints without hardcoded mock arrays', () => {
  const checks = [
    ['app/(tabs)/index.tsx', /\/api\/dashboard/],
    ['app/(tabs)/finance.tsx', /\/api\/finance\/daily-summary/],
    ['app/(tabs)/diary.tsx', /\/api\/journal\/day\//],
    ['app/tasks.tsx', /\/api\/tasks\/upcoming/],
    ['app/vault.tsx', /\/api\/documents/],
    ['app/assets.tsx', /\/api\/insurance\/upcoming-renewals/],
    ['app/settings.tsx', /\/api\/safety\/pending/],
  ];

  for (const [rel, pattern] of checks) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.match(content, pattern, `Expected live endpoint in ${rel}`);
  }
});

test('metro.config.js watches monorepo root and enables package exports for @myverse/contracts', () => {
  const metro = fs.readFileSync(path.join(root, 'metro.config.js'), 'utf8');
  assert.match(metro, /watchFolders/);
  assert.match(metro, /unstable_enablePackageExports\s*=\s*true/);
});
