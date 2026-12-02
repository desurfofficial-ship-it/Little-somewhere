import {
  GiftReactionTier,
  PersonalItemCategory,
  PersonalItemDef,
  PersonalItemId,
  RecipeDef,
  ResidentId,
} from './types';

export const MAX_ITEM_STACK = 20;

export const PERSONAL_ITEM_CATEGORY_LABELS: Record<PersonalItemCategory, string> = {
  flora_ingredient: 'Flora & Harvest',
  baked_treat: 'Baked & Brewed',
  field_find: 'Field Finds',
  keepsake: 'Keepsakes',
};

export const PERSONAL_ITEMS: readonly PersonalItemDef[] = [
  // Flora & Harvest
  {
    id: 'crabapple',
    label: 'Orchard Crabapple',
    category: 'flora_ingredient',
    description: 'Crisp ruby crabapple gathered beneath Fern Hollow’s sunlit boughs.',
    homeDisplayable: 'vase',
    giftable: true,
  },
  {
    id: 'lemon_thyme',
    label: 'Lemon Thyme Sprig',
    category: 'flora_ingredient',
    description: 'Sun-warmed kitchen herb clipped beside Sunbeam Greenhouse.',
    giftable: true,
  },
  {
    id: 'chamomile_blossom',
    label: 'Chamomile Blossoms',
    category: 'flora_ingredient',
    description: 'Honey-scented white petals from your cottage window box.',
    homeDisplayable: 'vase',
    giftable: true,
  },
  {
    id: 'lavender_sprig',
    label: 'Sweet Lavender',
    category: 'flora_ingredient',
    description: 'Fragrant violet stalks tied neatly with linen thread.',
    homeDisplayable: 'vase',
    giftable: true,
  },
  {
    id: 'wild_honey',
    label: 'Orchard Honeycomb',
    category: 'flora_ingredient',
    description: 'Golden raw comb shared from the quiet bee skep at Fern Hollow.',
    giftable: true,
  },

  // Seeds for the Sunbeam Greenhouse shared pots (sown, never gifted)
  {
    id: 'chamomile_seeds',
    label: 'Chamomile Seeds',
    category: 'flora_ingredient',
    description: 'A paper fold of chamomile seeds from Mina’s seed drawers — ready for a sunny pot.',
    giftable: false,
  },
  {
    id: 'lavender_seeds',
    label: 'Lavender Seeds',
    category: 'flora_ingredient',
    description: 'Fine violet-tinged seeds tucked in linen, waiting for a warm glasshouse corner.',
    giftable: false,
  },
  {
    id: 'thyme_seeds',
    label: 'Lemon Thyme Seeds',
    category: 'flora_ingredient',
    description: 'Tiny aromatic seeds for a patient pot of kitchen thyme.',
    giftable: false,
  },
  {
    id: 'foxglove_seeds',
    label: 'Foxglove Seeds',
    category: 'flora_ingredient',
    description: 'A mouse-nibbled seed packet found in the old well’s stonework — foxgloves from a garden remembered by no one.',
    giftable: false,
  },
  {
    id: 'foxglove_bloom',
    label: 'Foxglove Bloom',
    category: 'flora_ingredient',
    description: 'A spire of speckled bells raised from the wild seeds — the hollow’s forgotten garden, growing again.',
    homeDisplayable: 'shelf',
    giftable: true,
  },
  {
    id: 'meadow_posy',
    label: 'Meadow Posy',
    category: 'flora_ingredient',
    description: 'A hand-tied nosegay of marigold, cornflower and sweet alyssum from the wildflower lane.',
    homeDisplayable: 'shelf',
    giftable: true,
  },
  // Gardening Expansion — new crops for outdoor beds.
  {
    id: 'marigold_seeds',
    label: 'Marigold Seeds',
    category: 'flora_ingredient',
    description: 'Slender dark seeds that promise warm golden pom-poms — a border flower that brightens any garden edge.',
    giftable: false,
  },
  {
    id: 'marigold_bloom',
    label: 'Marigold Bloom',
    category: 'flora_ingredient',
    description: 'A dense golden pom-pom raised from outdoor soil — warm, round, and cheerful in a vase or a gift.',
    homeDisplayable: 'vase',
    giftable: true,
  },
  {
    id: 'sage_seeds',
    label: 'Sage Seeds',
    category: 'flora_ingredient',
    description: 'Small grey seeds that become silvery culinary leaves — patient, fragrant, and worth every roast.',
    giftable: false,
  },
  {
    id: 'sage_sprig',
    label: 'Sage Sprig',
    category: 'flora_ingredient',
    description: 'A cutting of silvery sage leaves from an outdoor bed — warm and savoury for kitchen experiments.',
    giftable: true,
  },

  // Baked & Brewed at Cottage Hearth
  {
    id: 'chamomile_pear_tea',
    label: 'Warm Chamomile Tea',
    category: 'baked_treat',
    description: 'Steeped floral chamomile and honey poured warm from your kettle.',
    giftable: true,
    sipable: true,
  },
  {
    id: 'lavender_chamomile_tea',
    label: 'Lavender Chamomile Tea',
    category: 'baked_treat',
    description: 'Chamomile blossoms and a lavender sprig steeped together into a quiet evening cup.',
    giftable: true,
    sipable: true,
  },
  {
    id: 'herb_loaf',
    label: 'Herb & Honey Loaf',
    category: 'baked_treat',
    description: 'Crusty hearth bread folded with lemon thyme and orchard honey.',
    giftable: true,
  },
  {
    id: 'crabapple_tart',
    label: 'Rustic Crabapple Tart',
    category: 'baked_treat',
    description: 'Flaky golden tartlet glazed with spiced Fern Hollow crabapple.',
    giftable: true,
  },
  {
    id: 'lavender_shortbread',
    label: 'Lavender Biscuits',
    category: 'baked_treat',
    description: 'Crisp butter shortbread flecked with fragrant sweet lavender.',
    giftable: true,
  },

  // Field Finds
  {
    id: 'smooth_river_glass',
    label: 'Amber Pond Glass',
    category: 'field_find',
    description: 'Water-tumbled amber and seafoam glass along Mirror Pond’s reed bank.',
    giftable: true,
  },
  {
    id: 'heron_feather',
    label: 'Silver Heron Feather',
    category: 'field_find',
    description: 'Soft slate-cream quill drifted calmly ashore beside the reeds.',
    giftable: true,
  },
  {
    id: 'pressed_fern',
    label: 'Pressed Fern Frond',
    category: 'field_find',
    description: 'Delicate woodland frond pressed flat for bookmarks and frames.',
    giftable: true,
  },
  {
    id: 'cedar_shaving_rose',
    label: 'Curled Cedar Rose',
    category: 'field_find',
    description: 'Fragrant wood-shaving blossom spiraled beneath Barnaby’s outdoor plane.',
    giftable: true,
  },

  // Keepsakes (displayable on Cottage Shelf, non-consumable gifts or earned mementos)
  {
    id: 'willow_zine_copy',
    label: 'Willow Lane Zine #1',
    category: 'keepsake',
    description: 'Hand-stitched neighborhood booklet with chalk drawings and lane stories.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'brass_pocket_bell',
    label: 'Miniature Brass Chime',
    category: 'keepsake',
    description: 'A palm-sized turned brass bell from Arthur’s watchmaker bench.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'pond_watercolor_card',
    label: 'Mirror Pond Watercolor',
    category: 'keepsake',
    description: 'Toby’s small ink-and-wash study of carp beneath the cedar bridge.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'woven_herb_wreath',
    label: 'Woven Herb Wreath',
    category: 'keepsake',
    description: 'Dried chamomile, rosemary, and lavender braided cleanly by Mina & Clara.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'cedar_music_box',
    label: 'Cedar Keepsake Dish',
    category: 'keepsake',
    description: 'Beeswax-rubbed heartwood cedar dish planed and signed by Barnaby.',
    homeDisplayable: 'shelf',
    giftable: false,
  },

  // Keepsake Expansion — 5 new neighbor keepsakes for Sora, Clara, Jun, Rowan,
  // and Nora. Closes the asymmetric reward loop where only 5 of 10 residents
  // produced a permanent memento at high affinity. Each keepsake reflects the
  // resident's craft and personality, following the same pattern as the
  // original 5 (non-giftable, shelf-displayable, granted once when the
  // player's affinity crosses the resident's threshold).
  {
    id: 'chamomile_pear_recipe_card',
    label: 'Chamomile Pear Recipe Card',
    category: 'keepsake',
    description:
      'A carefully lettered recipe card from Sora, inked in her softest hand, for the chamomile pear tea she brews at golden hour.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'sourdough_starter_jar',
    label: 'Sourdough Starter Jar',
    category: 'keepsake',
    description:
      'A corked clay jar holding a bubbling spoonful of Clara’s own sourdough starter, passed warm across the bakery counter.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'brass_mail_clip',
    label: 'Brass Route Clip',
    category: 'keepsake',
    description:
      'A polished brass satchel clip from Jun’s mail route, warm from his pocket, strong enough to hold a season’s worth of letters.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'pressed_blossom_bookmark',
    label: 'Pressed Blossom Bookmark',
    category: 'keepsake',
    description:
      'A waxed paper bookmark holding a single pressed crabapple blossom from Rowan’s orchard journal, slipped between pages of blossom counts.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'linden_leaf_bookmark',
    label: 'Linden Leaf Bookmark',
    category: 'keepsake',
    description:
      'A gently pressed linden leaf on a linen ribbon from Nora’s book nook, slipped from the almanac she reads most every morning.',
    homeDisplayable: 'shelf',
    giftable: false,
  },

  // SC-B — Community Project completion keepsakes. Each is a pressed / miniature
  // memento of the finished town endeavor: non-giftable, displayable on the oak
  // cottage shelf, granted once per project via `contributeToCommunityProject`'s
  // completion burst. The ids are scoped to this module so the wider PersonalItemId
  // union in `types.ts` stays untouched (SC-B constraint); the cast is the same
  // runtime-string→typed-id bridge the save/load path already uses for inventory
  // keys, and `VALID_PERSONAL_ITEM_IDS` (built from this array) is the runtime
  // gatekeeper every grant path already consults.
  {
    id: 'pressed_garland_bloom' as PersonalItemId,
    label: 'Pressed Garland Bloom',
    category: 'keepsake',
    description:
      'A single marigold bloom pressed flat from the plaza garland you helped string — golden petals kept forever in waxed paper.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'orchard_lantern_charm' as PersonalItemId,
    label: 'Orchard Lantern Charm',
    category: 'keepsake',
    description:
      'A miniature brass lantern charm from the orchard tasting table — the same warm glow the crabapple jars cast over Fern Hollow.',
    homeDisplayable: 'shelf',
    giftable: false,
  },
  {
    id: 'pond_mosaic_shard' as PersonalItemId,
    label: 'Pond Mosaic Shard',
    category: 'keepsake',
    description:
      'A polished mosaic tile shard lifted from Mirror Pond’s new steps — river glass and fern pressed into ceramic, still cool from the water.',
    homeDisplayable: 'shelf',
    giftable: false,
  },

  // Stage 3 Continuation — Photography (Workstream B): the framed-photo
  // keepsake granted on the player's first-ever capture. Non-giftable,
  // displayable on the cottage shelf via the existing toggleDisplayedKeepsakeAction.
  // The id is cast as PersonalItemId here (and in PERSONAL_ITEMS) so the wider
  // PersonalItemId union in types.ts stays untouched (SC-B cast idiom — same
  // runtime-string→typed-id bridge the save/load path uses for inventory keys,
  // and VALID_PERSONAL_ITEM_IDS is the runtime gatekeeper every grant path
  // consults). The reducer grants it idempotently (getItemCount === 0 guard)
  // so re-captures never duplicate it.
  {
    id: 'framed_photo_keepsake' as PersonalItemId,
    label: 'Framed First Photograph',
    category: 'keepsake',
    description:
      'A small wooden frame holding your very first photograph of the neighborhood — the view that taught you to keep a camera close.',
    homeDisplayable: 'shelf',
    giftable: false,
  },

  // Mirror Pond catches — Willow Jetty fishing (Stage 3). Giftable field finds;
  // every species is a quiet, seasonal neighbor of the pond, never a quota.
  {
    id: 'silver_dace',
    label: 'Silver Dace',
    category: 'field_find',
    description: 'A palm-sized bright dace that flickered up from the reeds by the willow jetty.',
    giftable: true,
  },
  {
    id: 'sun_perch',
    label: 'Sun Perch',
    category: 'field_find',
    description: 'A round perch caught at lantern-light, scales still holding the last of the gold.',
    giftable: true,
  },
  {
    id: 'rain_trout',
    label: 'Rain Trout',
    category: 'field_find',
    description: 'A speckled trout that rose to the rain-rings while the pond kept quiet company.',
    giftable: true,
  },
  {
    id: 'mirror_carp',
    label: 'Mirror Carp',
    category: 'field_find',
    description: 'The pond’s broad, calm namesake — mirror sides, patient as a held breath.',
    giftable: true,
  },
  {
    id: 'ice_perch',
    label: 'Ice Perch',
    category: 'field_find',
    description: 'A winter-bright perch nosed up through the kept-open gap beside the frozen jetty.',
    giftable: true,
  },
  // Cooking Expansion — fish dishes (connect fishing to hearth cooking).
  {
    id: 'grilled_dace',
    label: 'Grilled Dace',
    category: 'baked_treat',
    description: 'A silver dace grilled over the hearth with a twist of lemon thyme and sea salt butter.',
    giftable: true,
  },
  {
    id: 'herb_crusted_perch',
    label: 'Herb Crusted Perch',
    category: 'baked_treat',
    description: 'Sun perch baked in a sage and breadcrumb crust until the scales crackle.',
    giftable: true,
  },
  {
    id: 'trout_thyme_soup',
    label: 'Trout and Thyme Soup',
    category: 'baked_treat',
    description: 'A slow simmered rain trout soup with lemon thyme, potatoes, and a splash of cream.',
    giftable: true,
  },
  {
    id: 'honey_glazed_carp',
    label: 'Honey Glazed Carp',
    category: 'baked_treat',
    description: 'Mirror carp roasted with a wild honey glaze until the skin turns amber and crisp.',
    giftable: true,
  },
  {
    id: 'sage_grilled_perch',
    label: 'Sage Grilled Perch',
    category: 'baked_treat',
    description: 'Ice perch pan grilled with fresh sage leaves and a knob of hearth butter.',
    giftable: true,
  },
  // Cooking Expansion — garden infusions (connect unused crops to hearth cooking).
  {
    id: 'sage_honey_tea',
    label: 'Sage Honey Tea',
    category: 'baked_treat',
    description: 'A warming infusion of fresh sage sprigs and wild honey, steeped in the copper kettle.',
    giftable: true,
    sipable: true,
  },
  {
    id: 'marigold_infusion',
    label: 'Marigold Infusion',
    category: 'baked_treat',
    description: 'Golden marigold blooms steeped in honey water, a tea that tastes like late summer.',
    giftable: true,
    sipable: true,
  },
  {
    id: 'foxglove_salad',
    label: 'Foxglove Petal Salad',
    category: 'baked_treat',
    description: 'Foxglove blooms and meadow posies tossed with lemon thyme and honey dressing.',
    giftable: true,
  },
];

export const PERSONAL_ITEM_MAP: Record<PersonalItemId, PersonalItemDef> = PERSONAL_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PersonalItemId, PersonalItemDef>,
);

export const VALID_PERSONAL_ITEM_IDS = new Set<PersonalItemId>(
  PERSONAL_ITEMS.map((item) => item.id),
);

/**
 * Brewed drinks that can be enjoyed with the seated tea-table ritual (Pass 5, everyday-life polish).
 * Derived from the item defs so new `sipable` drinks join automatically.
 */
export function getFirstSipableItem(inventory: Record<string, number> | undefined): {
  itemId: PersonalItemId;
  def: PersonalItemDef;
} | null {
  if (!inventory) return null;
  for (const item of PERSONAL_ITEMS) {
    if (item.sipable && (inventory[item.id] ?? 0) > 0) {
      return { itemId: item.id, def: item };
    }
  }
  return null;
}

export const HEARTH_RECIPES: readonly RecipeDef[] = [
  {
    id: 'recipe_chamomile_tea',
    outputItemId: 'chamomile_pear_tea',
    outputCount: 1,
    label: 'Brew Chamomile Honey Tea',
    description: 'Steep fresh chamomile blossoms in your copper kettle (+15m).',
    minutesRequired: 15,
    ingredients: [{ itemId: 'chamomile_blossom', count: 1 }],
    /** Discovery: first time the player tends the cottage window box (gets chamomile_blossom). */
    discoverKey: 'chamomile_blossom',
    discoverHint: 'Tend the porch herb box to discover this recipe.',
    firstCookTitle: 'First Cup of Chamomile',
    firstCookSummary: 'My first pot of chamomile honey tea at the Willow Step hearth — the blossoms from the porch box steeped into a quiet golden cup.',
  },
  {
    id: 'recipe_herb_loaf',
    outputItemId: 'herb_loaf',
    outputCount: 1,
    label: 'Bake Herb & Honey Loaf',
    description: 'Knead lemon thyme and wild honey into a warm hearth boule (+25m).',
    minutesRequired: 25,
    ingredients: [
      { itemId: 'lemon_thyme', count: 1 },
      { itemId: 'wild_honey', count: 1 },
    ],
    /** Discovery: first time the player harvests the orchard (gets wild_honey). */
    discoverKey: 'wild_honey',
    discoverHint: 'Harvest the orchard crates to discover this recipe.',
    firstCookTitle: 'First Herb Loaf',
    firstCookSummary: 'My first herb and honey loaf at the Willow Step hearth — lemon thyme and wild honeycomb folded into a warm boule that filled the cottage with bread smell.',
  },
  {
    id: 'recipe_crabapple_tart',
    outputItemId: 'crabapple_tart',
    outputCount: 1,
    label: 'Bake Rustic Crabapple Tart',
    description: 'Glaze sliced orchard crabapples with honey in crisp pastry (+25m).',
    minutesRequired: 25,
    ingredients: [
      { itemId: 'crabapple', count: 1 },
      { itemId: 'wild_honey', count: 1 },
    ],
    /** Discovery: first time the player harvests the orchard (gets crabapple). */
    discoverKey: 'crabapple',
    discoverHint: 'Harvest the orchard crates to discover this recipe.',
    firstCookTitle: 'First Crabapple Tart',
    firstCookSummary: 'My first rustic crabapple tart at the Willow Step hearth — orchard apples glazed with honey in crisp pastry, the kind of treat that makes the cottage smell like the bakery.',
  },
  {
    id: 'recipe_lavender_tea',
    outputItemId: 'lavender_chamomile_tea',
    outputCount: 1,
    label: 'Steep Lavender Chamomile Tea',
    description: 'Pair dried lavender with chamomile blossoms for a slow evening cup (+15m).',
    minutesRequired: 15,
    ingredients: [
      { itemId: 'lavender_sprig', count: 1 },
      { itemId: 'chamomile_blossom', count: 1 },
    ],
    /** Discovery: first time the player gets lavender_sprig (window box even days). */
    discoverKey: 'lavender_sprig',
    discoverHint: 'Tend the porch herb box on a lavender day to discover this recipe.',
    firstCookTitle: 'First Lavender Chamomile Cup',
    firstCookSummary: 'My first lavender chamomile tea at the Willow Step hearth — sweet lavender and chamomile blossoms steeped together, the kind of cup that makes an evening feel slow and golden.',
  },
  {
    id: 'recipe_lavender_shortbread',
    outputItemId: 'lavender_shortbread',
    outputCount: 1,
    label: 'Bake Lavender Butter Biscuits',
    description: 'Fold dried lavender and crisp orchard apple glaze into biscuit dough (+20m).',
    minutesRequired: 20,
    ingredients: [
      { itemId: 'lavender_sprig', count: 1 },
      { itemId: 'crabapple', count: 1 },
    ],
    /** Discovery: requires BOTH lavender_sprig AND crabapple discovered. */
    discoverKey: 'lavender_sprig',
    discoverKey2: 'crabapple',
    discoverHint: 'Gather both lavender and orchard crabapples to discover this recipe.',
    firstCookTitle: 'First Lavender Biscuits',
    firstCookSummary: 'My first lavender butter biscuits at the Willow Step hearth — dried lavender folded into crisp biscuit dough with orchard apple glaze, a treat that tastes like the whole neighborhood in one bite.',
  },
  // Cooking Expansion — fish recipes (connect fishing to hearth cooking).
  {
    id: 'recipe_grilled_dace',
    outputItemId: 'grilled_dace',
    outputCount: 1,
    label: 'Grill Silver Dace',
    description: 'Sear a silver dace over the hearth with lemon thyme and butter (+20m).',
    minutesRequired: 20,
    ingredients: [
      { itemId: 'silver_dace', count: 1 },
      { itemId: 'lemon_thyme', count: 1 },
    ],
    discoverKey: 'silver_dace',
    discoverHint: 'Catch a silver dace at the willow jetty to discover this recipe.',
    firstCookTitle: 'First Grilled Dace',
    firstCookSummary: 'My first grilled silver dace at the Willow Step hearth — the little fish crackled over the coals, lemon thyme and butter sizzling, tasting like the pond itself came to dinner.',
  },
  {
    id: 'recipe_herb_crusted_perch',
    outputItemId: 'herb_crusted_perch',
    outputCount: 1,
    label: 'Bake Herb Crusted Perch',
    description: 'Crust a sun perch with sage and breadcrumbs, bake until golden (+25m).',
    minutesRequired: 25,
    ingredients: [
      { itemId: 'sun_perch', count: 1 },
      { itemId: 'sage_sprig', count: 1 },
    ],
    discoverKey: 'sun_perch',
    discoverHint: 'Catch a sun perch at the willow jetty to discover this recipe.',
    firstCookTitle: 'First Herb Crusted Perch',
    firstCookSummary: 'My first herb crusted sun perch at the Willow Step hearth — sage and breadcrumb crust crackling over golden fish, the kind of meal that makes the cottage smell like the lakeshore at sundown.',
  },
  {
    id: 'recipe_trout_thyme_soup',
    outputItemId: 'trout_thyme_soup',
    outputCount: 1,
    label: 'Simmer Trout and Thyme Soup',
    description: 'Slow simmer rain trout with lemon thyme into a hearty soup (+30m).',
    minutesRequired: 30,
    ingredients: [
      { itemId: 'rain_trout', count: 1 },
      { itemId: 'lemon_thyme', count: 1 },
    ],
    discoverKey: 'rain_trout',
    discoverHint: 'Catch a rain trout at the willow jetty to discover this recipe.',
    firstCookTitle: 'First Trout Soup',
    firstCookSummary: 'My first rain trout and thyme soup at the Willow Step hearth — the speckled trout broke into soft flakes in the broth, lemon thyme infusing every spoonful with warmth.',
  },
  {
    id: 'recipe_honey_glazed_carp',
    outputItemId: 'honey_glazed_carp',
    outputCount: 1,
    label: 'Roast Honey Glazed Carp',
    description: 'Roast mirror carp with a wild honey glaze until amber and crisp (+30m).',
    minutesRequired: 30,
    ingredients: [
      { itemId: 'mirror_carp', count: 1 },
      { itemId: 'wild_honey', count: 1 },
    ],
    discoverKey: 'mirror_carp',
    discoverHint: 'Catch a mirror carp at the willow jetty to discover this recipe.',
    firstCookTitle: 'First Honey Glazed Carp',
    firstCookSummary: 'My first honey glazed mirror carp at the Willow Step hearth — the wild honey caramelized into an amber crust on the broad fish, the kind of dish that fills the whole cottage with sweetness.',
  },
  {
    id: 'recipe_sage_grilled_perch',
    outputItemId: 'sage_grilled_perch',
    outputCount: 1,
    label: 'Pan Grill Sage Perch',
    description: 'Pan grill an ice perch with fresh sage and hearth butter (+20m).',
    minutesRequired: 20,
    ingredients: [
      { itemId: 'ice_perch', count: 1 },
      { itemId: 'sage_sprig', count: 1 },
    ],
    discoverKey: 'ice_perch',
    discoverHint: 'Catch an ice perch at the winter jetty to discover this recipe.',
    firstCookTitle: 'First Sage Grilled Perch',
    firstCookSummary: 'My first sage grilled ice perch at the Willow Step hearth — the winter bright fish sizzled with sage leaves in hearth butter, a meal that tasted like the first warm day after frost.',
  },
  // Cooking Expansion — garden infusion recipes (connect unused crops to hearth cooking).
  {
    id: 'recipe_sage_honey_tea',
    outputItemId: 'sage_honey_tea',
    outputCount: 1,
    label: 'Brew Sage Honey Tea',
    description: 'Steep fresh sage sprigs with wild honey in the copper kettle (+15m).',
    minutesRequired: 15,
    ingredients: [
      { itemId: 'sage_sprig', count: 1 },
      { itemId: 'wild_honey', count: 1 },
    ],
    discoverKey: 'sage_sprig',
    discoverHint: 'Harvest sage from the greenhouse or garden beds to discover this recipe.',
    firstCookTitle: 'First Sage Honey Tea',
    firstCookSummary: 'My first sage honey tea at the Willow Step hearth — fresh sage and wild honey steeped together, a cup that warms the chest and tastes like the garden in late afternoon.',
  },
  {
    id: 'recipe_marigold_infusion',
    outputItemId: 'marigold_infusion',
    outputCount: 1,
    label: 'Steep Marigold Infusion',
    description: 'Steep golden marigold blooms in honey water for a summer tea (+15m).',
    minutesRequired: 15,
    ingredients: [
      { itemId: 'marigold_bloom', count: 1 },
      { itemId: 'wild_honey', count: 1 },
    ],
    discoverKey: 'marigold_bloom',
    discoverHint: 'Harvest marigolds from the greenhouse or garden beds to discover this recipe.',
    firstCookTitle: 'First Marigold Infusion',
    firstCookSummary: 'My first marigold infusion at the Willow Step hearth — golden blooms steeped in honey water, a tea that tasted like late summer bottled into a single warm cup.',
  },
  {
    id: 'recipe_foxglove_salad',
    outputItemId: 'foxglove_salad',
    outputCount: 1,
    label: 'Toss Foxglove Petal Salad',
    description: 'Toss foxglove blooms and meadow posies with thyme and honey dressing (+10m).',
    minutesRequired: 10,
    ingredients: [
      { itemId: 'foxglove_bloom', count: 1 },
      { itemId: 'meadow_posy', count: 1 },
    ],
    discoverKey: 'foxglove_bloom',
    discoverHint: 'Harvest foxglove from the greenhouse or garden beds to discover this recipe.',
    firstCookTitle: 'First Foxglove Salad',
    firstCookSummary: 'My first foxglove petal salad at the Willow Step hearth — delicate blooms and meadow posies with a lemon thyme and honey dressing, a plate that looked like a painting of the lane.',
  },
];

/**
 * Sensory staged labels for the hearth preparation moment (everyday-life polish).
 * Each recipe plays three short steps in the station modal before the reducer commits,
 * so brewing reads as an activity rather than a button. Pure data — unit-testable.
 */
export const RECIPE_ACTIVITY_STEPS: Record<string, readonly [string, string, string]> = {
  recipe_chamomile_tea: [
    'Filling the copper kettle from the rain barrel…',
    'Steeping chamomile blossoms in honeyed water…',
    'Warming the stoneware cup…',
  ],
  recipe_herb_loaf: [
    'Kneading lemon thyme into soft dough…',
    'Folding ribbons of orchard honey…',
    'Tucking the boule beside warm embers…',
  ],
  recipe_crabapple_tart: [
    'Slicing crisp orchard crabapples…',
    'Glazing the pastry with spiced honey…',
    'Setting the tart by the hearthstone…',
  ],
  recipe_lavender_shortbread: [
    'Creaming butter with sweet lavender…',
    'Folding in crisp orchard apple glaze…',
    'Laying biscuits on the baking stone…',
  ],
  recipe_lavender_tea: [
    'Filling the copper kettle from the rain barrel…',
    'Tucking dried lavender beside the chamomile blossoms…',
    'Covering the cup to let the steam steep…',
  ],
  // Cooking Expansion — fish recipe activity steps.
  recipe_grilled_dace: [
    'Gutting and rinsing the silver dace…',
    'Seasoning with crushed lemon thyme and sea salt…',
    'Searing over the hearth coals until the skin blisters…',
  ],
  recipe_herb_crusted_perch: [
    'Crushing sage leaves into rough breadcrumbs…',
    'Pressing the crust onto the sun perch fillet…',
    'Baking beside the hearthstone until golden…',
  ],
  recipe_trout_thyme_soup: [
    'Softening onion in the bottom of the kettle…',
    'Adding trout pieces and lemon thyme sprigs…',
    'Simmering until the broth turns silky…',
  ],
  recipe_honey_glazed_carp: [
    'Scoring the mirror carp skin in diagonal lines…',
    'Brushing wild honey into every cut…',
    'Roasting until the glaze turns amber…',
  ],
  recipe_sage_grilled_perch: [
    'Heating the cast iron pan over the hearth…',
    'Laying sage leaves in the sizzling butter…',
    'Grilling the ice perch until the edges curl…',
  ],
  // Cooking Expansion — garden infusion recipe activity steps.
  recipe_sage_honey_tea: [
    'Filling the copper kettle from the rain barrel…',
    'Bruising fresh sage sprigs to release the oils…',
    'Stirring wild honey into the steaming infusion…',
  ],
  recipe_marigold_infusion: [
    'Filling the copper kettle from the rain barrel…',
    'Plucking marigold petals into the warm water…',
    'Sweetening with wild honey until golden…',
  ],
  recipe_foxglove_salad: [
    'Plucking foxglove petals into the wooden bowl…',
    'Tossing with meadow posies and lemon thyme…',
    'Whisking honey into a light dressing…',
  ],
};

export function getRecipeActivitySteps(recipeId: string): readonly string[] {
  return RECIPE_ACTIVITY_STEPS[recipeId] ?? ['Preparing at the hearth…', 'Working with warm hands…', 'Finishing with care…'];
}

// --- Recipe Discovery System (zero-schema-bump, sideFlags-borne) ------------------

/**
 * The sideFlags key for tracking which ingredients the player has discovered.
 * When the player first acquires an ingredient (via foraging, harvesting, etc.),
 * a sideFlags key `ingredientDiscovered_<itemId>` is set to true.
 * Recipes whose `discoverKey` (and optionally `discoverKey2`) match discovered
 * ingredients become available in the hearth UI.
 */
export function ingredientDiscoveredKey(itemId: PersonalItemId): string {
  return `ingredientDiscovered_${itemId}`;
}

/**
 * The sideFlags key for tracking which recipes have been first-cooked.
 * `recipeFirstCooked_<recipeId>` is set to true on the first successful cook.
 */
export function recipeFirstCookedKey(recipeId: string): string {
  return `recipeFirstCooked_${recipeId}`;
}

/**
 * Returns true if the player has discovered the given ingredient (has the
 * sideFlags key set). Pure read — no mutation.
 */
export function isIngredientDiscovered(
  sideFlags: Record<string, boolean | number | string> | undefined,
  itemId: PersonalItemId,
): boolean {
  return Boolean(sideFlags?.[ingredientDiscoveredKey(itemId)]);
}

/**
 * Returns true if the recipe is discovered (all its discoverKey ingredients
 * have been found). Recipes without a discoverKey are always discovered.
 */
export function isRecipeDiscovered(
  sideFlags: Record<string, boolean | number | string> | undefined,
  recipe: RecipeDef,
): boolean {
  if (!recipe.discoverKey) return true;
  if (!isIngredientDiscovered(sideFlags, recipe.discoverKey)) return false;
  if (recipe.discoverKey2 && !isIngredientDiscovered(sideFlags, recipe.discoverKey2)) return false;
  return true;
}

/**
 * Returns true if the recipe has been first-cooked (has the sideFlags key).
 */
export function isRecipeFirstCooked(
  sideFlags: Record<string, boolean | number | string> | undefined,
  recipeId: string,
): boolean {
  return Boolean(sideFlags?.[recipeFirstCookedKey(recipeId)]);
}

/**
 * Marks an ingredient as discovered in the sideFlags. Pure — returns a new
 * sideFlags object. Called by actions that grant ingredients (window box,
 * orchard harvest, etc.).
 */
export function markIngredientDiscovered(
  sideFlags: Record<string, boolean | number | string>,
  itemId: PersonalItemId,
): Record<string, boolean | number | string> {
  const key = ingredientDiscoveredKey(itemId);
  if (sideFlags[key] === true) return sideFlags;
  return { ...sideFlags, [key]: true };
}

export const RESIDENT_GIFT_PREFS: Record<
  ResidentId,
  { loved: readonly PersonalItemId[]; liked: readonly PersonalItemId[] }
> = {
  clara: {
    loved: ['crabapple', 'wild_honey', 'chamomile_pear_tea'],
    liked: ['lemon_thyme', 'lavender_sprig', 'herb_loaf', 'crabapple_tart', 'silver_dace', 'grilled_dace'],
  },
  arthur: {
    loved: ['chamomile_pear_tea', 'herb_loaf', 'pressed_fern'],
    // ice_perch: the winter-keeper's quiet fish — Close-the-loop wiring gives
    // every species at least one social home (it previously gifted neutral
    // to all ten residents and only closed its loop through cooking).
    liked: ['crabapple_tart', 'cedar_shaving_rose', 'chamomile_blossom', 'trout_thyme_soup', 'sage_grilled_perch', 'ice_perch'],
  },
  mina: {
    loved: ['chamomile_blossom', 'lavender_sprig', 'pressed_fern', 'foxglove_bloom'],
    liked: ['lemon_thyme', 'wild_honey', 'chamomile_pear_tea', 'crabapple', 'meadow_posy', 'foxglove_salad', 'sage_honey_tea'],
  },
  jun: {
    loved: ['lavender_shortbread', 'crabapple_tart', 'smooth_river_glass', 'mirror_carp'],
    liked: ['chamomile_pear_tea', 'herb_loaf', 'crabapple', 'honey_glazed_carp', 'grilled_dace'],
  },
  barnaby: {
    loved: ['herb_loaf', 'cedar_shaving_rose', 'crabapple_tart'],
    liked: ['wild_honey', 'crabapple', 'chamomile_pear_tea', 'sun_perch', 'herb_crusted_perch', 'honey_glazed_carp'],
  },
  sora: {
    loved: ['chamomile_pear_tea', 'heron_feather', 'lavender_shortbread', 'meadow_posy'],
    liked: ['lavender_sprig', 'pressed_fern', 'chamomile_blossom', 'rain_trout', 'trout_thyme_soup', 'marigold_infusion'],
  },
  toby: {
    loved: ['smooth_river_glass', 'heron_feather', 'pressed_fern'],
    liked: ['lavender_shortbread', 'crabapple', 'cedar_shaving_rose', 'grilled_dace', 'foxglove_salad'],
  },
  nora: {
    loved: ['pressed_fern', 'chamomile_pear_tea', 'lavender_shortbread'],
    liked: ['lavender_sprig', 'smooth_river_glass', 'crabapple_tart', 'lavender_chamomile_tea', 'sage_honey_tea', 'marigold_infusion'],
  },
  pip: {
    loved: ['crabapple_tart', 'wild_honey', 'smooth_river_glass'],
    liked: ['lavender_shortbread', 'crabapple', 'heron_feather', 'grilled_dace', 'honey_glazed_carp'],
  },
  rowan: {
    loved: ['wild_honey', 'herb_loaf', 'chamomile_pear_tea'],
    liked: ['crabapple', 'crabapple_tart', 'lemon_thyme', 'lavender_shortbread', 'herb_crusted_perch', 'sage_grilled_perch'],
  },
};

export interface NeighborKeepsakeReward {
  residentId: ResidentId;
  itemId: PersonalItemId;
  minAffinity: number;
  note: string;
}

export const NEIGHBOR_KEEPSAKE_REWARDS: readonly NeighborKeepsakeReward[] = [
  {
    residentId: 'pip',
    itemId: 'willow_zine_copy',
    minAffinity: 35,
    note: 'Pip tucked an extra hand-stitched Willow Lane Zine into your satchel to keep on your shelf.',
  },
  {
    residentId: 'toby',
    itemId: 'pond_watercolor_card',
    minAffinity: 40,
    note: 'Toby painted a pocket-sized carp watercolor from Mirror Pond especially for your cottage wall.',
  },
  {
    residentId: 'arthur',
    itemId: 'brass_pocket_bell',
    minAffinity: 45,
    note: 'Arthur turned a tiny brass chime at his lathe so your cottage shelf catches a warm ring.',
  },
  {
    residentId: 'mina',
    itemId: 'woven_herb_wreath',
    minAffinity: 40,
    note: 'Mina braided dried chamomile and rosemary into a small fragrant wreath for Willow Step Cottage.',
  },
  {
    residentId: 'barnaby',
    itemId: 'cedar_music_box',
    minAffinity: 45,
    note: 'Barnaby planed a beeswax-rubbed cedar keepsake dish for your cottage shelf.',
  },
  // Keepsake Expansion — 5 new keepsakes for Sora, Clara, Jun, Rowan, Nora.
  // Closes the asymmetric reward loop: previously only 5 of 10 residents
  // produced a permanent memento at high affinity. Now all 10 do.
  {
    residentId: 'sora',
    itemId: 'chamomile_pear_recipe_card',
    minAffinity: 40,
    note: 'Sora inked you a carefully lettered recipe card for her golden hour chamomile pear tea.',
  },
  {
    residentId: 'clara',
    itemId: 'sourdough_starter_jar',
    minAffinity: 45,
    note: 'Clara passed a corked jar of her own sourdough starter across the bakery counter, warm and bubbling.',
  },
  {
    residentId: 'jun',
    itemId: 'brass_mail_clip',
    minAffinity: 40,
    note: 'Jun unclipped the polished brass satchel clip from his route and pressed it into your hand.',
  },
  {
    residentId: 'rowan',
    itemId: 'pressed_blossom_bookmark',
    minAffinity: 40,
    note: 'Rowan slipped a pressed crabapple blossom bookmark from his orchard journal into your satchel.',
  },
  {
    residentId: 'nora',
    itemId: 'linden_leaf_bookmark',
    minAffinity: 45,
    note: 'Nora tucked a gently pressed linden leaf bookmark from her almanac into your keeping.',
  },
];

export function createStarterInventory(): Partial<Record<PersonalItemId, number>> {
  return {
    chamomile_blossom: 1,
    lemon_thyme: 1,
  };
}

export function getItemCount(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
  itemId: PersonalItemId,
): number {
  const val = inventory?.[itemId];
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
}

export function getTotalItemCount(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
): number {
  if (!inventory) return 0;
  let total = 0;
  for (const key of Object.keys(inventory) as PersonalItemId[]) {
    total += getItemCount(inventory, key);
  }
  return total;
}

export function addItemToInventory(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
  discoveredItemIds: readonly PersonalItemId[] | undefined,
  itemId: PersonalItemId,
  amount = 1,
): {
  inventory: Partial<Record<PersonalItemId, number>>;
  discoveredItemIds: PersonalItemId[];
  added: number;
} {
  const safeInv: Partial<Record<PersonalItemId, number>> = { ...(inventory ?? {}) };
  const safeDiscovered: PersonalItemId[] = [...(discoveredItemIds ?? [])];
  if (!VALID_PERSONAL_ITEM_IDS.has(itemId) || amount <= 0) {
    return { inventory: safeInv, discoveredItemIds: safeDiscovered, added: 0 };
  }
  const prev = getItemCount(safeInv, itemId);
  const clamped = Math.min(MAX_ITEM_STACK, prev + Math.floor(amount));
  const added = clamped - prev;
  if (clamped > 0) {
    safeInv[itemId] = clamped;
  }
  if (!safeDiscovered.includes(itemId)) {
    safeDiscovered.push(itemId);
  }
  return { inventory: safeInv, discoveredItemIds: safeDiscovered, added };
}

export function consumeItemFromInventory(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
  itemId: PersonalItemId,
  amount = 1,
): {
  ok: boolean;
  inventory: Partial<Record<PersonalItemId, number>>;
} {
  const safeInv: Partial<Record<PersonalItemId, number>> = { ...(inventory ?? {}) };
  const need = Math.max(1, Math.floor(amount));
  const have = getItemCount(safeInv, itemId);
  if (have < need) {
    return { ok: false, inventory: safeInv };
  }
  const rem = have - need;
  if (rem <= 0) {
    delete safeInv[itemId];
  } else {
    safeInv[itemId] = rem;
  }
  return { ok: true, inventory: safeInv };
}

export function canCraftRecipe(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
  recipe: RecipeDef,
): boolean {
  return recipe.ingredients.every(
    (ing) => getItemCount(inventory, ing.itemId) >= ing.count,
  );
}

export function getGiftReactionTier(
  residentId: ResidentId,
  itemId: PersonalItemId,
): GiftReactionTier {
  const def = PERSONAL_ITEM_MAP[itemId];
  const prefs = RESIDENT_GIFT_PREFS[residentId];
  if (prefs) {
    if (prefs.loved.includes(itemId)) return 'loved';
    if (prefs.liked.includes(itemId)) return 'liked';
  }
  if (def?.category === 'baked_treat') return 'liked';
  return 'neutral';
}

/**
 * UI/UX program (WP2): player-facing gift hint for the dialogue picker.
 * Reveals only the resident's reaction tier for an item the player actually
 * holds — never the full preference table — so gifting becomes knowledge-driven
 * discovery instead of trial-and-error while preserving the post-gift reveal.
 */
export function getGiftTierHint(
  residentId: ResidentId,
  itemId: PersonalItemId,
): 'loves' | 'likes' | null {
  const tier = getGiftReactionTier(residentId, itemId);
  if (tier === 'loved') return 'loves';
  if (tier === 'liked') return 'likes';
  return null;
}

export function getOwnedGiftableItems(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
): Array<{ def: PersonalItemDef; count: number }> {
  const out: Array<{ def: PersonalItemDef; count: number }> = [];
  for (const def of PERSONAL_ITEMS) {
    if (!def.giftable) continue;
    const count = getItemCount(inventory, def.id);
    if (count > 0) {
      out.push({ def, count });
    }
  }
  return out;
}

export function getOwnedVaseFlowerItems(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
): Array<{ def: PersonalItemDef; count: number }> {
  const out: Array<{ def: PersonalItemDef; count: number }> = [];
  for (const def of PERSONAL_ITEMS) {
    if (def.homeDisplayable !== 'vase') continue;
    const count = getItemCount(inventory, def.id);
    if (count > 0) {
      out.push({ def, count });
    }
  }
  return out;
}

export function getOwnedKeepsakeItems(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
): PersonalItemDef[] {
  const out: PersonalItemDef[] = [];
  for (const def of PERSONAL_ITEMS) {
    if (def.homeDisplayable !== 'shelf') continue;
    if (getItemCount(inventory, def.id) > 0) {
      out.push(def);
    }
  }
  return out;
}

// Everyday Gameplay GA-0 — the single honest grant path.
// `addItemToInventory` silently clamps at MAX_ITEM_STACK; every historical call site
// ignored the returned `added`, so toasts and chips could promise items the satchel
// never received. `applyItemGrants` composes multi-item grants, reports the TRUE
// gained counts, and lists the ids that did not fit.

export interface ItemGrant {
  itemId: PersonalItemId;
  amount: number;
}

export interface AppliedItemGrants {
  inventory: Partial<Record<PersonalItemId, number>>;
  discoveredItemIds: PersonalItemId[];
  /** Chips that may be shown to the player — only items that actually entered the satchel. */
  gainedItems: Array<{ itemId: PersonalItemId; count: number }>;
  /** Item ids requested but (partly) refused because the stack was already at cap. */
  overflowIds: PersonalItemId[];
}

export function applyItemGrants(
  inventory: Partial<Record<PersonalItemId, number>> | undefined,
  discoveredItemIds: readonly PersonalItemId[] | undefined,
  grants: readonly ItemGrant[],
): AppliedItemGrants {
  let nextInv: Partial<Record<PersonalItemId, number>> = { ...(inventory ?? {}) };
  let nextDiscovered: PersonalItemId[] = [...(discoveredItemIds ?? [])];
  const gainedItems: Array<{ itemId: PersonalItemId; count: number }> = [];
  const overflowIds: PersonalItemId[] = [];

  // Merge duplicate item ids first so a multi-source grant reports one honest total.
  const totals = new Map<PersonalItemId, number>();
  for (const grant of grants ?? []) {
    if (!VALID_PERSONAL_ITEM_IDS.has(grant.itemId)) continue;
    const amount = Number.isFinite(grant.amount) && grant.amount > 0 ? Math.floor(grant.amount) : 0;
    if (amount <= 0) continue;
    totals.set(grant.itemId, (totals.get(grant.itemId) ?? 0) + amount);
  }

  for (const [itemId, amount] of totals) {
    const res = addItemToInventory(nextInv, nextDiscovered, itemId, amount);
    nextInv = res.inventory;
    nextDiscovered = res.discoveredItemIds;
    if (res.added > 0) {
      gainedItems.push({ itemId, count: res.added });
    }
    if (res.added < amount) {
      overflowIds.push(itemId);
    }
  }

  return { inventory: nextInv, discoveredItemIds: nextDiscovered, gainedItems, overflowIds };
}
