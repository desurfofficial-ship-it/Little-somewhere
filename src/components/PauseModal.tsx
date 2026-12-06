import React, { useEffect, useRef, useState } from 'react';
import { Download, History, Upload, Volume2, VolumeX } from 'lucide-react';
import { CameraIcon, PostIcon, WatchIcon } from './icons';
import { RESIDENT_ORDER } from '../game/residents';
import {
  exportWorldSaveEnvelope,
  inspectBackupSavePayload,
  inspectSaveImportPayload,
  type SaveImportInspection,
} from '../game/storage';
import { countJournalMemories } from '../game/chronicle';
import { countPlayerKnownNpcMemories } from '../game/socialProfile';
import { getSeasonLabel } from '../game/environment';
import { WorldState } from '../game/types';
import { useDialogA11y } from './useDialogA11y';

interface PauseModalProps {
  open: boolean;
  world: WorldState;
  muted?: boolean;
  onResume: () => void;
  onResetWorld: () => void;
  onReturnToTitle: () => void;
  onToggleMute?: () => void;
  onAdvanceTwoHours?: () => void;
  onOpenCamera?: () => void;
  onOpenMailbox?: () => void;
  onImportSave?: (nextState: WorldState, summaryText: string) => void;
}

/** One calm desktop shortcut row (UI/UX program WP4 — the full control set was
 *  previously taught nowhere after the title screen). */
const SHORTCUT_ROWS: ReadonlyArray<{ keys: string; label: string }> = [
  { keys: 'WASD / Arrows', label: 'Walk' },
  { keys: 'E', label: 'Interact nearby' },
  { keys: 'J', label: 'Pocket Journal' },
  { keys: 'I', label: 'Satchel & Keepsakes' },
  { keys: 'L', label: 'Village Post & Stamps' },
  { keys: 'G', label: 'Set down carried item' },
  { keys: 'Shift', label: 'Sprint · Alt walk' },
  { keys: 'M', label: 'Mute · Esc / P pause' },
];

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  world,
  muted = false,
  onResume,
  onResetWorld,
  onReturnToTitle,
  onToggleMute,
  onAdvanceTwoHours,
  onOpenCamera,
  onOpenMailbox,
  onImportSave,
}) => {
  // UI/UX program WP1: resetting the world is destructive and irreversible —
  // it must never fire on a single unconfirmed activation (keyboard users
  // could previously reach it behind an open backdrop).
  const [resetArmed, setResetArmed] = useState<boolean>(false);
  const [importPreview, setImportPreview] = useState<SaveImportInspection | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  // Stage 3 ride-along D-3 (validation §9 #7): the tombstone backup preview,
  // inspected fresh on every pause open (pure read; null when no backup
  // exists). Cleared on close so a stale preview can never outlive its save.
  const [backupPreview, setBackupPreview] = useState<SaveImportInspection | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // UI/UX program (WP3): shared focus kit for the pause surface.
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(dialogRef, open);

  useEffect(() => {
    if (!open) {
      setBackupPreview(null);
      return;
    }
    const result = inspectBackupSavePayload();
    setBackupPreview(result && result.ok ? result : null);
  }, [open]);

  if (!open) return null;

  const metCount = Object.values(world.residents).filter((r) => r.met).length;

  const handleExportClick = () => {
    try {
      const json = exportWorldSaveEnvelope(world);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `little-somewhere-day-${world.day}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setImportPreview(null);
      setSaveMessage(`Saved Day ${world.day} backup file.`);
    } catch {
      setSaveMessage('Could not create a download right now.');
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const result = inspectSaveImportPayload(raw);
      if (result.ok) {
        setImportPreview(result);
        setSaveMessage(null);
      } else {
        setImportPreview(null);
        setSaveMessage(result.error);
      }
    };
    reader.onerror = () => {
      setImportPreview(null);
      setSaveMessage('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-espresso/50 pointer-events-auto">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Game Paused"
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto storybook-scroll bg-linen border border-stone-line rounded-2xl shadow-elevation-drawer p-5 sm:p-6"
      >
        <h2 className="font-display text-2xl font-bold text-espresso">
          Resting for a Moment
        </h2>
        <p className="text-sm text-espresso-muted mt-1">
          Your neighborhood progress is saved automatically.
        </p>

        {/* Stage 3 (validation §9 #4 / V-5): accurate memory accounting. The
            old single "Memories" tile counted journal ∪ chronicle only; the
            resident-relationship ledger (NPC memories the player can know)
            was counted nowhere. Two clearly named tiles now separate the
            two stores: moments recorded vs word heard. */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="p-3 rounded-xl bg-linen-deep border border-parchment">
            <div className="font-mono-nums text-xl font-bold text-espresso">{world.day}</div>
            <div className="text-xs text-espresso-muted">Day</div>
          </div>
          <div className="p-3 rounded-xl bg-linen-deep border border-parchment">
            <div className="font-mono-nums text-xl font-bold text-espresso">
              {metCount}/{RESIDENT_ORDER.length}
            </div>
            <div className="text-xs text-espresso-muted">Neighbors</div>
          </div>
          <div className="p-3 rounded-xl bg-linen-deep border border-parchment">
            <div className="font-mono-nums text-xl font-bold text-espresso">{countJournalMemories(world)}</div>
            <div className="text-xs text-espresso-muted">Moments recorded</div>
          </div>
          <div className="p-3 rounded-xl bg-linen-deep border border-parchment">
            <div className="font-mono-nums text-xl font-bold text-espresso">{countPlayerKnownNpcMemories(world)}</div>
            <div className="text-xs text-espresso-muted">Word heard</div>
          </div>
        </div>

        {/* Mobile-friendly system actions — lives here so the play HUD stays clear */}
        <div className="mt-4 flex flex-col gap-2">
          {onOpenMailbox && (
            <button
              type="button"
              onClick={onOpenMailbox}
              className="min-h-[44px] w-full px-4 py-2.5 rounded-xl border border-stone-line bg-card-warm hover:bg-linen-deep text-sm font-medium text-espresso transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <PostIcon className="w-4 h-4 text-terracotta" />
              Village Post &amp; Stamp Folio
            </button>
          )}
          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              className="min-h-[44px] w-full px-4 py-2.5 rounded-xl border border-stone-line bg-card-warm hover:bg-linen-deep text-sm font-medium text-espresso transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {muted ? 'Unmute sound' : 'Mute sound'}
            </button>
          )}
          {onAdvanceTwoHours && (
            <button
              type="button"
              onClick={onAdvanceTwoHours}
              className="min-h-[44px] w-full px-4 py-2.5 rounded-xl border border-stone-line bg-card-warm hover:bg-linen-deep text-sm font-medium text-espresso transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <WatchIcon className="w-4 h-4 text-terracotta" />
              Advance time 2 hours
            </button>
          )}
          {onOpenCamera && (
            <button
              type="button"
              onClick={onOpenCamera}
              className="sm:hidden min-h-[44px] w-full px-4 py-2.5 rounded-xl border border-stone-line bg-card-warm hover:bg-linen-deep text-sm font-medium text-espresso transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <CameraIcon className="w-4 h-4 text-terracotta" />
              Camera Viewfinder
            </button>
          )}
        </div>

        {/* Save Portability (STEP 5 F-08) */}
        {onImportSave && (
          <div className="mt-4 rounded-xl bg-card-warm border border-parchment p-3.5 space-y-2.5">
            <div className="text-[11px] font-semibold tracking-wide text-espresso-muted uppercase">
              Neighborhood Save File
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportClick}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-line bg-linen hover:bg-linen-deep text-xs font-semibold text-espresso transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-sage" aria-hidden="true" />
                <span>Export Save</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-line bg-linen hover:bg-linen-deep text-xs font-semibold text-espresso transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-terracotta" aria-hidden="true" />
                <span>Import Save</span>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFileChange}
              aria-label="Choose a Little Somewhere save file (.json)"
              className="hidden"
            />
            {saveMessage && (
              <p className="text-xs text-umber leading-snug" role="status">
                {saveMessage}
              </p>
            )}
            {importPreview && (
              <div className="p-2.5 rounded-xl bg-linen border border-stone-line space-y-2">
                <p className="text-xs text-espresso leading-snug">
                  Load <strong>Day {importPreview.day}</strong> ({getSeasonLabel(importPreview.season)}) ·{' '}
                  {importPreview.metCount} neighbors · {importPreview.memoriesCount} memories?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `Loaded Day ${importPreview.day} save (${getSeasonLabel(importPreview.season)}).`;
                      const loadedState = importPreview.state;
                      setImportPreview(null);
                      // Review finding 3: the commit below tombstones the current
                      // save into the backup slot, so the stale restore preview
                      // must go too — it would otherwise describe the previous
                      // snapshot. It is re-inspected on the next pause open.
                      setBackupPreview(null);
                      setSaveMessage(null);
                      onImportSave(loadedState, summary);
                    }}
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-sage-deep hover:bg-sage text-xs font-semibold text-linen cursor-pointer transition-colors"
                  >
                    Load Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-linen-deep border border-stone-line text-xs font-semibold text-espresso cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {/* Stage 3 ride-along D-3 (validation §9 #7): read-side restore of
                the tombstone backup the game writes before every load repair
                and every import. Preview-first, same confirm discipline as
                Import Save; the restore goes through the same tombstone +
                commit path, so the pre-restore state becomes the new backup
                (a recoverable swap, never a destructive leap). */}
            {backupPreview && !importPreview && (
              <div className="p-2.5 rounded-xl bg-linen border border-stone-line space-y-2">
                <p className="text-xs text-espresso leading-snug">
                  A previous save from <strong>Day {backupPreview.day}</strong>{' '}
                  ({getSeasonLabel(backupPreview.season)}) · {backupPreview.metCount} neighbors ·{' '}
                  {backupPreview.memoriesCount} memories is kept safe. Restore it?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const summary = `Restored the previous save (Day ${backupPreview.day}, ${getSeasonLabel(backupPreview.season)}).`;
                      const loadedState = backupPreview.state;
                      setBackupPreview(null);
                      setSaveMessage(null);
                      onImportSave(loadedState, summary);
                    }}
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-stone-line bg-linen hover:bg-linen-deep text-xs font-semibold text-espresso cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                  >
                    <History className="w-3.5 h-3.5 text-sage" aria-hidden="true" />
                    <span>Restore previous save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBackupPreview(null)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-linen-deep border border-stone-line text-xs font-semibold text-espresso cursor-pointer transition-colors"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Desktop shortcut reference — closes the "controls taught nowhere" gap */}
        <div className="hidden sm:block mt-4 rounded-xl bg-linen-deep border border-parchment px-3.5 py-3">
          <div className="text-[11px] font-semibold tracking-wide text-espresso-muted uppercase mb-1.5">
            Keyboard reference
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {SHORTCUT_ROWS.map((row) => (
              <li key={row.keys} className="flex items-center gap-1.5 min-w-0">
                <kbd className="font-mono-nums font-semibold text-espresso bg-linen border border-stone-line rounded px-1.5 py-0.5 text-[11px] whitespace-nowrap">
                  {row.keys}
                </kbd>
                <span className="text-xs text-umber truncate">{row.label}</span>
              </li>
            ))}
          </ul>
        </div>
        {/* Mobile touch reference — sibling (not child) so sm:hidden actually applies */}
        <div className="sm:hidden mt-3 rounded-xl bg-linen-deep border border-parchment px-3.5 py-2.5">
          <p className="text-xs font-semibold text-espresso mb-1.5">Touch Controls</p>
          <ul className="text-xs text-umber leading-relaxed space-y-0.5">
            <li>Thumbstick (bottom-left): walk</li>
            <li>Tap neighbor or prop: interact</li>
            <li>Drag with one finger: rotate the view</li>
            <li>Pinch with two fingers: zoom in and out</li>
            <li>Camera button (top-right): open the viewfinder</li>
          </ul>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[46px] rounded-xl bg-terracotta-deep hover:bg-terracotta text-base font-semibold text-linen transition-colors cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full min-h-[46px] rounded-xl bg-linen-deep hover:bg-parchment border border-stone-line text-sm font-semibold text-espresso transition-colors cursor-pointer"
          >
            Return to Title
          </button>
          <button
            type="button"
            onClick={() => {
              if (!resetArmed) {
                setResetArmed(true);
                return;
              }
              setResetArmed(false);
              onResetWorld();
            }}
            onBlur={() => setResetArmed(false)}
            aria-label={
              resetArmed
                ? 'Confirm: erase this neighborhood and start fresh'
                : 'Start a fresh neighborhood (erases saved progress)'
            }
            className={`w-full min-h-[44px] rounded-xl text-sm font-medium transition-colors cursor-pointer border ${
              resetArmed
                ? 'bg-terracotta-deep hover:bg-terracotta text-linen border-terracotta-deep'
                : 'bg-transparent hover:bg-card-warm text-clay-ink border-transparent'
            }`}
          >
            {resetArmed ? 'Erase everything and start fresh?' : 'Start Fresh Neighborhood'}
          </button>
        </div>
      </div>
    </div>
  );
};
