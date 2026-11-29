import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Gift,
  Heart,
  HeartHandshake,
  History,
  Smile,
  Sparkles,
  Sprout,
  UserRound,
  X,
} from 'lucide-react';
import {
  CharacterEmotion,
  DialogueChoice,
  DialogueSession,
  PersonalItemId,
  PlayerNpcRelation,
  RelationshipTier,
  ResidentProgress,
  StoryFlags,
  WorldState,
} from '../game/types';
import { isChoiceAvailable } from '../game/narrative';
import { resolvePortrait, resolveSubjectImage, subjectForItem } from '../game/dialogue/assets';
import { PortraitCanvas, SubjectCanvas, useDialogueVisualSize } from './DialogueVisuals';
import { useDialogA11y } from './useDialogA11y';

/**
 * BUILD 04 a11y floor (Doc 08 §7.5): the five DialogueChoice tones each carry a
 * distinct tactile style in the storybook palette family — warm (terracotta
 * rose), curious (honey), gentle (sage), practical (stone) and blunt (firmer
 * clay red). Gift choices keep their dedicated sage treatment.
 */
const TONE_STYLES: Record<NonNullable<DialogueChoice['tone']>, string> = {
  warm: 'bg-[#F8EEE8] hover:bg-[#F0E2DA] border-[#D9B9AB] text-[#4A2E24]',
  curious: 'bg-[#F8F1E0] hover:bg-[#F1E6CC] border-[#DFC58A] text-[#4A3914]',
  gentle: 'bg-[#F0F5EE] hover:bg-[#E5EEE3] border-[#B0C6B0] text-[#243628]',
  practical: 'bg-[#F4EBDD] hover:bg-[#EBE0D0] border-[#D4C4AE] text-espresso',
  blunt: 'bg-[#F3E6E1] hover:bg-[#EBDBD5] border-[#C5A294] text-[#4A2E24]',
};

const TONE_CHEVRONS: Record<NonNullable<DialogueChoice['tone']>, string> = {
  warm: 'text-terracotta',
  curious: 'text-[#B98A2E]',
  gentle: 'text-sage',
  practical: 'text-espresso-muted',
  blunt: 'text-[#9E614C]',
};
import {
  getEmotionLabel,
  getHeartLevel,
  getRelationshipTier,
  getRelationshipTierLabel,
} from '../game/relationships';
import { getOwnedGiftableItems, PERSONAL_ITEM_CATEGORY_LABELS, PERSONAL_ITEM_MAP, getGiftTierHint } from '../game/inventory';
import { RESIDENTS } from '../game/residents';
import { PropInteractionResult } from '../game/actions';

function renderRelationshipTierIcon(tier: RelationshipTier, label: string) {
  const title = `Relationship status: ${label}`;
  switch (tier) {
    case 'kindred':
      return (
        <span
          className="inline-flex items-center justify-center text-[#D48B1F]"
          title={title}
          aria-label={title}
          data-relationship-tier={tier}
        >
          <Sparkles className="w-3.5 h-3.5 fill-honey/25" />
        </span>
      );
    case 'close':
      return (
        <span
          className="inline-flex items-center justify-center text-terracotta-deep"
          title={title}
          aria-label={title}
          data-relationship-tier={tier}
        >
          <HeartHandshake className="w-3.5 h-3.5" />
        </span>
      );
    case 'friendly':
      return (
        <span
          className="inline-flex items-center justify-center text-terracotta"
          title={title}
          aria-label={title}
          data-relationship-tier={tier}
        >
          <Smile className="w-3.5 h-3.5" />
        </span>
      );
    case 'acquaintance':
      return (
        <span
          className="inline-flex items-center justify-center text-sage"
          title={title}
          aria-label={title}
          data-relationship-tier={tier}
        >
          <Sprout className="w-3.5 h-3.5" />
        </span>
      );
    case 'stranger':
    default:
      return (
        <span
          className="inline-flex items-center justify-center text-[#8C7D6F]"
          title={title}
          aria-label={title}
          data-relationship-tier={tier}
        >
          <UserRound className="w-3.5 h-3.5" />
        </span>
      );
  }
}

/** UI-only conversation history — last 6 displayed lines, never persisted. */
interface DialogueHistoryEntry {
  speaker: string;
  text: string;
}

const HISTORY_LINES = 6;

interface DialogueSheetProps {
  session: DialogueSession | null;
  propCard: PropInteractionResult | null;
  residentProgress: ResidentProgress | null;
  playerRelation?: PlayerNpcRelation | null;
  emotion?: CharacterEmotion;
  flags: StoryFlags;
  sideFlags?: Record<string, boolean | number | string>;
  world?: WorldState;
  onSelectChoice: (choice: DialogueChoice) => void;
  onGiveGift?: (itemId: PersonalItemId) => void;
  onClose: () => void;
  onPropAction: (actionType: NonNullable<PropInteractionResult['actionType']>) => void;
}

export const DialogueSheet: React.FC<DialogueSheetProps> = ({
  session,
  propCard,
  residentProgress,
  playerRelation,
  emotion,
  flags,
  sideFlags = {},
  world,
  onSelectChoice,
  onGiveGift,
  onClose,
  onPropAction,
}) => {
  const [giftPickerOpen, setGiftPickerOpen] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [history, setHistory] = useState<DialogueHistoryEntry[]>([]);
  const visualSize = useDialogueVisualSize();
  const propDialogRef = useRef<HTMLDivElement | null>(null);
  const convoDialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(propDialogRef, Boolean(propCard));
  useDialogA11y(convoDialogRef, Boolean(session));
  const lastNodeIdRef = useRef<string | null>(null);

  useEffect(() => {
    setGiftPickerOpen(false);
  }, [session?.residentId, session?.currentNodeId]);

  useEffect(() => {
    setHistory([]);
    setHistoryOpen(false);
    lastNodeIdRef.current = null;
  }, [session?.residentId, session?.topicId]);

  useEffect(() => {
    if (!session) {
      lastNodeIdRef.current = null;
      return;
    }
    const prevId = lastNodeIdRef.current;
    lastNodeIdRef.current = session.currentNodeId;
    if (prevId === null || prevId === session.currentNodeId) return;
    const prevNode = session.nodes[prevId];
    if (!prevNode) return;
    setHistory((prev) =>
      [...prev, { speaker: prevNode.speakerName, text: prevNode.text }].slice(-HISTORY_LINES),
    );
  }, [session?.currentNodeId, session?.residentId]);

  const handleSelectChoice = (choice: DialogueChoice) => {
    setHistory((prev) =>
      [...prev, { speaker: 'You', text: choice.label }].slice(-HISTORY_LINES),
    );
    onSelectChoice(choice);
  };

  if (!session && !propCard) return null;

  if (propCard) {
    const subjectDesc = resolveSubjectImage(propCard.subjectImageKey);
    return (
      <div
        className="fixed inset-0 z-30 flex items-end justify-center p-3 sm:p-5 bg-espresso/15"
        onClick={onClose}
      >
        <div
          ref={propDialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={propCard.title}
          onClick={(e) => e.stopPropagation()}
          className="animate-sheet-rise w-full max-w-lg bg-linen border border-[#C9B79E] ring-1 ring-inset ring-[#EDE4D4] rounded-[1.35rem] shadow-elevation-sheet p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <div className="animate-portrait-fade shrink-0 rounded-[26%] border-2 border-dashed border-[#C9B79E] bg-[#F6F0E4] overflow-hidden shadow-sm">
              <SubjectCanvas descriptor={subjectDesc} size={visualSize} />
            </div>
            <div className="flex items-start justify-between gap-3 min-w-0 flex-1">
              <div className="min-w-0 pt-1.5">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.08em] text-espresso-muted">
                  Taking a closer look
                </p>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-espresso leading-snug break-words">
                  {propCard.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close inspection"
                className="min-h-[44px] min-w-[44px] -my-1 -mr-1.5 flex items-center justify-center rounded-xl text-espresso-muted hover:bg-[#EFE5D5] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div tabIndex={0}
          className="mt-2.5 text-[15px] sm:text-base text-[#3D3128] leading-relaxed max-h-[26vh] overflow-y-auto storybook-scroll pr-1">
            {propCard.gainedItems && propCard.gainedItems.length > 0 && (
              <div
                className="flex flex-wrap gap-1.5 mb-2.5"
                aria-label="Tucked into your satchel"
              >
                {propCard.gainedItems.map((chip) => (
                  <span
                    key={`${chip.itemId}-${chip.count}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#EEF3EC] border border-[#A7C0A8] px-2 py-1 text-xs font-semibold text-[#38553C]"
                  >
                    <Sparkles className="w-3 h-3 text-sage" aria-hidden="true" />
                    +{chip.count} {PERSONAL_ITEM_MAP[chip.itemId]?.label ?? chip.itemId}
                  </span>
                ))}
              </div>
            )}
            {propCard.body}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-line bg-[#F3EADF] hover:bg-[#EADDCB] text-sm font-medium text-espresso transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
            {propCard.actionLabel && propCard.actionType && (
              <button
                type="button"
                onClick={() => onPropAction(propCard.actionType!)}
                className="min-h-[44px] px-4.5 py-2 rounded-xl bg-terracotta-deep hover:bg-terracotta text-sm font-semibold text-linen transition-colors cursor-pointer whitespace-nowrap"
              >
                {propCard.actionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!session) return null;
  const node =
    session.nodes[session.currentNodeId] ??
    session.nodes.root ??
    Object.values(session.nodes)[0];
  if (!node) return null;
  const trust = playerRelation
    ? getHeartLevel(playerRelation.affinity)
    : residentProgress?.trust ?? 0;
  const resolvedTier: RelationshipTier = playerRelation
    ? getRelationshipTier(playerRelation.affinity)
    : session.tier ?? 'stranger';
  const tierLabel = getRelationshipTierLabel(resolvedTier);
  const emotionLabel = emotion ? getEmotionLabel(emotion) : node.moodLabel;
  const milestoneSeq = session.milestonePulseSeq ?? 0;
  const portraitDesc = resolvePortrait(node.portraitKey, session.residentId);

  const availableChoices = node.choices.filter((c) =>
    world
      ? isChoiceAvailable(c, world, session.residentId)
      : isChoiceAvailable(c, flags, trust, sideFlags),
  );

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center p-3 sm:p-5 bg-espresso/15"
      onClick={onClose}
    >
      <div
        ref={convoDialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Conversation with ${node.speakerName}`}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-rise w-full max-w-xl bg-linen border border-[#C9B79E] ring-1 ring-inset ring-[#EDE4D4] rounded-[1.35rem] shadow-elevation-sheet p-4 sm:p-5.5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div
              key={milestoneSeq > 0 ? `${session.residentId}-milestone-${milestoneSeq}` : `${session.residentId}-idle`}
              data-testid="resident-dialogue-avatar"
              data-milestone-seq={milestoneSeq}
              className={`animate-portrait-fade rounded-[26%] border-2 overflow-hidden shrink-0 shadow-sm ${
                milestoneSeq > 0 ? 'animate-avatar-milestone border-honey' : 'border-[#E6DAC7]'
              }`}
              style={{ width: visualSize, height: visualSize }}
              aria-hidden="true"
            >
              <PortraitCanvas descriptor={portraitDesc} size={visualSize} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="font-display text-lg sm:text-xl font-semibold text-espresso truncate">
                  {node.speakerName}
                </h2>
                {renderRelationshipTierIcon(resolvedTier, tierLabel)}
                <div
                  key={trust}
                  className="flex items-center gap-0.5 ml-0.5 animate-heart-fill"
                  role="img"
                  aria-label={`Friendship ${trust} of 5`}
                >
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <Heart
                      key={idx}
                      className={`w-3 h-3 ${
                        idx < trust
                          ? 'fill-terracotta text-terracotta'
                          : 'fill-transparent text-heart-empty'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="text-[11px] sm:text-xs text-espresso-muted flex items-center gap-x-1.5 flex-wrap leading-tight mt-1">
                <span className="whitespace-nowrap">{node.speakerRole} ·</span>
                <span className="whitespace-nowrap">{emotionLabel} ·</span>
                <span className="font-medium text-sage-deep whitespace-nowrap">{tierLabel}</span>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              aria-expanded={historyOpen}
              aria-controls="dialogue-history-drawer"
              aria-label={historyOpen ? 'Hide recent lines' : 'Show recent lines'}
              data-testid="dialogue-history-toggle"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-espresso-muted hover:bg-[#EFE5D5] transition-colors cursor-pointer"
            >
              <History className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close conversation"
              className="min-h-[44px] min-w-[44px] -mt-0 -mr-1.5 flex items-center justify-center rounded-xl text-espresso-muted hover:bg-[#EFE5D5] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {historyOpen && (
          <div
            id="dialogue-history-drawer"
            data-testid="dialogue-history-drawer"
            aria-label="Recent conversation lines"
            tabIndex={0}
            className="mt-3 rounded-xl bg-card-warm border border-[#E2D4C0] p-2.5 max-h-[18vh] overflow-y-auto storybook-scroll space-y-1.5"
          >
            {history.length === 0 ? (
              <p className="text-xs text-espresso-muted px-1">The conversation just began.</p>
            ) : (
              history.map((entry, idx) => (
                <p key={`${idx}-${entry.speaker}`} className="text-[13px] text-[#4A3E33] leading-snug">
                  <span className="font-semibold text-espresso">{entry.speaker}:</span>{' '}
                  {entry.text}
                </p>
              ))
            )}
          </div>
        )}

        {(session.recentToast || session.milestoneLabel) && (
          <div className="mt-2.5 space-y-1">
            {session.milestoneLabel && (
              <div
                className="flex items-center gap-1.5 text-xs font-semibold text-honey-ink"
                data-testid="dialogue-milestone-label"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-honey-deep" />
                <span>{session.milestoneLabel}</span>
              </div>
            )}
            {session.recentToast && (
              <div
                className="flex items-center gap-1.5 text-xs font-semibold text-sage-deep"
                data-testid="dialogue-recent-toast"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-sage" />
                <span>{session.recentToast}</span>
              </div>
            )}
          </div>
        )}

        <div className="relative mt-2.5 sm:mt-3">
          <p
            data-testid="dialogue-prose"
            tabIndex={0}
            aria-label="Conversation text"
            className="text-[15px] sm:text-[16px] text-espresso leading-relaxed max-h-[26vh] sm:max-h-[30vh] overflow-y-auto storybook-scroll pr-1.5 max-w-[62ch]"
          >
            “{node.text}”
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {availableChoices.map((choice) => {
            const tone = choice.tone ?? 'practical';
            const toneClass = TONE_STYLES[tone] ?? TONE_STYLES.practical;
            const chevronClass = TONE_CHEVRONS[tone] ?? TONE_CHEVRONS.practical;
            return (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleSelectChoice(choice)}
                className={`min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 ${toneClass}`}
              >
                <span className="leading-snug">{choice.label}</span>
                <ChevronRight className={`w-4 h-4 shrink-0 ${chevronClass}`} />
              </button>
            );
          })}

          {onGiveGift && (
            <div className="pt-1 border-t border-[#E6DAC7] mt-1 space-y-2">
              <button
                type="button"
                onClick={() => setGiftPickerOpen((v) => !v)}
                className="min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-xl border border-[#B6CBB5] bg-[#EEF3EC] hover:bg-[#E2ECE0] text-sm font-medium text-[#263829] transition-colors cursor-pointer flex items-center gap-2"
              >
                <Gift className="w-4 h-4 text-sage shrink-0" />
                <span>Offer a gift</span>
                {giftPickerOpen ? <ChevronDown className="w-4 h-4 ml-auto" /> : <ChevronRight className="w-4 h-4 ml-auto" />}
              </button>
              {giftPickerOpen && world && (
                <div className="p-2.5 rounded-xl bg-card-warm border border-[#DFD1BC] max-h-[22vh] overflow-y-auto storybook-scroll space-y-1.5">
                  {getOwnedGiftableItems(world).length === 0 ? (
                    <p className="text-xs text-espresso-muted px-1">Nothing giftable in your satchel right now.</p>
                  ) : (
                    getOwnedGiftableItems(world).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onGiveGift(item.id)}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F3EADF] text-sm text-espresso transition-colors cursor-pointer"
                      >
                        {item.label}
                        {item.category && (
                          <span className="ml-1.5 text-[11px] text-espresso-muted">
                            {PERSONAL_ITEM_CATEGORY_LABELS[item.category] ?? item.category}
                          </span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {(node.isEnd || availableChoices.length === 0) && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] w-full px-3.5 py-2.5 rounded-xl border border-stone-line bg-[#F3EADF] hover:bg-[#EADDCB] text-sm font-medium text-espresso transition-colors cursor-pointer"
            >
              Close conversation
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
