import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, Sparkles, X } from 'lucide-react';
import { CottageIcon, HearthIcon, ShelfIcon, VaseIcon } from './icons';
import {
  DECOR_CATEGORIES,
  DecorCategoryId,
  DecorSlotId,
  getDecorSummary,
  getItemsForDecorSlot,
  getPlacedDecorId,
  getSlotsForDecorCategory,
  isDecorItemUnlocked,
} from '../game/decorating';
import { PlayerLocation, WorldState } from '../game/types';
import { CottageStationMode } from './InventoryDrawer';
import { useDialogA11y } from './useDialogA11y';

interface DecoratePanelProps {
  open: boolean;
  world: WorldState;
  playerLocation: PlayerLocation;
  initialCategory?: DecorCategoryId;
  onPlaceItem: (slotId: DecorSlotId, itemId: string) => void;
  onClose: () => void;
  onOpenCottageStation?: (mode: CottageStationMode) => void;
}

/**
 * Willow Step Home & Porch Studio.
 *
 * Designed as a live-scene non-blocking dock (right drawer on desktop, bottom
 * half-sheet on mobile) with no dark dimming overlay and zero backdrop-blur,
 * so players watch their cottage floorboards, walls, reading nook, and porch
 * eaves transform directly on the 3D canvas as they choose pieces.
 */
export const DecoratePanel: React.FC<DecoratePanelProps> = ({
  open,
  world,
  playerLocation,
  initialCategory,
  onPlaceItem,
  onClose,
  onOpenCottageStation,
}) => {
  const defaultCategory: DecorCategoryId =
    initialCategory ?? (playerLocation === 'exterior' ? 'exterior_porch' : 'floor_cozy');
  const [activeCategory, setActiveCategory] = useState<DecorCategoryId>(defaultCategory);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(dialogRef, open);

  // Sync default tab only when opening cleanly from outside/inside context switches
  const prevOpenRef = useRef<boolean>(false);
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      const preferred: DecorCategoryId =
        initialCategory ?? (playerLocation === 'exterior' ? 'exterior_porch' : 'floor_cozy');
      setActiveCategory(preferred);
    }
    prevOpenRef.current = open;
  }, [open, initialCategory, playerLocation]);

  const summary = useMemo(() => getDecorSummary(world), [world]);
  const slots = useMemo(() => getSlotsForDecorCategory(activeCategory), [activeCategory]);

  if (!open) return null;

  const isIndoors = playerLocation === 'cottage_interior';
  const showOutsideHint = isIndoors && activeCategory === 'exterior_porch';
  const showInsideHint = !isIndoors && activeCategory !== 'exterior_porch';

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex items-end sm:items-stretch sm:justify-end p-2 sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="false"
        aria-label="Willow Step Home & Porch Studio"
        data-testid="decorate-panel"
        className="pointer-events-auto w-full sm:w-[410px] max-h-[52dvh] sm:max-h-[calc(100dvh-5.5rem)] sm:mt-16 bg-linen border border-stone-line rounded-2xl shadow-elevation-drawer flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2.5 px-4 py-3 border-b border-[#E5D9C7] shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <CottageIcon className="w-4 h-4 text-terracotta shrink-0" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-espresso leading-tight truncate">
                Willow Step Studio
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-espresso-muted mt-0.5 leading-snug">
              <span className="font-mono-nums font-semibold text-espresso">
                {summary.customizedSlots}/{summary.totalSlots}
              </span>{' '}
              styled · {summary.harmonyLabel} ·{' '}
              <span className="font-mono-nums">
                {summary.unlockedItems}/{summary.totalItems}
              </span>{' '}
              pieces
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close home studio"
            className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-xl text-espresso-muted hover:bg-[#EFE5D5] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Decorating spaces"
          className="px-3 py-2 border-b border-[#EFE5D6] grid grid-cols-4 gap-1.5 shrink-0"
        >
          {DECOR_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={cat.label}
                title={cat.label}
                onClick={() => setActiveCategory(cat.id)}
                className={`min-h-[44px] px-2 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-center ${
                  active
                    ? 'bg-terracotta-deep text-linen'
                    : 'bg-linen-deep text-[#4E4036] hover:bg-[#E7DAC5]'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Indoors quick links to Hearth / Table Vase / Keepsake Shelf */}
        {isIndoors && onOpenCottageStation && (
          <div className="px-3 py-1.5 bg-[#F5EDE0] border-b border-[#E5D9C7] flex items-center gap-1.5 overflow-x-auto shrink-0">
            <span className="text-[11px] font-medium text-espresso-muted whitespace-nowrap shrink-0 pr-1">
              Stations:
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCottageStation('vase');
              }}
              className="min-h-[44px] px-3 py-1.5 rounded-lg bg-linen hover:bg-linen-deep border border-stone-line text-[11px] font-semibold text-espresso flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <VaseIcon className="w-3.5 h-3.5 text-sage" />
              Vase
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCottageStation('shelf');
              }}
              className="min-h-[44px] px-3 py-1.5 rounded-lg bg-linen hover:bg-linen-deep border border-stone-line text-[11px] font-semibold text-espresso flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShelfIcon className="w-3.5 h-3.5 text-terracotta" />
              Shelf
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCottageStation('hearth');
              }}
              className="min-h-[44px] px-3 py-1.5 rounded-lg bg-linen hover:bg-linen-deep border border-stone-line text-[11px] font-semibold text-espresso flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HearthIcon className="w-3.5 h-3.5 text-terracotta" />
              Hearth
            </button>
          </div>
        )}

        {/* Contextual location guidance when editing opposite zone */}
        {(showOutsideHint || showInsideHint) && (
          <div className="px-3.5 py-2 bg-[#EFE6D7] border-b border-[#DFD0BA] text-[11px] text-umber flex items-center gap-2 shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-terracotta shrink-0" aria-hidden="true" />
            <span>
              {showOutsideHint
                ? 'Updates save right away and greet you on the exterior porch.'
                : 'Updates save right away and await you inside Willow Step Cottage.'}
            </span>
          </div>
        )}

        {/* Scrollable Slot Cards */}
        <div tabIndex={0} className="flex-1 overflow-y-auto storybook-scroll p-3 sm:p-4 space-y-4">
          {slots.map((slot) => {
            const items = getItemsForDecorSlot(slot.id);
            const activeItemId = getPlacedDecorId(world, slot.id);

            return (
              <section key={slot.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm sm:text-base font-bold text-espresso leading-tight">
                      {slot.label}
                    </h3>
                    <p className="text-[11px] text-espresso-muted leading-snug">{slot.subtitle}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  {items.map((item) => {
                    const isPlaced = activeItemId === item.id;
                    const unlocked = isDecorItemUnlocked(world, item.id);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onPlaceItem(slot.id, item.id)}
                        data-decor-slot={slot.id}
                        data-decor-item={item.id}
                        aria-pressed={isPlaced}
                        className={`w-full min-h-[56px] p-2.5 sm:p-3 rounded-xl border text-left flex items-start gap-3 transition-colors ${
                          isPlaced
                            ? 'bg-[#EDF3EC] border-[#789D7B] shadow-sm cursor-pointer'
                            : unlocked
                            ? 'bg-card-warm border-parchment hover:bg-[#EFE6D8] cursor-pointer'
                            : 'bg-linen-deep border-dashed border-stone-line opacity-80 cursor-not-allowed'
                        }`}
                      >
                        {/* Dual Material Swatch */}
                        <span
                          aria-hidden="true"
                          className="relative w-10 h-10 rounded-lg border border-stone-line shrink-0 overflow-hidden mt-0.5 shadow-inner"
                          style={{ backgroundColor: item.swatchHex }}
                        >
                          <span
                            className="absolute inset-x-0 bottom-0 h-3.5 border-t border-black/10"
                            style={{ backgroundColor: item.accentSwatchHex }}
                          />
                        </span>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-semibold text-espresso leading-snug">
                              {item.label}
                            </span>
                            {isPlaced ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#416345] shrink-0">
                                <Check className="w-3.5 h-3.5" />
                                Placed
                              </span>
                            ) : !unlocked ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-umber shrink-0">
                                <Lock className="w-3 h-3" />
                                Locked
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-terracotta shrink-0">
                                {item.isDefault ? 'Restore' : 'Place'}
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] sm:text-xs text-[#4A3C32] leading-relaxed">
                            {item.description}
                          </p>

                          {!unlocked && item.unlock?.hint && (
                            <p className="text-[11px] italic text-umber pt-0.5">
                              Unlock: {item.unlock.hint}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
