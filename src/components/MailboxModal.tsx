import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Mail, Send, Sparkles, Stamp, X } from 'lucide-react';
import {
  POSTCARD_MOTIFS,
  PostcardMotifId,
  VillageStampDef,
  VillageStampId,
  derivePostalDeskView,
} from '../game/mail';
import { ResidentId, WorldState } from '../game/types';
import { resolvePortrait } from '../game/dialogue/assets';
import { cozyAudio } from '../game/audio';
import { PortraitCanvas } from './DialogueVisuals';
import { UI_PALETTE } from './uiPalette';
import { useDialogA11y } from './useDialogA11y';

export type MailboxTabId = 'inbox' | 'postcard' | 'stamps';

interface MailboxModalProps {
  open: boolean;
  world: WorldState;
  initialTab?: MailboxTabId;
  onClose: () => void;
  onMarkLetterRead: (letterId: string) => void;
  onReplyToLetter: (letterId: string, replyId: string) => void;
  onSendGreeting: (residentId: ResidentId, motifId: PostcardMotifId) => void;
}

function accentColorForTone(tone: VillageStampDef['accentTone']): string {
  switch (tone) {
    case 'terracotta':
      return UI_PALETTE.terracotta;
    case 'sage':
      return UI_PALETTE.sage;
    case 'honey':
      return UI_PALETTE.honey;
    case 'espresso':
    default:
      return UI_PALETTE.espresso;
  }
}

const StampArtwork: React.FC<{ stampId: VillageStampId; stroke: string }> = ({ stampId, stroke }) => {
  switch (stampId) {
    case 'willow_leaf':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 34 C16 20, 26 14, 36 12 C34 24, 26 32, 12 34 Z" />
          <path d="M12 34 L30 18" />
        </g>
      );
    case 'carrier_satchel':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="11" y="17" width="26" height="17" rx="3" />
          <path d="M11 22 L24 28 L37 22" />
          <path d="M17 17 C17 12, 31 12, 31 17" />
        </g>
      );
    case 'sourdough_wheat':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="24" cy="28" rx="11" ry="7" />
          <path d="M18 24 L21 28 M24 22 L24 29 M30 24 L27 28" />
          <path d="M24 10 L24 19 M20 13 L24 16 L28 13" />
        </g>
      );
    case 'copper_escapement':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="24" r="9" />
          <circle cx="24" cy="24" r="3" />
          <path d="M24 11 V14 M24 34 V37 M11 24 H14 M34 24 H37 M15 15 L17 17 M31 31 L33 33 M33 15 L31 17 M17 31 L15 33" />
        </g>
      );
    case 'gazebo_bell':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 30 C16 20, 19 15, 24 15 C29 15, 32 20, 32 30 Z" />
          <path d="M13 30 H35" />
          <circle cx="24" cy="34" r="2.2" />
          <path d="M24 11 V15" />
        </g>
      );
    case 'orchard_lantern':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="17" y="17" width="14" height="16" rx="4" />
          <path d="M20 14 H28 M19 36 H29 M24 10 V14" />
          <path d="M24 21 C26 24, 26 27, 24 28 C22 27, 22 24, 24 21 Z" />
        </g>
      );
    case 'sunbeam_fern':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 36 V14" />
          <path d="M24 28 C19 27, 15 24, 14 21" />
          <path d="M24 23 C29 22, 33 19, 34 16" />
          <path d="M24 18 C20 17, 17 15, 16 12" />
        </g>
      );
    case 'linden_bookmark':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 12 H31 V36 L24 30 L17 36 Z" />
          <circle cx="24" cy="19" r="2.2" />
        </g>
      );
    case 'cedar_plane':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 31 H37 V26 H16 L11 31 Z" />
          <path d="M22 26 L27 14 H31 L26 26" />
          <path d="M16 20 C14 16, 17 13, 21 15" />
        </g>
      );
    case 'steaming_cup':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 23 H31 V30 C31 33, 28 35, 22.5 35 C17 35, 14 33, 14 30 Z" />
          <path d="M31 24 H34 C36 24, 36 29, 34 29 H31" />
          <path d="M19 18 C18 15, 21 14, 20 11 M26 18 C25 15, 28 14, 27 11" />
        </g>
      );
    case 'pond_dragonfly':
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 15 V36" />
          <ellipse cx="17" cy="20" rx="6" ry="2.6" />
          <ellipse cx="31" cy="20" rx="6" ry="2.6" />
          <ellipse cx="18" cy="26" rx="5" ry="2" />
          <ellipse cx="30" cy="26" rx="5" ry="2" />
        </g>
      );
    case 'chalk_star':
    default:
      return (
        <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="24,11 27.6,19.2 36.5,20 29.8,25.9 31.8,34.7 24,30 16.2,34.7 18.2,25.9 11.5,20 20.4,19.2" />
        </g>
      );
  }
};

const StampBadgeSvg: React.FC<{
  stamp: VillageStampDef;
  owned: boolean;
  size?: 'sm' | 'md';
}> = ({ stamp, owned, size = 'md' }) => {
  const accent = owned ? accentColorForTone(stamp.accentTone) : UI_PALETTE.stoneLine;
  const dim = size === 'sm' ? 'w-12 h-12' : 'w-16 h-16';
  return (
    <svg
      viewBox="0 0 48 48"
      className={`${dim} shrink-0`}
      aria-hidden="true"
    >
      <rect
        x="4"
        y="4"
        width="40"
        height="40"
        rx="4"
        fill={owned ? UI_PALETTE.linen : UI_PALETTE.cardWarm}
        stroke={accent}
        strokeWidth="2"
        strokeDasharray="3 2"
      />
      <rect
        x="8"
        y="8"
        width="32"
        height="32"
        rx="2"
        fill="none"
        stroke={accent}
        strokeWidth="1"
        opacity={owned ? 0.5 : 0.35}
      />
      <g opacity={owned ? 1 : 0.32}>
        <StampArtwork stampId={stamp.id} stroke={accent} />
      </g>
    </svg>
  );
};

export const MailboxModal: React.FC<MailboxModalProps> = ({
  open,
  world,
  initialTab = 'inbox',
  onClose,
  onMarkLetterRead,
  onReplyToLetter,
  onSendGreeting,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(dialogRef, open);

  const desk = useMemo(() => derivePostalDeskView(world), [world]);
  const [tab, setTab] = useState<MailboxTabId>(initialTab);
  const [selectedLetterId, setSelectedLetterId] = useState<string>(
    () => desk.letters[0]?.def.id ?? 'welcome_committee',
  );
  const [selectedRecipientId, setSelectedRecipientId] = useState<ResidentId>(
    () => desk.outboxRecipients[0]?.residentId ?? 'clara',
  );
  const [selectedMotifId, setSelectedMotifId] = useState<PostcardMotifId>(
    POSTCARD_MOTIFS[0].id,
  );
  const [selectedStampNote, setSelectedStampNote] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  // Keep selected letter synced & mark newly inspected unlocked letter as read
  const activeLetter = useMemo(
    () => desk.letters.find((l) => l.def.id === selectedLetterId) ?? desk.letters[0] ?? null,
    [desk.letters, selectedLetterId],
  );

  useEffect(() => {
    if (!open || tab !== 'inbox' || !activeLetter) return;
    if (activeLetter.def.id !== selectedLetterId) {
      setSelectedLetterId(activeLetter.def.id);
    }
    if (!activeLetter.isRead) {
      onMarkLetterRead(activeLetter.def.id);
    }
  }, [open, tab, activeLetter, selectedLetterId, onMarkLetterRead]);

  // Keep recipient valid if first resident met changes
  const activeRecipient = useMemo(
    () =>
      desk.outboxRecipients.find((r) => r.residentId === selectedRecipientId) ??
      desk.outboxRecipients[0] ??
      null,
    [desk.outboxRecipients, selectedRecipientId],
  );

  if (!open) return null;

  const activeMotif =
    POSTCARD_MOTIFS.find((m) => m.id === selectedMotifId) ?? POSTCARD_MOTIFS[0];

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-2 sm:p-4 bg-espresso/45 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Village Post & Stamp Folio"
        className="w-full max-w-3xl max-h-[90dvh] flex flex-col bg-linen border border-stone-line rounded-2xl shadow-elevation-drawer overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-stone-line bg-linen-deep flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-terracotta shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg sm:text-2xl font-bold text-espresso leading-tight">
                Willow Mailbox &amp; Village Post
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-espresso-muted mt-0.5">
              Read letters from neighbors, mail thoughtful postcards, and collect village postmarks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Village Post"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-stone-line bg-linen hover:bg-card-warm text-espresso flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-parchment bg-card-warm flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Village Post Sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'inbox'}
              onClick={() => {
                cozyAudio.playUiTap(1.04);
                setTab('inbox');
              }}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                tab === 'inbox'
                  ? 'bg-terracotta-deep text-linen border-terracotta-deep'
                  : 'bg-linen text-espresso border-stone-line hover:bg-linen-deep'
              }`}
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Inbox ({desk.unlockedCount})</span>
              {desk.unreadCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-honey text-espresso text-[10px] font-bold font-mono-nums">
                  {desk.unreadCount} new
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'postcard'}
              onClick={() => {
                cozyAudio.playUiTap(1.04);
                setTab('postcard');
              }}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                tab === 'postcard'
                  ? 'bg-terracotta-deep text-linen border-terracotta-deep'
                  : 'bg-linen text-espresso border-stone-line hover:bg-linen-deep'
              }`}
            >
              <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Send Postcard</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'stamps'}
              onClick={() => {
                cozyAudio.playUiTap(1.04);
                setTab('stamps');
              }}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                tab === 'stamps'
                  ? 'bg-terracotta-deep text-linen border-terracotta-deep'
                  : 'bg-linen text-espresso border-stone-line hover:bg-linen-deep'
              }`}
            >
              <Stamp className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Stamp Folio ({desk.stampsCollected}/{desk.totalStamps})
              </span>
            </button>
          </div>

          <div className="text-xs font-mono-nums text-espresso-muted hidden sm:block">
            Day {world.day} · {desk.repliedCount + desk.outboxSentCount} postcards mailed
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto storybook-scroll p-4 sm:p-6">
          {/* ================= 1. INBOX ================= */}
          {tab === 'inbox' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Letter List */}
              <div className="md:col-span-5 flex flex-col gap-2">
                {desk.letters.map((entry) => {
                  const selected = activeLetter?.def.id === entry.def.id;
                  return (
                    <button
                      key={entry.def.id}
                      type="button"
                      onClick={() => {
                        cozyAudio.playPageTurn();
                        setSelectedLetterId(entry.def.id);
                      }}
                      className={`w-full min-h-[54px] text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                        selected
                          ? 'bg-linen-deep border-terracotta-deep shadow-elevation-card'
                          : 'bg-card-warm border-parchment hover:bg-linen-deep'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display text-sm font-semibold text-espresso truncate">
                            {entry.def.subject}
                          </span>
                          {!entry.isRead && (
                            <span className="px-1.5 py-0.5 rounded bg-terracotta-deep text-linen text-[10px] font-semibold uppercase tracking-wide">
                              New
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-espresso-muted truncate mt-0.5">
                          From {entry.def.senderLabel}
                        </p>
                      </div>
                      {entry.repliedChoiceId && (
                        <span
                          title="Postcard reply sent"
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-sage-deep shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Replied</span>
                        </span>
                      )}
                    </button>
                  );
                })}

                {desk.lockedCount > 0 && desk.nextLockedHint && (
                  <div className="p-3 rounded-xl border border-dashed border-stone-line bg-card-warm text-xs text-umber leading-relaxed">
                    <span className="font-semibold text-espresso block mb-0.5">
                      {desk.lockedCount} more {desk.lockedCount === 1 ? 'letter' : 'letters'} waiting down the road
                    </span>
                    {desk.nextLockedHint}
                  </div>
                )}
              </div>

              {/* Letter Reader & Reply Desk */}
              <div className="md:col-span-7">
                {activeLetter ? (
                  <article className="p-4 sm:p-5 rounded-2xl bg-card-warm border border-parchment shadow-elevation-card space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl border border-stone-line bg-linen overflow-hidden shrink-0">
                          <PortraitCanvas
                            descriptor={resolvePortrait(undefined, activeLetter.def.senderId)}
                            size={48}
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-bold text-espresso leading-tight">
                            {activeLetter.def.subject}
                          </h3>
                          <p className="text-xs text-espresso-muted mt-0.5">
                            {activeLetter.def.senderLabel} · {activeLetter.def.senderRole}
                          </p>
                        </div>
                      </div>
                      {(() => {
                        const letterStamp = desk.stamps.find(
                          (s) => s.def.id === activeLetter.def.stampId,
                        );
                        return letterStamp ? (
                          <div className="flex flex-col items-center shrink-0">
                            <StampBadgeSvg
                              stamp={letterStamp.def}
                              owned={letterStamp.owned}
                              size="sm"
                            />
                            <span className="text-[10px] text-espresso-muted mt-0.5 font-medium">
                              {letterStamp.owned ? 'Stamp kept' : 'Reply to earn'}
                            </span>
                          </div>
                        ) : null;
                      })()}
                    </div>

                    <div className="border-t border-parchment pt-3 space-y-2.5 text-sm text-espresso leading-relaxed">
                      <p className="font-display italic text-umber">{activeLetter.def.salutation}</p>
                      {activeLetter.def.paragraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                      <p className="font-display italic text-umber pt-1">{activeLetter.def.closing}</p>
                    </div>

                    {/* Reply Postcard Choice */}
                    <div className="border-t border-parchment pt-3.5">
                      {activeLetter.repliedChoiceId ? (
                        (() => {
                          const chosen = activeLetter.def.replies.find(
                            (r) => r.id === activeLetter.repliedChoiceId,
                          );
                          return (
                            <div className="p-3 rounded-xl bg-linen border border-stone-line space-y-1">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-sage-deep">
                                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Postcard Reply Sent</span>
                              </div>
                              {chosen && (
                                <>
                                  <p className="text-xs text-espresso italic">
                                    “{chosen.sentCardLine}”
                                  </p>
                                  <p className="text-xs text-espresso-muted">
                                    {chosen.residentReaction}
                                  </p>
                                </>
                              )}
                            </div>
                          );
                        })()
                      ) : (
                        <div className="space-y-2">
                          <div className="text-xs font-semibold uppercase tracking-wide text-espresso-muted">
                            Mail a Postcard Reply
                          </div>
                          {activeLetter.def.replies.map((reply) => (
                            <button
                              key={reply.id}
                              type="button"
                              onClick={() => onReplyToLetter(activeLetter.def.id, reply.id)}
                              className="w-full min-h-[48px] text-left p-3 rounded-xl bg-linen hover:bg-linen-deep border border-stone-line transition-colors cursor-pointer space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-terracotta-deep">
                                  {reply.toneLabel} Reply
                                </span>
                                <span className="text-[11px] font-medium text-sage-deep">
                                  {activeLetter.stampOwned ? 'Warms bond' : 'Warms bond & earns stamp'}
                                </span>
                              </div>
                              <div className="text-sm font-medium text-espresso">
                                {reply.buttonLabel}
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                ) : (
                  <div className="p-6 rounded-2xl bg-card-warm border border-parchment text-sm text-umber">
                    Your Willow Mailbox stands ready by the garden fence.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= 2. SEND POSTCARD ================= */}
          {tab === 'postcard' && (
            <div className="space-y-5">
              {desk.outboxRecipients.length === 0 ? (
                <div className="p-5 rounded-2xl bg-card-warm border border-parchment text-center space-y-1.5">
                  <h3 className="font-display text-lg font-semibold text-espresso">
                    Introduce Yourself Along the Lane First
                  </h3>
                  <p className="text-sm text-umber max-w-md mx-auto">
                    Say hello in person to any neighbor around Fountain Plaza, Mirror Pond, or the shops to add their cottage address to your postcard ledger.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Recipient & Stationery Selection */}
                  <div className="md:col-span-6 space-y-4">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-espresso-muted mb-2">
                        1. Address To a Neighbor
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {desk.outboxRecipients.map((rec) => {
                          const selected = activeRecipient?.residentId === rec.residentId;
                          return (
                            <button
                              key={rec.residentId}
                              type="button"
                              onClick={() => {
                                cozyAudio.playUiTap(1.02);
                                setSelectedRecipientId(rec.residentId);
                              }}
                              className={`min-h-[48px] text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                selected
                                  ? 'bg-linen-deep border-terracotta-deep shadow-elevation-card'
                                  : 'bg-card-warm border-parchment hover:bg-linen-deep'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-display text-sm font-semibold text-espresso truncate">
                                  {rec.name}
                                </div>
                                <div className="text-[11px] text-espresso-muted truncate">
                                  {rec.sentToday
                                    ? 'Card mailed today'
                                    : rec.stampOwned
                                    ? rec.roleLabel
                                    : `Earns ${rec.stampTitle}`}
                                </div>
                              </div>
                              {rec.sentToday && (
                                <Check className="w-4 h-4 text-sage-deep shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-espresso-muted mb-2">
                        2. Pick Cardstock Motif
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {POSTCARD_MOTIFS.map((motif) => {
                          const selected = activeMotif.id === motif.id;
                          return (
                            <button
                              key={motif.id}
                              type="button"
                              onClick={() => {
                                cozyAudio.playUiTap(1.06);
                                setSelectedMotifId(motif.id);
                              }}
                              className={`min-h-[48px] text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-linen-deep border-terracotta-deep shadow-elevation-card'
                                  : 'bg-card-warm border-parchment hover:bg-linen-deep'
                              }`}
                            >
                              <div className="text-xs font-semibold text-espresso">
                                {motif.title}
                              </div>
                              <div className="text-[11px] text-espresso-muted mt-0.5">
                                {motif.subtitle}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Live Postcard Preview & Send Button */}
                  <div className="md:col-span-6 flex flex-col justify-between p-4 sm:p-5 rounded-2xl bg-card-warm border border-parchment shadow-elevation-card space-y-4">
                    {activeRecipient && (
                      <>
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-terracotta-deep">
                                {activeMotif.title} Postcard
                              </span>
                              <h3 className="font-display text-lg font-bold text-espresso mt-0.5">
                                To {activeRecipient.name}
                              </h3>
                              <p className="text-xs text-espresso-muted">
                                {activeRecipient.roleLabel} · Willow Square Delivery
                              </p>
                            </div>
                            <div className="w-12 h-12 rounded-xl border border-stone-line bg-linen overflow-hidden shrink-0">
                              <PortraitCanvas
                                descriptor={resolvePortrait(undefined, activeRecipient.residentId)}
                                size={48}
                              />
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-linen border border-stone-line text-sm text-espresso italic leading-relaxed">
                            “{activeMotif.greetingLine}”
                          </div>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-parchment">
                          <button
                            type="button"
                            disabled={activeRecipient.sentToday}
                            onClick={() =>
                              onSendGreeting(activeRecipient.residentId, activeMotif.id)
                            }
                            className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                              activeRecipient.sentToday
                                ? 'bg-linen-deep text-espresso-muted border border-stone-line cursor-not-allowed'
                                : 'bg-terracotta-deep hover:bg-terracotta text-linen cursor-pointer'
                            }`}
                          >
                            <Send className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {activeRecipient.sentToday
                                ? `Already Mailed ${activeRecipient.name} Today`
                                : `Drop Postcard in Willow Mailbox`}
                            </span>
                          </button>
                          <p className="text-[11px] text-center text-espresso-muted">
                            Sending a morning card gently deepens your bond and saves their village stamp.
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= 3. STAMP FOLIO ================= */}
          {tab === 'stamps' && (
            <div className="space-y-4">
              {selectedStampNote && (
                <div className="p-3 rounded-xl bg-linen-deep border border-stone-line text-xs sm:text-sm text-espresso flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-honey-ink shrink-0" aria-hidden="true" />
                  <span>{selectedStampNote}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {desk.stamps.map(({ def, owned }) => (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => {
                      if (owned) {
                        cozyAudio.playWaxSealTap();
                        setSelectedStampNote(`${def.title} (${def.caption}) — pressed neatly into your village folio.`);
                      } else {
                        cozyAudio.playUiTap(0.95);
                        setSelectedStampNote(`${def.title}: ${def.unlockSummary}`);
                      }
                    }}
                    className={`min-h-[88px] text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center gap-3 ${
                      owned
                        ? 'bg-linen border-stone-line hover:bg-linen-deep shadow-sm'
                        : 'bg-card-warm border-dashed border-parchment hover:bg-linen-deep'
                    }`}
                  >
                    <StampBadgeSvg stamp={def} owned={owned} size="md" />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-semibold text-espresso truncate">
                        {owned ? def.title : 'Uncollected Stamp'}
                      </div>
                      <div className="text-[11px] font-medium text-terracotta-deep truncate">
                        {def.caption}
                      </div>
                      <p className="text-[11px] text-umber mt-1 leading-snug line-clamp-2">
                        {owned ? def.unlockSummary : `Hint: ${def.unlockSummary}`}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
