import React, { useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CottageIcon, GiftIcon, KeepsakeIcon, PlantIcon, SatchelIcon } from './icons';
import { SubjectCanvas } from './DialogueVisuals';
import { subjectForItem } from '../game/dialogue/assets';
import { useDialogA11y } from './useDialogA11y';
import {
  PERSONAL_ITEMS,
  PERSONAL_ITEM_CATEGORY_LABELS,
  getItemCount,
  getTotalItemCount,
} from '../game/inventory';
import {
  PersonalItemCategory,
  PersonalItemDef,
  PlayerLocation,
  WorldState,
} from '../game/types';

export type CottageStationMode = 'hearth' | 'vase' | 'shelf' | 'decorate';

interface InventoryDrawerProps {
  open: boolean;
  world: WorldState;
  playerLocation: PlayerLocation;
  onClose: () => void;
  onOpenCottageStation?: (mode: CottageStationMode) => void;
}

type CategoryFilter = 'all' | PersonalItemCategory;

const FILTER_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'flora_ingredient', label: 'Flora' },
  { id: 'baked_treat', label: 'Baked' },
  { id: 'field_find', label: 'Finds' },
  { id: 'keepsake', label: 'Keepsakes' },
];

export const InventoryDrawer: React.FC<InventoryDrawerProps> = ({
  open,
  world,
  playerLocation,
  onClose,
  onOpenCottageStation,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const ownedItems = useMemo(() => {
    const rows: Array<{ def: PersonalItemDef; count: number }> = [];
    for (const def of PERSONAL_ITEMS) {
      const count = getItemCount(world.inventory, def.id);
      if (count <= 0) continue;
      if (filter !== 'all' && def.category !== filter) continue;
      rows.push({ def, count });
    }
    return rows;
  }, [world.inventory, filter]);

  // UI/UX program (WP3): shared focus kit for the satchel surface.
  // Declared BEFORE the early return so hook order stays stable across open/close.
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(dialogRef, open);

  if (!open) return null;

  const discoveredCount = world.discoveredItemIds?.length ?? 0;
  const totalCarried = getTotalItemCount(world.inventory);
  const isIndoors = playerLocation === 'cottage_interior';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-6 bg-espresso/45 pointer-events-auto"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Personal Satchel & Keepsakes"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] bg-linen border border-stone-line rounded-2xl shadow-elevation-drawer flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E5D9C7]">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-espresso leading-tight flex items-center gap-2">
              <SatchelIcon className="w-5 h-5 text-sage shrink-0" />
              <span>Satchel &amp; Keepsakes</span>
            </h2>
            <p className="text-xs text-espresso-muted mt-0.5 leading-snug">
              <span className="font-mono-nums">{totalCarried}</span>{' '}
              {totalCarried === 1 ? 'item' : 'items'} carried ·{' '}
              <span className="font-mono-nums">
                {discoveredCount}/{PERSONAL_ITEMS.length}
              </span>{' '}
              discovered
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenCottageStation && (isIndoors || playerLocation === 'exterior') && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCottageStation('decorate');
                }}
                aria-label="Open Willow Step Home Studio"
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-linen-deep hover:bg-[#E7DAC5] border border-stone-line text-xs font-semibold text-espresso flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CottageIcon className="w-4 h-4 text-terracotta shrink-0" />
                <span className="hidden sm:inline">Decorate</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close satchel"
              className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-xl text-espresso-muted hover:bg-[#EFE5D5] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Filters */}
        <div
          role="tablist"
          aria-label="Satchel categories"
          className="px-3 sm:px-5 py-2.5 border-b border-[#EFE5D6] flex items-center gap-1.5 overflow-x-auto"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[44px] min-w-[44px] px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-terracotta-deep text-linen'
                    : 'bg-linen-deep text-[#4E4036] hover:bg-[#E7DAC5]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Item List */}
        <div tabIndex={0} className="flex-1 overflow-y-auto storybook-scroll p-4 sm:p-5 space-y-3">
          {ownedItems.length === 0 ? (
            <div className="p-5 rounded-xl bg-card-warm border border-parchment text-center space-y-2">
              <SatchelIcon className="w-6 h-6 text-[#8C7D6F] mx-auto" />
              <p className="text-sm font-medium text-espresso">
                Nothing tucked under this pocket right now.
              </p>
              <p className="text-xs text-umber max-w-md mx-auto leading-relaxed">
                Gather blossoms from your cottage window box, clip herbs by Sunbeam Greenhouse,
                harvest Fern Hollow Orchard, or walk Mirror Pond’s reed bank.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ownedItems.map(({ def, count }) => {
                const isDisplayedOnShelf =
                  def.homeDisplayable === 'shelf' &&
                  Boolean(world.cottageState?.displayedKeepsakeIds?.includes(def.id));

                let stationAction: { label: string; mode: CottageStationMode } | null = null;
                if (isIndoors && onOpenCottageStation) {
                  if (def.homeDisplayable === 'vase') {
                    stationAction = { label: 'Arrange in Vase', mode: 'vase' };
                  } else if (def.homeDisplayable === 'shelf') {
                    stationAction = { label: 'Shelf Arrangement', mode: 'shelf' };
                  } else if (def.category === 'flora_ingredient') {
                    stationAction = { label: 'Use at Hearth', mode: 'hearth' };
                  }
                }

                return (
                  <article
                    key={def.id}
                    className="p-3.5 rounded-xl bg-card-warm border border-parchment flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        {/* BUILD 04 item thumbnails (Doc 03 §9.3): tinted canvas
                           thumbnails from the SAME SubjectCanvas painter. */}
                        <SubjectCanvas
                          descriptor={subjectForItem(def.id)}
                          size={44}
                          className="shrink-0 rounded-lg border border-parchment"
                        />
                        <div className="min-w-0 flex-1 pl-2">
                          <h3 className="font-display text-base font-semibold text-espresso leading-snug">
                            {def.label}
                          </h3>
                          <p className="text-[11px] font-medium text-espresso-muted">
                            {PERSONAL_ITEM_CATEGORY_LABELS[def.category]}
                          </p>
                        </div>
                        <span className="font-mono-nums text-xs font-bold px-2 py-0.5 rounded-lg bg-linen border border-stone-line text-espresso shrink-0">
                          ×{count}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[#4A3C32] leading-relaxed">
                        {def.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E5D9C7] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-umber flex items-center gap-1">
                        {def.category === 'keepsake' ? (
                          <>
                            {/* BUILD 04 (Doc 03 §9.2): cozy-domain slots use the bespoke
                               storybook icon family; lucide stays for functional glyphs. */}
                            <KeepsakeIcon className="w-3.5 h-3.5 text-sage shrink-0" />
                            <span>
                              {isDisplayedOnShelf ? 'On your cottage shelf' : 'Cottage shelf keepsake'}
                            </span>
                          </>
                        ) : !def.giftable ? (
                          <>
                            <PlantIcon className="w-3.5 h-3.5 text-sage shrink-0" />
                            <span>For sowing at Sunbeam Greenhouse</span>
                          </>
                        ) : (
                          <>
                            <GiftIcon className="w-3.5 h-3.5 text-terracotta shrink-0" />
                            <span>
                              {def.homeDisplayable === 'vase'
                                ? 'Giftable · Fits table vase'
                                : 'Giftable to neighbors'}
                            </span>
                          </>
                        )}
                      </span>

                      {stationAction && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenCottageStation?.(stationAction!.mode);
                          }}
                          className="min-h-[44px] px-3 py-1.5 rounded-xl bg-linen hover:bg-[#EFE5D5] border border-stone-line text-xs font-semibold text-espresso transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {stationAction.label}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
