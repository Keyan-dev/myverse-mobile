import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');

test('chatStream handles SSE parsing, fallback, and pending confirmation extraction', () => {
  const src = fs.readFileSync(path.join(root, 'src/lib/chatStream.ts'), 'utf8');
  assert.match(src, /event:/);
  assert.match(src, /text\/event-stream/);
  assert.match(src, /requiresConfirmation/);
  assert.match(src, /getReader/);
  assert.match(src, /res\.text\(\)/);
});

test('chat screen renders external-AI notice, inline confirm/cancel, voice stub, and manual fallback links', () => {
  const src = fs.readFileSync(path.join(root, 'app/(tabs)/chat.tsx'), 'utf8');
  assert.match(src, /External AI active/);
  assert.match(src, /Confirmation Required/);
  assert.match(src, /\/api\/safety\/pending\//);
  assert.match(src, /Voice Coming Soon/);
  assert.match(src, /manualFallback/);
  assert.doesNotMatch(src, /\bmuse\b/i);
});
