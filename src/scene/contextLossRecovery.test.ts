import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/**
 * Living Depth WP-ζ (2026-12-06): WebGL context-loss recovery pin.
 *
 * Mobile browsers (iOS Safari under memory pressure, Android Chrome under
 * prolonged backgrounding) kill WebGL contexts routinely. Before this
 * package the canvas had ZERO `webglcontextlost`/`webglcontextrestored`
 * listeners: the loop kept rendering into a dead context, an uncaught rAF
 * throw bricked the game silently, and the React error boundary never sees
 * rAF exceptions. The recovery now has three coupled pieces across two
 * files — the source-scan pin format proven by
 * `seasonalWardrobeCanvasWiring.test.ts` keeps them honest (no test can
 * pass with the wiring deleted; mutation-verified before trust):
 *
 *   1. NeighborhoodCanvas: the `webglcontextlost` listener prevents default
 *      (enabling restore), stops the loop, and shows the overlay; the
 *      `webglcontextrestored` listener and the overlay tap both call
 *      `onContextLossRestart`; the tick guard stops rendering while lost.
 *   2. App: the canvas carries a remount `key` and passes the restart
 *      callback, so a restore remounts through React's full dispose path.
 *
 * Mutation checks executed when authoring this pin: deleting the listener
 * block fails pin 1a; removing the tick guard fails pin 1d; unwiring the
 * App key fails pin 2b.
 */

const canvasSource = readFileSync(new URL('./NeighborhoodCanvas.tsx', import.meta.url), 'utf8');
const appSource = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');

test('WP-ζ pin: the canvas registers the context-loss listeners with restore semantics', () => {
  // 1a. Both listeners registered on the renderer's DOM element.
  assert.ok(
    canvasSource.includes("addEventListener('webglcontextlost'"),
    'webglcontextlost listener missing',
  );
  assert.ok(
    canvasSource.includes("addEventListener('webglcontextrestored'"),
    'webglcontextrestored listener missing',
  );
  // 1b. preventDefault keeps the restore path available (default tears the
  // context down permanently).
  const lostBlock = canvasSource.slice(
    canvasSource.indexOf('const handleContextLost'),
    canvasSource.indexOf('const handleContextRestored'),
  );
  assert.ok(lostBlock.includes('event.preventDefault()'), 'context-lost handler must preventDefault');
  assert.ok(lostBlock.includes('contextLost = true'), 'context-lost handler must latch the flag');
  assert.ok(lostBlock.includes('cancelAnimationFrame(frameId)'), 'context-lost handler must stop the loop');
  // 1c. Both the restore event and the overlay tap call the restart callback.
  const restoredBlock = canvasSource.slice(
    canvasSource.indexOf('const handleContextRestored'),
    canvasSource.indexOf("renderer.domElement.addEventListener('webglcontextlost'"),
  );
  assert.ok(
    restoredBlock.includes('onContextLossRestart?.()'),
    'restore path must request the remount',
  );
  const overlayBlock = canvasSource.slice(
    canvasSource.indexOf('const contextButton'),
    canvasSource.indexOf('contextOverlay.appendChild(contextTitle)'),
  );
  assert.ok(
    overlayBlock.includes('onContextLossRestart?.()'),
    'overlay tap must request the remount',
  );
  // 1d. The tick guard stops rendering into a dead context.
  assert.ok(
    /if \(disposed \|\| contextLost\) return;/.test(canvasSource),
    'tick must early-return while the context is lost',
  );
  // 1e. The overlay is accessible storybook UI (alert role, 44px touch target).
  assert.ok(canvasSource.includes("contextOverlay.setAttribute('role', 'alert')"), 'overlay role=alert');
  assert.ok(canvasSource.includes('min-height:44px'), 'overlay button keeps the 44px touch floor');
});

test('WP-ζ pin: the canvas detach path cleans the listeners and overlay on dispose', () => {
  const disposeIdx = canvasSource.indexOf("renderer.domElement.removeEventListener('webglcontextlost'");
  assert.ok(disposeIdx > -1, 'dispose must detach the webglcontextlost listener');
  const restoreDetachIdx = canvasSource.indexOf("renderer.domElement.removeEventListener('webglcontextrestored'");
  assert.ok(restoreDetachIdx > disposeIdx, 'dispose must detach the webglcontextrestored listener');
  assert.ok(canvasSource.includes('contextOverlay.remove()'), 'dispose must remove the overlay DOM');
});

test('WP-ζ pin: App re-keys the canvas and passes the restart callback', () => {
  // 2a. The prop flows into the canvas element.
  assert.ok(
    appSource.includes('onContextLossRestart={() => setSceneMountEpoch((e) => e + 1)}'),
    'App must pass the restart callback (bumping the mount epoch)',
  );
  // 2b. The canvas is keyed so the epoch bump actually remounts through
  // React's dispose path.
  assert.ok(
    /<NeighborhoodCanvas\s*\n\s*key=\{sceneMountEpoch\}/.test(appSource),
    'canvas must carry the sceneMountEpoch remount key',
  );
  assert.ok(
    appSource.includes('const [sceneMountEpoch, setSceneMountEpoch] = useState(0);'),
    'the mount epoch state must exist',
  );
});
