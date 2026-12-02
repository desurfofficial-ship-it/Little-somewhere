/**
 * App-Shell Regression Protection — Trusted Trunk Reliability Gate.
 *
 * Historical incident: src/App.tsx was replaced by an 11-byte placeholder,
 * and the existing test suite (1120 tests) passed because no test imported
 * or validated the application shell. CI was green. The game was broken.
 *
 * This test prevents that class of regression by verifying the structural
 * integrity of the application shell — not through a fragile character count,
 * but by validating the actual architectural contract:
 *
 * 1. App.tsx exists and is non-trivial (not a placeholder).
 * 2. App.tsx exports a default function (the React root component).
 * 3. App.tsx imports the critical game modules that the shell depends on.
 * 4. App.tsx contains the SceneErrorBoundary class (catastrophic-failure guard).
 * 5. main.tsx imports App and mounts it to the root element.
 * 6. The critical component modules exist and export their named components.
 *
 * This is a static source analysis test, not a runtime smoke test. It catches
 * file corruption, accidental truncation, missing imports, and placeholder
 * replacement — the exact failure modes of the historical incident. A runtime
 * smoke test (browser boot) would be stronger but requires WebGL + a browser
 * environment; this test runs in CI's Node.js environment with zero additional
 * dependencies.
 *
 * Limitations:
 * - Does not verify the app boots in a browser (requires WebGL).
 * - Does not verify React rendering correctness.
 * - Does not catch logic bugs in App.tsx.
 * - Catches structural corruption, missing exports, and placeholder replacement.
 */

import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const PROJECT_ROOT = join(import.meta.dirname, '..');
const APP_PATH = join(PROJECT_ROOT, 'src', 'App.tsx');
const MAIN_PATH = join(PROJECT_ROOT, 'src', 'main.tsx');

function readApp(): string {
  if (!existsSync(APP_PATH)) {
    assert.fail('src/App.tsx does not exist — the application shell is missing');
  }
  return readFileSync(APP_PATH, 'utf8');
}

test('App-shell: App.tsx is not a placeholder or empty file', () => {
  const src = readApp();
  // The historical incident replaced App.tsx with an 11-byte placeholder.
  // A real App.tsx is thousands of lines. 500 bytes is a generous floor that
  // catches placeholder replacement without being a fragile character count.
  assert.ok(
    src.length > 500,
    `App.tsx is only ${src.length} bytes — suspected placeholder or truncation`,
  );
});

test('App-shell: App.tsx exports a default function component', () => {
  const src = readApp();
  assert.ok(
    /export\s+default\s+function\s+App\s*\(/.test(src),
    'App.tsx must export a default function named App (the React root component)',
  );
});

test('App-shell: App.tsx contains SceneErrorBoundary (catastrophic-failure guard)', () => {
  const src = readApp();
  assert.ok(
    /class\s+SceneErrorBoundary/.test(src),
    'App.tsx must contain the SceneErrorBoundary class — without it, WebGL crashes show a blank screen instead of a recovery UI',
  );
});

test('App-shell: App.tsx imports critical game modules', () => {
  const src = readApp();
  // These are the minimum imports required for the app to function.
  // If any are missing, the app will crash on boot.
  const criticalImports = [
    { pattern: /from\s+['"]\.\/game\/types['"]/, name: 'game/types (WorldState, PlayerLocation, etc.)' },
    { pattern: /from\s+['"]\.\/game\/storage['"]/, name: 'game/storage (serialize/deserialize, advanceToNextDay)' },
    { pattern: /from\s+['"]\.\/game\/actions['"]/, name: 'game/actions (player interaction reducers)' },
    { pattern: /from\s+['"]\.\/game\/simulation['"]/, name: 'game/simulation (stepSimulation)' },
    { pattern: /from\s+['"]\.\/game\/residents['"]/, name: 'game/residents (formatClock, getTimePhase)' },
  ];
  for (const { pattern, name } of criticalImports) {
    assert.ok(
      pattern.test(src),
      `App.tsx must import from ${name} — missing import means the app cannot boot`,
    );
  }
});

test('App-shell: App.tsx imports critical UI components', () => {
  const src = readApp();
  // These components are the primary interactive surfaces.
  const criticalComponents = [
    { pattern: /TitleOverlay/, name: 'TitleOverlay' },
    { pattern: /DialogueSheet/, name: 'DialogueSheet' },
    { pattern: /NeighborhoodCanvas/, name: 'NeighborhoodCanvas (the 3D scene)' },
  ];
  for (const { pattern, name } of criticalComponents) {
    assert.ok(
      pattern.test(src),
      `App.tsx must reference ${name} — missing component means a critical UI surface is gone`,
    );
  }
});

test('App-shell: main.tsx mounts App to the root element', () => {
  if (!existsSync(MAIN_PATH)) {
    assert.fail('src/main.tsx does not exist — the application entry point is missing');
  }
  const src = readFileSync(MAIN_PATH, 'utf8');
  assert.ok(
    /import\s+App\s+from\s+['"]\.\/App/.test(src),
    'main.tsx must import App from ./App.tsx',
  );
  assert.ok(
    /createRoot/.test(src),
    'main.tsx must use createRoot to mount the React application',
  );
  assert.ok(
    /getElementById\(['"]root['"]\)/.test(src),
    'main.tsx must mount to the #root element',
  );
});

test('App-shell: critical component modules exist and export their components', () => {
  // Verify that the component files referenced by App.tsx actually exist
  // and export the named components. This catches accidental file deletion
  // or renamed exports.
  const componentChecks = [
    { path: 'src/components/TitleOverlay.tsx', export: 'TitleOverlay' },
    { path: 'src/components/DialogueSheet.tsx', export: 'DialogueSheet' },
    { path: 'src/components/JournalDrawer.tsx', export: 'JournalDrawer' },
    { path: 'src/components/InventoryDrawer.tsx', export: 'InventoryDrawer' },
    { path: 'src/components/GardenPanel.tsx', export: 'GardenPanel' },
    { path: 'src/components/GreenhousePanel.tsx', export: 'GreenhousePanel' },
    { path: 'src/components/VirtualJoystick.tsx', export: 'VirtualJoystick' },
    { path: 'src/components/CommunityProjectsPanel.tsx', export: 'CommunityProjectsPanel' },
  ];
  for (const { path: relPath, export: exportName } of componentChecks) {
    const fullPath = join(PROJECT_ROOT, relPath);
    if (!existsSync(fullPath)) {
      assert.fail(`Critical component ${relPath} is missing — App.tsx cannot render without it`);
    }
    const src = readFileSync(fullPath, 'utf8');
    assert.ok(
      new RegExp(`export\\s+(default\\s+)?(function|const)\\s+${exportName}`).test(src),
      `${relPath} must export ${exportName}`,
    );
  }
});

test('App-shell: HUD renders a single toast surface and respects GardenPanel modal guards', () => {
  const appSrc = readApp();
  const toastMatches = appSrc.match(/data-testid="hud-toast"/g) ?? [];
  assert.equal(toastMatches.length, 1, 'App.tsx must render exactly one hud-toast container');
  assert.equal(
    (appSrc.match(/\{toastText\}/g) ?? []).length,
    1,
    'toastText must render in a single toast node (never duplicated across center and top HUD)',
  );
  assert.ok(
    /if\s*\(gardenPanelGardenId\)\s*\{\s*setGardenPanelGardenId\(null\);\s*return;\s*\}/.test(appSrc),
    'Escape/KeyP handler must close gardenPanelGardenId before pausing',
  );
  assert.ok(
    !/backdrop-blur/.test(appSrc),
    'App.tsx must not use backdrop-blur over the WebGL canvas',
  );
});

test('App-shell: GardenPanel avoids backdrop-blur, undefined tokens, and unplantable null-state dead-ends', () => {
  const gardenSrc = readFileSync(join(PROJECT_ROOT, 'src', 'components', 'GardenPanel.tsx'), 'utf8');
  assert.ok(
    !/backdrop-blur/.test(gardenSrc),
    'GardenPanel.tsx must not use backdrop-blur over WebGL',
  );
  assert.ok(
    !/amber-honey/.test(gardenSrc),
    'GardenPanel.tsx must use declared @theme tokens (honey / honey-ink), not undefined amber-honey',
  );
  assert.ok(
    /createInitialGardenState/.test(gardenSrc),
    'GardenPanel.tsx must fall back to createInitialGardenState so unplanted beds show planting controls',
  );
});

test('App-shell: JournalDrawer renders emergentThreads in Stories tab without backdrop-blur', () => {
  const journalSrc = readFileSync(join(PROJECT_ROOT, 'src', 'components', 'JournalDrawer.tsx'), 'utf8');
  assert.ok(
    /journal\.emergentThreads/.test(journalSrc),
    'JournalDrawer.tsx must render journal.emergentThreads on the Stories tab',
  );
  assert.ok(
    !/backdrop-blur/.test(journalSrc),
    'JournalDrawer.tsx must not use backdrop-blur over WebGL',
  );
});

test('App-shell: C-04 seasonal festival UI is wired end-to-end (JournalDrawer + App.tsx)', () => {
  // The seasonal festival system (seasonalRotation.ts, attendFestivalAction) is
  // engine-only by default. The UI wiring is what makes it reachable for the
  // player: a Discoveries-tab "Seasonal Rhythms" card with an Attend button,
  // and an App-level handler that calls attendFestivalAction and surfaces the
  // memory + toast. This test guards the wiring against regression.
  const journalSrc = readFileSync(join(PROJECT_ROOT, 'src', 'components', 'JournalDrawer.tsx'), 'utf8');
  const appSrc = readApp();

  // JournalDrawer accepts an onAttendFestival callback prop
  assert.ok(
    /onAttendFestival\?:?\s*\(\)\s*=>\s*void/.test(journalSrc),
    'JournalDrawer must declare an onAttendFestival callback prop',
  );
  // Seasonal Rhythms section is present in the Discoveries tab
  assert.ok(
    /Seasonal Rhythms/.test(journalSrc),
    'JournalDrawer must render a "Seasonal Rhythms" section',
  );
  assert.ok(
    /journal-heading-seasonal/.test(journalSrc),
    'JournalDrawer must anchor the seasonal section with a stable heading id',
  );
  // The Attend button is rendered with a stable test id
  assert.ok(
    /data-testid="festival-attend-btn"/.test(journalSrc),
    'JournalDrawer must render the festival-attend-btn test id on the Attend button',
  );
  // Attended-state badge exists
  assert.ok(
    /data-testid="festival-attended-badge"/.test(journalSrc),
    'JournalDrawer must render the festival-attended-badge test id when the festival is attended',
  );
  // The seasonalView derivation memo exists
  assert.ok(
    /const seasonalView = useMemo/.test(journalSrc),
    'JournalDrawer must derive seasonalView via useMemo (no per-frame allocation)',
  );

  // App.tsx imports attendFestivalAction
  assert.ok(
    /\battendFestivalAction\b/.test(appSrc),
    'App.tsx must import attendFestivalAction from game/actions',
  );
  // App.tsx defines a handleAttendFestival callback
  assert.ok(
    /const handleAttendFestival = useCallback/.test(appSrc),
    'App.tsx must define handleAttendFestival as a useCallback',
  );
  // App.tsx wires the callback into JournalDrawer
  assert.ok(
    /onAttendFestival=\{handleAttendFestival\}/.test(appSrc),
    'App.tsx must pass onAttendFestival={handleAttendFestival} to JournalDrawer',
  );
  // The handler commits the world and surfaces the memory chime + toast
  assert.ok(
    /cozyAudio\.playMemoryChime\(\)/.test(appSrc),
    'handleAttendFestival must play the memory chime when a memory is unlocked',
  );
});

// ── Close-the-loop: Village Post & Stamp Folio desk is reachable ──
// The mail engine (mail.ts, d9e12c7) shipped complete and tested, but no
// mount, no 'postal_panel' dispatch, and no KeyL handler existed — the
// journal advertised "Unread mail" and a 0/10 stamp collection that could
// never fill. This pins the wiring the same way the festival wiring is pinned.

test('Village Post desk wiring: MailboxModal mounted, postal_panel dispatched, KeyL + pause entry live', () => {
  const appSrc = readApp();
  const mailboxSrc = readFileSync(join(PROJECT_ROOT, 'src', 'components', 'MailboxModal.tsx'), 'utf8');

  // MailboxModal is imported and actually mounted with the three callbacks
  assert.ok(/import \{ MailboxModal \}/.test(appSrc), 'App.tsx must import MailboxModal');
  assert.ok(/<MailboxModal/.test(appSrc), 'App.tsx must render MailboxModal');
  assert.ok(/onMarkLetterRead=\{handleMarkLetterRead\}/.test(appSrc), 'MailboxModal mount passes onMarkLetterRead');
  assert.ok(/onReplyToLetter=\{handleReplyToLetter\}/.test(appSrc), 'MailboxModal mount passes onReplyToLetter');
  assert.ok(/onSendGreeting=\{handleSendGreetingPostcard\}/.test(appSrc), 'MailboxModal mount passes onSendGreeting');

  // The mailbox prop card's actionType finally dispatches to the desk
  assert.ok(/actionType === 'postal_panel'/.test(appSrc), "App.tsx must handle the 'postal_panel' actionType");
  assert.ok(/actionLabel: 'Open Postal Desk'/.test(readFileSync(join(PROJECT_ROOT, 'src', 'game', 'actions.ts'), 'utf8')),
    "mailbox prop card keeps its 'Open Postal Desk' label");

  // The advertised L shortcut and pause-menu entry are real
  assert.ok(/e\.code === 'KeyL'/.test(appSrc), 'App.tsx must handle the advertised KeyL shortcut');
  assert.ok(/onOpenMailbox=\{\(\) =>/.test(appSrc), 'PauseModal must receive onOpenMailbox');

  // App commits the mail engine's pure reducers
  assert.ok(/markLetterReadAction\(worldRef\.current/.test(appSrc), 'App must commit markLetterReadAction');
  assert.ok(/replyToLetterAction\(worldRef\.current/.test(appSrc), 'App must commit replyToLetterAction');
  assert.ok(/sendGreetingPostcardAction\(worldRef\.current/.test(appSrc), 'App must commit sendGreetingPostcardAction');

  // The modal declares the callback contract it is mounted with
  assert.ok(/onMarkLetterRead: \(letterId: string\) => void/.test(mailboxSrc), 'MailboxModal declares onMarkLetterRead');
  assert.ok(/onSendGreeting: \(residentId: ResidentId, motifId: PostcardMotifId\) => void/.test(mailboxSrc),
    'MailboxModal declares onSendGreeting');
});

test('App-shell: NPC-NPC encounter whisper-bubble is wired in NeighborhoodCanvas (Agent B P0)', () => {
  // The encounter system (simulation.ts) authors a `summary` field for every
  // active encounter, but the player could never see it. The render tick must
  // surface the summary as an ambient whisper bubble when the player approaches
  // within earshot of the encounter midpoint. This test guards the wiring.
  const canvasSrc = readFileSync(
    join(PROJECT_ROOT, 'src', 'scene', 'NeighborhoodCanvas.tsx'),
    'utf8',
  );

  // The tick must iterate over world.activeEncounters
  assert.ok(
    /world\.activeEncounters\b/.test(canvasSrc),
    'NeighborhoodCanvas tick must read world.activeEncounters',
  );
  // The encounter-bubble check must compute the midpoint of enc.spots
  assert.ok(
    /enc\.spots/.test(canvasSrc),
    'NeighborhoodCanvas must compute the encounter midpoint from enc.spots',
  );
  // The bubble must be set from the encounter summary
  assert.ok(
    /enc\.summary/.test(canvasSrc),
    'NeighborhoodCanvas must surface enc.summary as the whisper bubble text',
  );
  // The earshot radius must be defined (5.5m)
  assert.ok(
    /eDist < 5\.5/.test(canvasSrc),
    'NeighborhoodCanvas must gate encounter whispers on a 5.5m earshot radius',
  );
  // The display name must be constructed from participants
  assert.ok(
    /enc\.participants\.map/.test(canvasSrc),
    'NeighborhoodCanvas must build the display name from enc.participants',
  );
  // The encounter bubble must respect the shared nearestBubbleDist (no HUD clutter —
  // only the nearest bubble source wins)
  assert.ok(
    /eDist < nearestBubbleDist/.test(canvasSrc),
    'NeighborhoodCanvas must only show the encounter bubble if it is closer than any greeting bubble',
  );
});

test('F-08 Save Portability wiring: onImportSave passed, handler stages the slot, commits through commitWorld, and resumes to playing', () => {
  const appSrc = readApp();

  // The prop is actually passed to PauseModal — without it the whole
  // save-portability section (export included) stays hidden.
  assert.ok(/onImportSave=\{handleImportSave\}/.test(appSrc), 'App.tsx must pass onImportSave to PauseModal');
  assert.ok(/const handleImportSave = useCallback\(/.test(appSrc), 'App.tsx must define the import handler');

  // Safety model: stage the save slot (byte-for-byte tombstone + future-schema
  // guard clear + journal marker reset) BEFORE committing the imported world,
  // and commit exclusively through the established commitWorld path.
  assert.ok(
    /prepareSaveSlotForImport\(\);[\s\S]{0,400}commitWorld\(nextState\);/.test(appSrc),
    'the import handler must stage the save slot before committing through commitWorld',
  );

  // A failed commit write must be visible: the handler branches on the save
  // result instead of letting the pre-set stamp mask the failure.
  assert.ok(/if \(saveRes\.ok\)/.test(appSrc), 'the import handler must surface a failed save write');

  // The imported world resumes gameplay (established pause-menu convention)
  // and unwinds the transient surfaces.
  assert.ok(
    /setScreenState\('playing'\);[\s\S]{0,300}if \(saveRes\.ok\)/.test(appSrc),
    'the import handler must resume to playing before surfacing the result',
  );

  // PauseModal side: the confirm handler clears the preview before invoking
  // the callback (single-shot semantics), the download revoke is deferred for
  // WebKit, stale previews reset when the modal closes, and the replacement
  // warning copy is honest.
  const pauseSrc = readFileSync(join(PROJECT_ROOT, 'src', 'components', 'PauseModal.tsx'), 'utf8');
  assert.ok(
    /setImportPreview\(null\);[\s\S]{0,120}onImportSave\(loadedState, summary\);/.test(pauseSrc),
    'PauseModal must clear the preview before invoking onImportSave (single-shot commit)',
  );
  assert.ok(
    /setTimeout\(\(\) => URL\.revokeObjectURL\(url\)/.test(pauseSrc),
    'PauseModal must defer the blob URL revoke for mobile WebKit downloads',
  );
  assert.ok(
    /useEffect\(\(\) => \{[\s\S]{0,120}setImportPreview\(null\);[\s\S]{0,80}setSaveMessage\(null\);[\s\S]{0,40}\}, \[open\]\);/.test(pauseSrc),
    'PauseModal must reset import previews on every open/close transition',
  );
  assert.ok(
    /Import replaces this neighborhood with the file you pick/.test(pauseSrc),
    'PauseModal must explain that import replaces the neighborhood (honest destructive copy)',
  );
  assert.ok(
    /needed repairs while being read/.test(pauseSrc),
    'PauseModal must surface repair warnings from the import inspection',
  );
});
