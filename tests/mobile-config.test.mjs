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

test('design tokens define warm Morning Light palette and Verse AI naming (no Muse)', () => {
  const tokens = fs.readFileSync(path.join(root, 'src/design/tokens.ts'), 'utf8');
  assert.match(tokens, /#FBF9F5/);
  assert.match(tokens, /#0D9488/);
  assert.match(tokens, /#EA580C/);
  assert.doesNotMatch(tokens, /muse/i);

  const avatar = fs.readFileSync(path.join(root, 'src/design/VerseAvatar.tsx'), 'utf8');
  assert.match(avatar, /Verse AI/);
  assert.doesNotMatch(avatar, /muse/i);

  const signIn = fs.readFileSync(path.join(root, 'app/(auth)/sign-in.tsx'), 'utf8');
  assert.match(signIn, /Verse AI/);
  assert.doesNotMatch(signIn, /muse/i);
});

test('metro.config.js watches monorepo root and enables package exports for @myverse/contracts', () => {
  const metro = fs.readFileSync(path.join(root, 'metro.config.js'), 'utf8');
  assert.match(metro, /watchFolders/);
  assert.match(metro, /unstable_enablePackageExports\s*=\s*true/);
});
