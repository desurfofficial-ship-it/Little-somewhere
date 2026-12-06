/**
 * BUILD 04 bespoke icon family (Doc 03 §9.2 / Doc 08 §7.2): a small, consistent
 * SVG set in the storybook voice — 24-viewBox, 1.8 stroke, round caps and
 * joins, gently asymmetric details so nothing reads as stock clip-art. These
 * replace stock lucide glyphs in COZY-CONTEXT slots only (weather, seasons,
 * cozy domains); functional glyphs (close, chevrons, zoom, audio) stay lucide.
 *
 * Semantic inventory (every icon has a documented purpose — no speculative
 * glyphs for nonexistent mechanics):
 *   Weather  · SunIcon (sunlit) · BreezeIcon (breezy) · MistIcon (misty_morning)
 *            · RainIcon (light_rain) — HUD weather label
 *   Seasons  · SpringBlossomIcon · SummerLeafIcon · AutumnLeafIcon
 *            · WinterFlakeIcon — HUD season label
 *   Cozy     · SatchelIcon (gathered goods) · SproutIcon (sowing & growing)
 *            · KeepsakeIcon (gifts & shelf keepsakes) · HeartstringIcon (trust)
 *
 * Interaction (4-Knives atlas, 2026-12-05):
 *   TalkIcon · GiftIcon · InspectIcon · SitIcon · PlantIcon · JournalIcon
 *
 * Village Buildings (4-Knives 3×2 atlas, 2026-12-05):
 *   CottageIcon · BakeryIcon · GreenhouseIcon · BookNookIcon · WorkshopIcon · GazeboIcon
 *
 * Cozy Activity & Tool icons — 4-Knives 3×2 atlas (2026-12-05):
 *   HearthIcon · CameraIcon · PostIcon · WateringIcon · FishingIcon · VaseIcon
 *
 * Storybook Keepsake & Utility icons — 4-Knives 3×2 atlas (2026-12-05):
 *   WatchIcon · StampIcon · NeighborsIcon · ShelfIcon · ShearsIcon · BookmarkIcon
 */

interface StorybookIconProps {
  className?: string;
}

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

/** Sunlit — a slightly tilted sun with uneven hand-drawn rays. */
export function SunIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="12.2" cy="12" r="4.1" />
      <path d="M12.2 3.4v2.1" />
      <path d="M12.2 18.5v2.1" />
      <path d="M3.6 12h2.1" />
      <path d="M18.7 12h2.1" />
      <path d="M6.1 5.9l1.5 1.5" />
      <path d="M17.2 17l1.5 1.5" />
      <path d="M18.4 6.2l-1.5 1.4" />
      <path d="M6.4 17.2l-1.4 1.4" />
    </svg>
  );
}

/** Breezy — three wind lines, the middle one curling. */
export function BreezeIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M3.5 8.6h10.2a2.3 2.3 0 1 0-2.2-3" />
      <path d="M3.5 12.6h13.6" />
      <path d="M5.8 16.6h7.4a2.2 2.2 0 1 1-2.1 2.9" />
    </svg>
  );
}

/** Misty morning — a soft cloud above drifting fog lines. */
export function MistIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M6.8 10.4a4 4 0 0 1 7.2-2.3 3.1 3.1 0 0 1 3.9 3c0 .3 0 .5-.1.8" />
      <path d="M4.8 14.4h12.6" />
      <path d="M7.4 17.6h9.4" />
      <path d="M6.2 20.4h6.8" />
    </svg>
  );
}

/** Light rain — a low cloud with three falling drops. */
export function RainIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M6.6 12.4a3.9 3.9 0 0 1 7-2.2 3 3 0 0 1 3.7 2.9c0 .5-.1.9-.3 1.3" />
      <path d="M7.8 15.9l-.9 2.3" />
      <path d="M12.1 15.9l-.9 2.3" />
      <path d="M16.4 15.9l-.9 2.3" />
    </svg>
  );
}

/** Spring — a five-petal blossom with a dotted center. */
export function SpringBlossomIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="12" cy="11.4" r="1.5" />
      <path d="M12 9.9c-.9-1.6-.6-3.6.9-4.7 1.4 1.4 1.3 3.4 0 4.7" />
      <path d="M13.4 11.6c1.8-.5 3.6.4 4.3 2.1-1.8.8-3.7.2-4.7-1.3" />
      <path d="M12.9 13.9c.9 1.6.5 3.7-1 4.8-1.4-1.5-1.3-3.5.1-4.8" />
      <path d="M10.6 13.5c-1.8.5-3.7-.4-4.4-2.2 1.8-.7 3.7 0 4.7 1.5" />
      <path d="M10.9 11c-1.5-1-2-2.9-1.2-4.6" />
      <path d="M12 18.7v2.3" />
    </svg>
  );
}

/** Summer — a leaf riding a small sun disc. */
export function SummerLeafIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="9.6" cy="9.2" r="3.4" />
      <path d="M8.4 8.1c.8.2 1.4.9 1.5 1.7" />
      <path d="M14.2 12.6c2.6.5 4.4 2.1 4.9 4.8-2.7.5-5.2-.6-6.3-2.9" />
      <path d="M13.6 16.1c-2.7.5-5.3-.7-6.4-3.2" />
    </svg>
  );
}

/** Autumn — a falling oak-ish leaf with its vein. */
export function AutumnLeafIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12.4 4.6c3.4.7 5.6 3 6 6.5.2 2.4-.7 4.4-2.5 5.8-2.5-1.3-4.2-3.5-4.6-6.5" />
      <path d="M12.4 4.6c-2.3 1.9-3.4 4.4-3.2 7.4.1 2.2 1 4 2.6 5.4" />
      <path d="M12.6 17.8l-1 2.6" />
      <path d="M9.6 10.8l2.6.5" />
    </svg>
  );
}

/** Winter — a six-arm flake with short spurs. */
export function WinterFlakeIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12 3.6v16.8" />
      <path d="M4.8 7.8l14.4 8.4" />
      <path d="M19.2 7.8L4.8 16.2" />
      <path d="M12 6.4l-1.6-1.2" />
      <path d="M12 6.4l1.6-1.2" />
      <path d="M9.3 12l-1.9-.4" />
      <path d="M14.7 12l1.9-.4" />
    </svg>
  );
}

/** Cozy domain: gathered goods — the wanderer's satchel. */
export function SatchelIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M6.8 9.4c.5-2.4 2.1-3.8 4.6-3.8h1.2c2.5 0 4.1 1.4 4.6 3.8" />
      <path d="M5.6 9.6h12.8c.9 0 1.5.7 1.4 1.6l-.6 6.2c-.1 1.4-1.2 2.4-2.6 2.4H7.4c-1.4 0-2.5-1-2.6-2.4l-.6-6.2c-.1-.9.5-1.6 1.4-1.6Z" />
      <path d="M9.8 13.4h4.4" />
    </svg>
  );
}

/** Cozy domain: sowing & growing — a two-leaf sprout in a soil mound. */
export function SproutIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12 19.4v-6.8" />
      <path d="M12 12.6C12 9.8 10.2 8 7.4 7.6 7 10.4 8.8 12.3 12 12.6Z" />
      <path d="M12 11.8c.2-2.4 1.8-4 4.2-4.4.3 2.5-1.4 4.2-4.2 4.4Z" />
      <path d="M7.4 19.4c1.3-1 2.9-1.5 4.6-1.5s3.3.5 4.6 1.5" />
    </svg>
  );
}

/** Cozy domain: gifts & keepsakes — a ribbon-tied parcel. */
export function KeepsakeIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M5.4 11.2h13.2v8.2c0 .7-.6 1.2-1.3 1.2H6.7c-.7 0-1.3-.5-1.3-1.2v-8.2Z" />
      <path d="M4.4 8.4h15.2v2.8H4.4z" />
      <path d="M12 8.4v12.2" />
      <path d="M12 8.2C10.4 8.2 9.2 7.1 9.2 5.7c0-1 .8-1.7 1.8-1.5.7.1 1 .7 1 1.4" />
      <path d="M12 8.2c1.6 0 2.8-1.1 2.8-2.5 0-1-.8-1.7-1.8-1.5-.7.1-1 .7-1 1.4" />
    </svg>
  );
}

/** Cozy domain: trust & warmth — a small stitched heart. */
export function HeartstringIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12 19.6C7.6 16.4 4.8 13.6 4.8 10.4c0-2.2 1.6-3.8 3.7-3.8 1.4 0 2.7.7 3.5 2 .8-1.3 2.1-2 3.5-2 2.1 0 3.7 1.6 3.7 3.8 0 3.2-2.8 6-7.2 9.2Z" />
      <path d="M8.2 9.8c.5-.8 1.3-1.2 2.2-1.2" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Interaction icons — 4-Knives atlas (2026-12-05)                     */
/* Generated under locked palette + 3×2 grid rules, then translated   */
/* into the project SVG style for consistency and performance.        */
/* ------------------------------------------------------------------ */

/** Talk / Conversation — two soft overlapping speech bubbles. */
export function TalkIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M5.5 8.8c0-2.2 1.9-4 4.3-4h1.4c2.4 0 4.3 1.8 4.3 4v1.6c0 1.5-1 2.8-2.5 3.4l-1.6.7 1.1 2.4-3.4-1.9c-2.1-.4-3.6-2.2-3.6-4.2V8.8Z" />
      <path d="M11.8 12.6c0-1.9 1.6-3.4 3.7-3.4h1.1c2.1 0 3.7 1.5 3.7 3.4v1.2c0 1.3-.8 2.4-2.1 2.9l-1.3.5.9 1.9-2.8-1.5c-1.8-.3-3.2-1.9-3.2-3.6v-1.4Z" />
    </svg>
  );
}

/** Gift / Give — ribbon-tied parcel. */
export function GiftIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M6.2 10.4h11.6v8.2c0 .7-.6 1.3-1.3 1.3H7.5c-.7 0-1.3-.6-1.3-1.3v-8.2Z" />
      <path d="M5.2 8.2h13.6v2.2H5.2z" />
      <path d="M12 8.2v11.7" />
      <path d="M12 8.2c-1.5 0-2.6-1-2.6-2.3 0-.9.7-1.5 1.6-1.3.6.1.9.6.9 1.2" />
      <path d="M12 8.2c1.5 0 2.6-1 2.6-2.3 0-.9-.7-1.5-1.6-1.3-.6.1-.9.6-.9 1.2" />
    </svg>
  );
}

/** Inspect / Look closer — eye with magnifying glass. */
export function InspectIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="11.2" cy="11.2" r="5.4" />
      <circle cx="11.2" cy="11.2" r="2.1" />
      <path d="M15.4 15.4l4.2 4.2" />
      <path d="M7.6 9.8c.6-.9 1.6-1.5 2.8-1.5" />
    </svg>
  );
}

/** Sit / Rest — simple wooden stool with soft cushion. */
export function SitIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M6.8 11.6h10.4c.6 0 1.1.5 1.1 1.1v1.2H5.7v-1.2c0-.6.5-1.1 1.1-1.1Z" />
      <path d="M7.4 13.9v5.1" />
      <path d="M16.6 13.9v5.1" />
      <path d="M9.2 19h5.6" />
      <path d="M8.2 10.2c0-1.4 1.6-2.4 3.8-2.4s3.8 1 3.8 2.4" />
    </svg>
  );
}

/** Plant / Tend — sprout in a terracotta pot. */
export function PlantIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M8.4 14.8h7.2l-.7 5.4c-.1.7-.7 1.2-1.4 1.2H10.5c-.7 0-1.3-.5-1.4-1.2l-.7-5.4Z" />
      <path d="M12 14.8V9.6" />
      <path d="M12 11.2c-1.6-.3-2.8-1.5-3.1-3.1 1.8.1 3.1 1.4 3.1 3.1Z" />
      <path d="M12 10.6c1.5-.2 2.7-1.3 3-2.8-1.7.1-2.9 1.2-3 2.8Z" />
    </svg>
  );
}

/** Journal / Write — open notebook with quill. */
export function JournalIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M5.6 6.4h5.2c.5 0 .9.4.9.9v11.4c0 .5-.4.9-.9.9H5.6c-.5 0-.9-.4-.9-.9V7.3c0-.5.4-.9.9-.9Z" />
      <path d="M13.2 6.4h5.2c.5 0 .9.4.9.9v11.4c0 .5-.4.9-.9.9h-5.2c-.5 0-.9-.4-.9-.9V7.3c0-.5.4-.9.9-.9Z" />
      <path d="M12 6.4v13.2" />
      <path d="M15.8 9.2c1.2 1.4 1.8 3.1 1.4 4.6-.3.9-1.1 1.2-1.8.7l-1.6-1.2" />
      <path d="M14.2 12.4l1.1-2.6" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Village building icons — 4-Knives 3×2 atlas (2026-12-05)            */
/* Generated in building_icons_atlas under locked palette + 3×2 rules, */
/* then translated into the project SVG style for crisp UI rendering.  */
/* ------------------------------------------------------------------ */

/** Willow Step Cottage — gable roof, stone chimney, timber porch & door. */
export function CottageIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M3.8 11.2L12 4.8l8.2 6.4" />
      <path d="M16 7.8V5.2h2.2v4.1" />
      <path d="M5.6 10.6v8.8h12.8v-8.8" />
      <path d="M10.2 19.4v-5.1h3.6v5.1" />
      <path d="M7.6 12.6h2.2v2.2H7.6z" />
    </svg>
  );
}

/** Hearth & Crumb Bakery — stone bakehouse with arched hearth oven opening. */
export function BakeryIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4 11.2L12 5l8 6.2" />
      <path d="M16.2 7.6V5.2h2v3.8" />
      <path d="M5.8 10.8v8.6h12.4v-8.6" />
      <path d="M8.8 19.4v-3.5a3.2 3.2 0 0 1 6.4 0v3.5" />
      <path d="M7.8 19.4h8.4" />
    </svg>
  );
}

/** Sunbeam Greenhouse — pitched glass conservatory with timber mullions. */
export function GreenhouseIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4 11L12 5.2 20 11" />
      <path d="M5.6 10.6v8.8h12.8v-8.8" />
      <path d="M5.6 11h12.8" />
      <path d="M12 5.2v14.2" />
      <path d="M8.6 11v8.4" />
      <path d="M15.4 11v8.4" />
    </svg>
  );
}

/** Linden Book Nook — wooden bookshop with scalloped awning & bay window. */
export function BookNookIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4.4 9.8L12 4.8l7.6 5" />
      <path d="M4.6 10h14.8l-.8 2.8c-1.1.7-2.4.7-3.4 0-1 .7-2.2.7-3.2 0-1 .7-2.2.7-3.2 0-1 .7-2.3.7-3.4 0L4.6 10Z" />
      <path d="M5.8 13.2v6.2h12.4v-6.2" />
      <path d="M7.6 19.4v-3.6h2.6v3.6" />
      <path d="M12.4 15.2h3.8v2.6h-3.8z" />
    </svg>
  );
}

/** Copperwheel Cottage — timber workshop with brass gear medallion. */
export function WorkshopIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4 11.2L12 4.8l8 6.4" />
      <path d="M5.8 10.6v8.8h12.4v-8.8" />
      <circle cx="12" cy="10.8" r="2.1" />
      <path d="M12 7.8v.9" />
      <path d="M12 12.9v.9" />
      <path d="M9 10.8h.9" />
      <path d="M14.1 10.8h.9" />
      <path d="M10.1 19.4v-3.8h3.8v3.8" />
    </svg>
  );
}

/** Old Bell Gazebo — octagonal spire pavilion with hanging brass bell. */
export function GazeboIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12 3.8v1.4" />
      <path d="M4.2 10.6L12 5.2l7.8 5.4H4.2Z" />
      <path d="M6.6 10.6v6.6" />
      <path d="M17.4 10.6v6.6" />
      <path d="M5.4 17.2h13.2v2.2H5.4z" />
      <path d="M12 10.6v1.1" />
      <path d="M10.1 14.8c.2-1.7.8-2.7 1.9-2.7s1.7 1 1.9 2.7h-3.8Z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Cozy Activity & Tool icons — 4-Knives 3×2 atlas (2026-12-05)        */
/* Derived from cozy_activity_atlas under locked palette + 3×2 grid,   */
/* rendered in the storybook 24-viewBox 1.8-stroke SVG voice.          */
/* ------------------------------------------------------------------ */

/** Hearth & Kettle — copper tea kettle warming over hearth embers. */
export function HearthIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M7.6 10.2c0-2.6 2-4.6 4.4-4.6s4.4 2 4.4 4.6" />
      <path d="M6.6 10.4h10.8l.8 5.2c.2 1-.6 1.8-1.6 1.8H7.4c-1 0-1.8-.8-1.6-1.8l.8-5.2Z" />
      <path d="M17.6 12.2l2.6-1.4-.4 2.4-1.8.8" />
      <path d="M9.6 10.4c.5-.8 1.4-1.2 2.4-1.2s1.9.4 2.4 1.2" />
      <path d="M6.2 20.2h11.6" />
      <path d="M10.2 20.2c0-1 .8-1.8 1.8-1.8s1.8.8 1.8 1.8" />
    </svg>
  );
}

/** Folding Bellows Camera — weathered oak & brass camera with lens. */
export function CameraIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4.6 7.8h14.8c.9 0 1.6.7 1.6 1.6v8.4c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6V9.4c0-.9.7-1.6 1.6-1.6Z" />
      <path d="M8.8 7.8l1.1-2.2h4.2l1.1 2.2" />
      <circle cx="12" cy="13.6" r="3.4" />
      <circle cx="12" cy="13.6" r="1.2" />
      <path d="M6.2 10.6h1.2" />
    </svg>
  );
}

/** Village Post — linen envelope sealed with a wax stamp. */
export function PostIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="3.8" y="6.2" width="16.4" height="11.6" rx="1.8" />
      <path d="M4.4 7.2l7.6 5.6 7.6-5.6" />
      <circle cx="12" cy="12.8" r="1.9" />
    </svg>
  );
}

/** Watering Can — copper & sage can with brass rose spout. */
export function WateringIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M8.4 10.4h6.8l.8 7.8c.1.7-.5 1.3-1.2 1.3H8.8c-.7 0-1.3-.6-1.2-1.3l.8-7.8Z" />
      <path d="M9.6 10.4V8.6c0-1.4 1-2.4 2.4-2.4s2.4 1 2.4 2.4v1.8" />
      <path d="M15.4 14l4-3.2" />
      <path d="M18.8 9.6l2 2.4" />
      <path d="M8 12.2c-1.8.2-3 1.4-3 3s1.1 2.6 2.6 2.8" />
    </svg>
  );
}

/** Quiet Pond Fishing — bent bamboo rod, line, bobber, and water ripple. */
export function FishingIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4.2 18.8C6.6 11.4 11.4 6.4 17.8 4.8" />
      <path d="M17.8 4.8v7.4" />
      <circle cx="17.8" cy="14" r="1.6" />
      <path d="M12.6 18.2c1.4-.9 3.1-1.2 5.2-1.2s3.8.3 5.2 1.2" />
      <path d="M14.4 20.4c1.1-.5 2.2-.7 3.4-.7s2.3.2 3.4.7" />
    </svg>
  );
}

/** Stoneware Table Vase — ceramic vase holding two chamomile blossoms. */
export function VaseIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M9.4 12.6h5.2c1.2 1.8 1.6 3.8.8 6-.3.7-.9 1.2-1.7 1.2h-3.4c-.8 0-1.4-.5-1.7-1.2-.8-2.2-.4-4.2.8-6Z" />
      <path d="M9 12.6h6" />
      <path d="M11 12.6l-1.4-4.2" />
      <path d="M13 12.6l1.6-4.8" />
      <circle cx="9.2" cy="6.6" r="1.8" />
      <circle cx="15" cy="6" r="1.8" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Storybook Keepsake & Utility icons — 4-Knives 3×2 atlas (2026-12-05)*/
/* Derived from story_keepsake_atlas under locked palette + 3×2 grid, */
/* rendered in the storybook 24-viewBox 1.8-stroke SVG voice.          */
/* ------------------------------------------------------------------ */

/** Brass Pocket Watch — round dial, crown ring, and hands. */
export function WatchIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="12" cy="13.2" r="7.2" />
      <path d="M12 13.2V9.4" />
      <path d="M12 13.2l2.8 1.6" />
      <path d="M10.4 6h3.2" />
      <circle cx="12" cy="4.2" r="1.6" />
    </svg>
  );
}

/** Village Wax Stamp — carved handle stamp beside a scalloped wax seal. */
export function StampIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M9.6 4.6c1.5 0 2.4 1 2.2 2.4l-.8 3.6H8.2l-.8-3.6c-.2-1.4.7-2.4 2.2-2.4Z" />
      <path d="M5.6 13.2h8v2.2h-8z" />
      <path d="M7.6 10.6h4l1 2.6h-6l1-2.6Z" />
      <circle cx="16.6" cy="16.6" r="3.4" />
      <circle cx="16.6" cy="16.6" r="1.2" />
    </svg>
  );
}

/** Neighbors Gathering — paired miniature cottages joined by a winding lane. */
export function NeighborsIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M3.6 10.4L7.8 6.8l4.2 3.6" />
      <path d="M4.8 9.6v6h6v-6" />
      <path d="M12 10.4l4.2-3.6 4.2 3.6" />
      <path d="M13.2 9.6v6h6v-6" />
      <path d="M7.8 15.6c0 2.4 2 3.6 4.2 3.6s4.2-1.2 4.2-3.6" />
    </svg>
  );
}

/** Oak Keepsake Shelf — two-tier wooden shelf with mug and trinket box. */
export function ShelfIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4.2 5.4h15.6v2.2H4.2z" />
      <path d="M5.6 7.6v11.6" />
      <path d="M18.4 7.6v11.6" />
      <path d="M5.6 12.8h12.8" />
      <path d="M5.6 17.6h12.8" />
      <path d="M8.2 14.4h3v3.2h-3z" />
      <path d="M13.2 14.8h3.4v2.8h-3.4z" />
    </svg>
  );
}

/** Garden Shears — crossed steel blades with curved cedar handles. */
export function ShearsIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M7.8 4.4c2.8 1.6 4.2 4.2 4.2 7.2" />
      <path d="M16.2 4.4c-2.8 1.6-4.2 4.2-4.2 7.2" />
      <circle cx="12" cy="11.6" r="1.2" />
      <path d="M11 12.6l-4.2 6.8" />
      <path d="M13 12.6l4.2 6.8" />
    </svg>
  );
}

/** Linen Bookmark — stitched ribbon bookmark with notched tail. */
export function BookmarkIcon({ className }: StorybookIconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M7.2 4.8h9.6c.7 0 1.2.5 1.2 1.2v13.8l-6-3.8-6 3.8V6c0-.7.5-1.2 1.2-1.2Z" />
      <path d="M10.2 8.4h3.6" />
    </svg>
  );
}

/** Landmark building glyph switch (renders null for non-building wilds). */
export function BuildingGlyph({
  landmarkId,
  className,
}: {
  landmarkId: string;
  className?: string;
}) {
  switch (landmarkId) {
    case 'home':
    case 'willow_cottage':
      return <CottageIcon className={className} />;
    case 'bakery':
    case 'bakery_plaza':
    case 'claras_kitchen':
      return <BakeryIcon className={className} />;
    case 'greenhouse':
    case 'sunbeam_greenhouse':
      return <GreenhouseIcon className={className} />;
    case 'book_nook':
    case 'linden_book_nook':
      return <BookNookIcon className={className} />;
    case 'workshop_arthur':
    case 'copperwheel_cottage':
      return <WorkshopIcon className={className} />;
    case 'gazebo':
    case 'gazebo_bell':
      return <GazeboIcon className={className} />;
    default:
      return null;
  }
}

/** Season glyph switch for the HUD (falls back to no glyph for unknown values). */
export function SeasonGlyph({ season, className }: { season: string; className?: string }) {
  switch (season) {
    case 'spring':
      return <SpringBlossomIcon className={className} />;
    case 'summer':
      return <SummerLeafIcon className={className} />;
    case 'autumn':
      return <AutumnLeafIcon className={className} />;
    case 'winter':
      return <WinterFlakeIcon className={className} />;
    default:
      return null;
  }
}

/** Weather glyph switch for the HUD (falls back to no glyph for unknown values). */
export function WeatherGlyph({
  weather,
  className,
}: {
  weather: string;
  className?: string;
}) {
  switch (weather) {
    case 'sunlit':
      return <SunIcon className={className} />;
    case 'breezy':
      return <BreezeIcon className={className} />;
    case 'misty_morning':
      return <MistIcon className={className} />;
    case 'light_rain':
      return <RainIcon className={className} />;
    default:
      return null;
  }
}
