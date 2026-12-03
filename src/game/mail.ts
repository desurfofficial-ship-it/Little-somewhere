import {
  JournalMemory,
  ResidentId,
  WorldState,
} from './types';
import { RESIDENTS, RESIDENT_ORDER } from './residents';
import { appendJournalMemoryRow, hasJournalMemoryPrefix } from './chronicle';
import { getTimePhase, DAY_END_MINUTE } from './time';
import { recordPlayerTalkAffinity } from './relationships';
import {
  cloneNpcMemories,
  createNpcMemoryEntry,
  recordNpcMemoryInPlace,
} from './memories';

export type VillageStampId =
  | 'willow_leaf'
  | 'carrier_satchel'
  | 'sourdough_wheat'
  | 'copper_escapement'
  | 'gazebo_bell'
  | 'orchard_lantern'
  | 'sunbeam_fern'
  | 'linden_bookmark'
  | 'cedar_plane'
  | 'steaming_cup'
  | 'pond_dragonfly'
  | 'chalk_star';

export interface VillageStampDef {
  id: VillageStampId;
  title: string;
  caption: string;
  /** Visual motif key rendered as a custom SVG philatelic emblem in MailboxModal. */
  motif: VillageStampId;
  accentTone: 'terracotta' | 'sage' | 'honey' | 'espresso';
  sourceResidentId: ResidentId;
  unlockSummary: string;
}

export interface PostcardReplyOption {
  id: string;
  toneLabel: string;
  buttonLabel: string;
  sentCardLine: string;
  residentReaction: string;
}

export interface VillageLetterDef {
  id: string;
  senderId: ResidentId;
  senderLabel: string;
  senderRole: string;
  subject: string;
  salutation: string;
  paragraphs: readonly string[];
  closing: string;
  stampId: VillageStampId;
  unlockHint: string;
  isUnlocked: (world: WorldState) => boolean;
  replies: readonly PostcardReplyOption[];
}

export type PostcardMotifId =
  | 'pressed_chamomile'
  | 'cobble_sketch'
  | 'tea_steam'
  | 'lantern_greeting';

export interface PostcardMotifDef {
  id: PostcardMotifId;
  title: string;
  subtitle: string;
  greetingLine: string;
}

export const RESIDENT_STAMP_BY_ID: Record<ResidentId, VillageStampId> = {
  jun: 'carrier_satchel',
  clara: 'sourdough_wheat',
  arthur: 'copper_escapement',
  rowan: 'orchard_lantern',
  mina: 'sunbeam_fern',
  nora: 'linden_bookmark',
  barnaby: 'cedar_plane',
  sora: 'steaming_cup',
  toby: 'pond_dragonfly',
  pip: 'chalk_star',
};

export const VILLAGE_STAMPS: readonly VillageStampDef[] = [
  {
    id: 'willow_leaf',
    title: 'Willow Step Seal',
    caption: 'Little Somewhere Post, First Issue',
    motif: 'willow_leaf',
    accentTone: 'sage',
    sourceResidentId: 'jun',
    unlockSummary: 'Reply to the Welcome Committee letter in your mailbox.',
  },
  {
    id: 'carrier_satchel',
    title: 'Leather Satchel Mark',
    caption: 'Early Rounds Along the Cobbles',
    motif: 'carrier_satchel',
    accentTone: 'terracotta',
    sourceResidentId: 'jun',
    unlockSummary: 'Write back to Jun or mail him a greeting postcard.',
  },
  {
    id: 'sourdough_wheat',
    title: 'Golden Wheat Crest',
    caption: 'Hearth & Crumb Morning Oven',
    motif: 'sourdough_wheat',
    accentTone: 'honey',
    sourceResidentId: 'clara',
    unlockSummary: 'Answer Clara or send a postcard to the bakery.',
  },
  {
    id: 'copper_escapement',
    title: 'Brass Escapement Mark',
    caption: 'Copperwheel Clockworks',
    motif: 'copper_escapement',
    accentTone: 'honey',
    sourceResidentId: 'arthur',
    unlockSummary: 'Answer Arthur or send a postcard to his bench.',
  },
  {
    id: 'gazebo_bell',
    title: 'Twin Ribbon Bell',
    caption: 'Jubilee Chime in the Square',
    motif: 'gazebo_bell',
    accentTone: 'terracotta',
    sourceResidentId: 'clara',
    unlockSummary: 'Reply after restoring the Old Bell Gazebo.',
  },
  {
    id: 'orchard_lantern',
    title: 'Marigold Bough Stamp',
    caption: 'Fern Hollow Orchard',
    motif: 'orchard_lantern',
    accentTone: 'honey',
    sourceResidentId: 'rowan',
    unlockSummary: 'Reply to Rowan or send a postcard up to the orchard.',
  },
  {
    id: 'sunbeam_fern',
    title: 'Glasshouse Fern Frond',
    caption: 'Sunbeam Conservatory',
    motif: 'sunbeam_fern',
    accentTone: 'sage',
    sourceResidentId: 'mina',
    unlockSummary: 'Answer Mina or send a postcard to the greenhouse.',
  },
  {
    id: 'linden_bookmark',
    title: 'Silk Margin Ribbon',
    caption: 'Linden Book Nook',
    motif: 'linden_bookmark',
    accentTone: 'espresso',
    sourceResidentId: 'nora',
    unlockSummary: 'Answer Nora or send a postcard to the bookshop.',
  },
  {
    id: 'cedar_plane',
    title: 'Cedar Curl Postmark',
    caption: 'Pinecone Woodshop',
    motif: 'cedar_plane',
    accentTone: 'terracotta',
    sourceResidentId: 'barnaby',
    unlockSummary: 'Answer Barnaby or mail a postcard to his woodshop.',
  },
  {
    id: 'steaming_cup',
    title: 'Chamomile Kettle Seal',
    caption: 'Lantern Tea Cart',
    motif: 'steaming_cup',
    accentTone: 'sage',
    sourceResidentId: 'sora',
    unlockSummary: 'Answer Sora or send a postcard for teatime.',
  },
  {
    id: 'pond_dragonfly',
    title: 'Pond Skimmer Stamp',
    caption: 'Mirror Pond Sketchbook',
    motif: 'pond_dragonfly',
    accentTone: 'espresso',
    sourceResidentId: 'toby',
    unlockSummary: 'Answer Toby or mail him a sketch postcard.',
  },
  {
    id: 'chalk_star',
    title: 'Hopscotch Chalk Star',
    caption: 'South Cobbles Post',
    motif: 'chalk_star',
    accentTone: 'terracotta',
    sourceResidentId: 'pip',
    unlockSummary: 'Answer Pip or mail a postcard to brighten his rounds.',
  },
];

export const POSTCARD_MOTIFS: readonly PostcardMotifDef[] = [
  {
    id: 'pressed_chamomile',
    title: 'Pressed Chamomile',
    subtitle: 'Cream cardstock tied with linen thread',
    greetingLine: 'Pressed a fresh blossom from Willow Step porch inside this card for your table.',
  },
  {
    id: 'cobble_sketch',
    title: 'Cobble Morning',
    subtitle: 'Sunlit square ink vignette',
    greetingLine: 'Watched the morning mist lift over the stone fountain and thought of your corner of the lane.',
  },
  {
    id: 'tea_steam',
    title: 'Steaming Teacup',
    subtitle: 'Warm stoneware saucer motif',
    greetingLine: 'Put the kettle on early today and saved a quiet greeting for whenever you have a spare moment.',
  },
  {
    id: 'lantern_greeting',
    title: 'Lantern Dusk',
    subtitle: 'Amber plaza light silhouette',
    greetingLine: 'Passing along a warm lantern greeting before the evening bells drift across the rooftops.',
  },
];

export const VILLAGE_LETTERS: readonly VillageLetterDef[] = [
  {
    id: 'welcome_committee',
    senderId: 'jun',
    senderLabel: 'Little Somewhere Welcome Committee',
    senderRole: 'Dropped off by Jun',
    subject: 'Welcome to Willow Step Cottage!',
    salutation: 'Dear New Neighbor,',
    paragraphs: [
      'Your porch lantern is trimmed, fresh chamomile is sprouting along the window box, and the whole square is glad to see chimney smoke rising above Willow Step Cottage again.',
      'Take your time wandering the cobblestones. Rest on any cedar bench, carry helpful lane curios to neighbors who might use them, and step inside shops whenever a warm doorway calls you in.',
    ],
    closing: 'Warmest regards from everyone along the lane',
    stampId: 'willow_leaf',
    unlockHint: 'Arrives on your very first morning.',
    isUnlocked: () => true,
    replies: [
      {
        id: 'excited_to_explore',
        toneLabel: 'Eager',
        buttonLabel: 'Say you cannot wait to meet everyone',
        sentCardLine: 'Thank you for the lantern welcome. Walking the square this morning to say hello in person!',
        residentReaction: 'Jun tucks your card into his satchel with a bright smile.',
      },
      {
        id: 'grateful_quiet',
        toneLabel: 'Reflective',
        buttonLabel: 'Thank the lane for a peaceful porch',
        sentCardLine: 'Willow Step feels like home already. Grateful for quiet cobbles and friendly windows.',
        residentReaction: 'Jun notes your kind card on his clipboard before continuing his rounds.',
      },
    ],
  },
  {
    id: 'jun_morning_rounds',
    senderId: 'jun',
    senderLabel: 'Jun',
    senderRole: 'Village Letter Carrier',
    subject: 'Morning Rounds Note',
    salutation: 'Hello Neighbor,',
    paragraphs: [
      'Now that you have heard whispers about the silent gazebo bell, I thought a few round notes from my mailbag might help you piece things together.',
      'Mina tends the thick ivy climbing the posts near Sunbeam Greenhouse, Toby sketches by the hollow oak at Mirror Pond, and Sora brews tea in the square when folks need a breather.',
    ],
    closing: 'See you by the fountain, Jun',
    stampId: 'carrier_satchel',
    unlockHint: 'Arrives once you hear about the gazebo mystery or walk into Day 2.',
    isUnlocked: (world) =>
      (Boolean(world.flags.heardBellMystery) && world.day >= 2) ||
      (world.residents.jun.met && world.day >= 2),
    replies: [
      {
        id: 'thank_for_clues',
        toneLabel: 'Helpful',
        buttonLabel: 'Thank Jun for his sharp route notes',
        sentCardLine: 'Your route notes are better than any map. Keeping my eyes open by the oak and greenhouse!',
        residentReaction: 'Jun tips his cap and saves a satchel corner for your reply.',
      },
      {
        id: 'offer_tea',
        toneLabel: 'Warm',
        buttonLabel: 'Promise a cup of tea on your porch sometime',
        sentCardLine: 'Whenever your satchel feels heavy after morning rounds, my kettle is always ready.',
        residentReaction: 'Jun beams at the invitation and stamps your folio with his carrier mark.',
      },
    ],
  },
  {
    id: 'clara_hearth_crust',
    senderId: 'clara',
    senderLabel: 'Clara',
    senderRole: 'Hearth & Crumb Baker',
    subject: 'Warm Starter on the Counter',
    salutation: 'Neighbor,',
    paragraphs: [
      'A flour dusted note between morning loaves. The brick oven held its heat wonderfully today, and rosemary sprigs from the garden patch scented the whole lane before eight.',
      'If you ever feel like stepping inside Hearth and Crumb, the flour bench and tasting counter are open whether you want to knead dough or simply warm your hands.',
    ],
    closing: 'Fresh from the oven, Clara',
    stampId: 'sourdough_wheat',
    unlockHint: 'Meet Clara and let a day turn or visit the bakery.',
    isUnlocked: (world) =>
      world.residents.clara.met &&
      (world.day >= 2 || (world.bakeryState?.kneadingSessions ?? 0) > 0 || world.flags.bellRestored),
    replies: [
      {
        id: 'praise_aroma',
        toneLabel: 'Appreciative',
        buttonLabel: 'Tell Clara you can smell the rosemary from the square',
        sentCardLine: 'That rosemary loaf aroma drifts right past the stone fountain every morning. Nothing beats it.',
        residentReaction: 'Clara pins your postcard beside her sourdough starter jar.',
      },
      {
        id: 'ask_baking_tip',
        toneLabel: 'Curious',
        buttonLabel: 'Ask her secret to a crisp golden crust',
        sentCardLine: 'How do you coax such a deep amber crust without drying out the crumb?',
        residentReaction: 'Clara chuckles softly and sets aside a tasting heel for your next visit.',
      },
    ],
  },
  {
    id: 'arthur_gear_tune',
    senderId: 'arthur',
    senderLabel: 'Arthur',
    senderRole: 'Clockmaker at Copperwheel',
    subject: 'On Brass Patience and Quiet Springs',
    salutation: 'Dear Neighbor,',
    paragraphs: [
      'Oil on my cuffs makes my handwriting stiffer than I would like, yet I wanted to drop a proper card into your box.',
      'Older things in this village do not break all at once; mostly they just gather dust while people hesitate to wind them again. Still, even a stiff gear turns smoothly once someone checks its teeth with care.',
    ],
    closing: 'Respectfully yours, Arthur',
    stampId: 'copper_escapement',
    unlockHint: 'Meet Arthur and visit Copperwheel or step into Day 2.',
    isUnlocked: (world) =>
      world.residents.arthur.met &&
      (world.day >= 2 ||
        (world.copperwheelState?.windingSessions ?? 0) > 0 ||
        world.flags.bellRestored),
    replies: [
      {
        id: 'patience_admired',
        toneLabel: 'Thoughtful',
        buttonLabel: 'Write that good craft is always worth the time',
        sentCardLine: 'Things built to last are worth waiting for, whether brass springs or old friendships.',
        residentReaction: 'Arthur rereads the line twice and sets the card gently on his caliper tray.',
      },
      {
        id: 'visit_workshop',
        toneLabel: 'Friendly',
        buttonLabel: 'Say you enjoy hearing his ticking shelves',
        sentCardLine: 'Stopping by Copperwheel always settles my mind. Every ticking clock feels reassuring.',
        residentReaction: 'Arthur smiles behind his spectacles and stamps your envelope with brushed brass ink.',
      },
    ],
  },
  {
    id: 'clara_arthur_thankyou',
    senderId: 'clara',
    senderLabel: 'Clara & Arthur',
    senderRole: 'Sent together from the square',
    subject: 'A Loaf and a Brass Key',
    salutation: 'Dearest Friend,',
    paragraphs: [
      'Thank you for reminding two stubborn neighbors how bright the lane feels when we share it rather than watching from opposite doorways.',
      'Whenever the Old Bell Gazebo rings at dusk, both of us hear every note cleanly now. Your chair is always welcome at Hearth and Crumb and by Arthur’s tea kettle alike.',
    ],
    closing: 'With wholehearted thanks, Clara & Arthur',
    stampId: 'gazebo_bell',
    unlockHint: 'Arrives once the Old Bell Gazebo chimes again.',
    isUnlocked: (world) => world.flags.bellRestored,
    replies: [
      {
        id: 'celebrate_square',
        toneLabel: 'Joyful',
        buttonLabel: 'Celebrate hearing the bell echo across town',
        sentCardLine: 'The whole square sounded lighter the moment that clapper swung clear. Glad we stood together!',
        residentReaction: 'Both Clara and Arthur sign the corner of your receipt with a twin bell seal.',
      },
      {
        id: 'quiet_gladness',
        toneLabel: 'Gentle',
        buttonLabel: 'Share how glad you are they talk at dusk again',
        sentCardLine: 'Seeing you two lingering near the gazebo steps makes every evening walk brighter.',
        residentReaction: 'Clara tucks pressed rosemary beside Arthur’s brass stamp in reply.',
      },
    ],
  },
  {
    id: 'rowan_lantern_boughs',
    senderId: 'rowan',
    senderLabel: 'Rowan',
    senderRole: 'Fern Hollow Orchard Keeper',
    subject: 'Lanterns Beneath the Boughs',
    salutation: 'Friend,',
    paragraphs: [
      'The marigold lanterns and tasting table in Fern Hollow Orchard stay lit through golden hour now, and even the wild honeybees seem calmer above the clover rows.',
      'Stop by anytime beneath the crabapples to gather crisp fruit or just sit where dappled boughs shade the grass.',
    ],
    closing: 'From the orchard gate, Rowan',
    stampId: 'orchard_lantern',
    unlockHint: 'Unlocks after completing the Fern Hollow Orchard gathering.',
    isUnlocked: (world) => Boolean(world.sideFlags?.orchardGatheringComplete),
    replies: [
      {
        id: 'praise_orchard',
        toneLabel: 'Warm',
        buttonLabel: 'Say the orchard lanterns feel like dusk magic',
        sentCardLine: 'Seeing those marigold lanterns glowing under crabapple leaves made the whole walk worthwhile.',
        residentReaction: 'Rowan tucks a dried blossom stem beside your orchard stamp.',
      },
      {
        id: 'ask_trees',
        toneLabel: 'Curious',
        buttonLabel: 'Ask how the bee skep is settling this week',
        sentCardLine: 'Hope the bees by the south wall are still humming happily around the tasting table!',
        residentReaction: 'Rowan sends word back that the comb frames smell like clover and warm apples.',
      },
    ],
  },
  {
    id: 'mina_seed_packet',
    senderId: 'mina',
    senderLabel: 'Mina',
    senderRole: 'Sunbeam Greenhouse Gardener',
    subject: 'Sunlight on the Potting Bench',
    salutation: 'Hello Neighbor,',
    paragraphs: [
      'Misted the fern fronds at sunrise and noticed a tiny silver sprout unfurling on the shared shelf. Glasshouses keep their own gentle calendar, independent of hurried footsteps outside.',
      'Remember that soil, rain water, and patience work at the same unhurried pace in every outdoor garden bed across the lane too.',
    ],
    closing: 'Green thumbs and warm tea, Mina',
    stampId: 'sunbeam_fern',
    unlockHint: 'Meet Mina and tend a plant or step into Day 2.',
    isUnlocked: (world) =>
      world.residents.mina.met &&
      (world.day >= 2 || (world.greenhouseState?.totalPlanted ?? 0) > 0),
    replies: [
      {
        id: 'love_greenhouse',
        toneLabel: 'Gentle',
        buttonLabel: 'Tell Mina the greenhouse air always calms your shoulders',
        sentCardLine: 'Stepping through your glasshouse door smells like rain on warm moss. Pure balm.',
        residentReaction: 'Mina presses a tiny fern spore print onto your return stamp.',
      },
      {
        id: 'garden_promise',
        toneLabel: 'Enthusiastic',
        buttonLabel: 'Promise to keep checking the outdoor garden beds',
        sentCardLine: 'Carrying my watering pail past the window boxes today to see what opened overnight.',
        residentReaction: 'Mina writes down a small watering tip in emerald ink along the margin.',
      },
    ],
  },
  {
    id: 'nora_margin_note',
    senderId: 'nora',
    senderLabel: 'Nora',
    senderRole: 'Linden Book Nook Keeper',
    subject: 'A Borrowed Ribbon for Page Twelve',
    salutation: 'Dear Reader,',
    paragraphs: [
      'A folded linen ribbon slipped out of an old local almanac while I was shelving quiet paperbacks by the bay window. Before I put it back, I thought you might like a proper bookmark for your own pocket journal.',
      'Linden Book Nook always keeps a chair lamp glowing and tea warm whenever the afternoon noise feels a touch too brisk.',
    ],
    closing: 'Quietly yours, Nora',
    stampId: 'linden_bookmark',
    unlockHint: 'Meet Nora and step into Day 2 or browse her shelf.',
    isUnlocked: (world) =>
      world.residents.nora.met &&
      (world.day >= 2 || (world.nookState?.booksRead ?? 0) > 0),
    replies: [
      {
        id: 'share_reading',
        toneLabel: 'Bookish',
        buttonLabel: 'Write that her bay window chair is your favorite shelter',
        sentCardLine: 'Rain or sun, there is no steadier corner in Little Somewhere than beside your shelves.',
        residentReaction: 'Nora places a pressed ribbon stamp cleanly across your folio page.',
      },
      {
        id: 'ask_recommendation',
        toneLabel: 'Curious',
        buttonLabel: 'Ask what quiet essay or story sits on her desk this week',
        sentCardLine: 'Curious what volume earned the top spot by the tea tray today!',
        residentReaction: 'Nora jots down three gentle titles on the edge of your return card.',
      },
    ],
  },
  {
    id: 'barnaby_cedar_grain',
    senderId: 'barnaby',
    senderLabel: 'Barnaby',
    senderRole: 'Pinecone Woodshop Carpenter',
    subject: 'Shavings Under the Bench',
    salutation: 'Hey there Neighbor,',
    paragraphs: [
      'Swept up three buckets of aromatic cedar curls this morning and realized the quiet woodshop sounds lonely without somebody wandering past the doorway to ask what I am turning on the lathe.',
      'Good timber likes steady hands and zero rushing. Same holds true for benches, porch steps, and getting to know a village.',
    ],
    closing: 'Solid grain, Barnaby',
    stampId: 'cedar_plane',
    unlockHint: 'Meet Barnaby and step into Day 2 or borrow his ladder.',
    isUnlocked: (world) =>
      world.residents.barnaby.met &&
      (world.day >= 2 || world.flags.borrowedBarnabyLadder),
    replies: [
      {
        id: 'praise_benches',
        toneLabel: 'Grateful',
        buttonLabel: 'Thank him for every sturdy cedar bench around the square',
        sentCardLine: 'Your benches by Mirror Pond and the gazebo have hosted half my favorite rests here.',
        residentReaction: 'Barnaby stamps your postcard with a crisp cedar curl seal.',
      },
      {
        id: 'woodshop_hello',
        toneLabel: 'Friendly',
        buttonLabel: 'Promise to swing past Pinecone Woodshop soon',
        sentCardLine: 'Nothing smells quite like fresh cedar shavings in the afternoon sun. See you soon!',
        residentReaction: 'Barnaby grins and tacks your postcard right above his hand planes.',
      },
    ],
  },
  {
    id: 'sora_kettle_mist',
    senderId: 'sora',
    senderLabel: 'Sora',
    senderRole: 'Tea Cart Host',
    subject: 'When the Teapot Listens',
    salutation: 'Warm Greetings,',
    paragraphs: [
      'The first morning pour always tells me what kind of breeze is crossing the square. Today it carried chamomile blossoms and damp stone straight past the lantern posts.',
      'If a day ever feels crowded with errands, remember there is no schedule clock at my tea cart. Simply stand near the steam and take an unhurried breath.',
    ],
    closing: 'In good steep, Sora',
    stampId: 'steaming_cup',
    unlockHint: 'Meet Sora and step into Day 2 or brew chamomile tea.',
    isUnlocked: (world) =>
      world.residents.sora.met &&
      (world.day >= 2 || world.flags.brewedChamomileTea),
    replies: [
      {
        id: 'appreciate_tea',
        toneLabel: 'Peaceful',
        buttonLabel: 'Say watching the kettle mist calms the whole plaza',
        sentCardLine: 'Even passing your cart on the way to the pond makes the afternoon slow down warmly.',
        residentReaction: 'Sora pours an extra measure of chamomile steam and affixes her teacup seal.',
      },
      {
        id: 'bring_blossoms',
        toneLabel: 'Generous',
        buttonLabel: 'Mention fresh blossoms blooming on your porch box',
        sentCardLine: 'My cottage sill has plenty of chamomile this week whenever you want a fresh handful.',
        residentReaction: 'Sora bows warmly in thought and saves a porcelain saucer for your visit.',
      },
    ],
  },
  {
    id: 'toby_oak_sketch',
    senderId: 'toby',
    senderLabel: 'Toby',
    senderRole: 'Pondside Sketcher',
    subject: 'Charcoal Lines by the Water',
    salutation: 'Hi Neighbor,',
    paragraphs: [
      'A bright blue dragonfly rested right on the tip of my shoe while I was drawing the hollow oak roots at Mirror Pond today, so I kept completely still for ten whole minutes.',
      'The reflections in the water look like a whole second sky when nobody hurries past the bridge planks.',
    ],
    closing: 'Sketching by the reeds, Toby',
    stampId: 'pond_dragonfly',
    unlockHint: 'Meet Toby and step into Day 2 or capture a photo.',
    isUnlocked: (world) =>
      world.residents.toby.met &&
      // Stage 2 / WS4: two-container read — first-capture rows live in the chronicle.
      (world.day >= 2 || hasJournalMemoryPrefix(world, 'mem_photo_')),
    replies: [
      {
        id: 'admire_sketch',
        toneLabel: 'Artistic',
        buttonLabel: 'Tell Toby Mirror Pond looks magical in his drawings',
        sentCardLine: 'Every ripple by the bridge makes the cedar rails look painted in watercolor!',
        residentReaction: 'Toby sketches a tiny winged dragonfly into the corner of your Stamp Folio.',
      },
      {
        id: 'pond_patience',
        toneLabel: 'Calm',
        buttonLabel: 'Say sitting still by the pond is one of the best habits',
        sentCardLine: 'Waiting quietly for dragonflies and carp beats rushing down any lane.',
        residentReaction: 'Toby underlines your sentence in soft charcoal and saves the card inside his pad.',
      },
    ],
  },
  {
    id: 'pip_marigold_chalk',
    senderId: 'pip',
    senderLabel: 'Pip',
    senderRole: 'Youngest Explorer on the Lane',
    subject: 'A Very Important Map on the Cobbles',
    salutation: 'DEAR NEIGHBOR,',
    paragraphs: [
      'I drew a giant chalk star right near the fountain square so nobody forgets which direction leads toward the orchard bee skep and which one leads to your porch!',
      'Also Clara says sourdough bread does not grow on trees even in Fern Hollow, which seems unfair, though crabapples are very good anyway.',
    ],
    closing: 'Your friend in chalk dust, Pip',
    stampId: 'chalk_star',
    unlockHint: 'Meet Pip and step into Day 2.',
    isUnlocked: (world) => world.residents.pip.met && world.day >= 2,
    replies: [
      {
        id: 'praise_map',
        toneLabel: 'Playful',
        buttonLabel: 'Tell Pip his chalk star saved you from getting lost',
        sentCardLine: 'Your cobble compass worked wonderfully! Best cartography in Little Somewhere.',
        residentReaction: 'Pip proudly sticks his crooked chalk star stamp straight onto your folio!',
      },
      {
        id: 'agree_crabapples',
        toneLabel: 'Cheerful',
        buttonLabel: 'Agree that orchard crabapples make up for no bread trees',
        sentCardLine: 'Maybe no bread trees yet, though crisp orchard apples with honey come pretty close!',
        residentReaction: 'Pip cheers and adds an extra chalk doodle along the bottom margin.',
      },
    ],
  },
];

export const LETTER_READ_PREFIX = 'mail_read_';
export const LETTER_REPLIED_PREFIX = 'mail_replied_';
export const STAMP_OWNED_PREFIX = 'mail_stamp_';
export const OUTBOX_LAST_DAY_PREFIX = 'mail_outbox_last_day_';
export const MAIL_REPLY_COUNT_KEY = 'mail_reply_count';
export const MAIL_OUTBOX_COUNT_KEY = 'mail_outbox_count';

export function stampFlagKey(stampId: VillageStampId): string {
  return `${STAMP_OWNED_PREFIX}${stampId}`;
}

export function letterReadKey(letterId: string): string {
  return `${LETTER_READ_PREFIX}${letterId}`;
}

export function letterRepliedKey(letterId: string): string {
  return `${LETTER_REPLIED_PREFIX}${letterId}`;
}

export function outboxLastDayKey(residentId: ResidentId): string {
  return `${OUTBOX_LAST_DAY_PREFIX}${residentId}`;
}

export interface PostalLetterView {
  def: VillageLetterDef;
  isRead: boolean;
  repliedChoiceId: string | null;
  stampOwned: boolean;
}

export interface PostalStampView {
  def: VillageStampDef;
  owned: boolean;
}

export interface PostalOutboxRecipient {
  residentId: ResidentId;
  name: string;
  roleLabel: string;
  sentToday: boolean;
  stampOwned: boolean;
  stampTitle: string;
}

export interface PostalDeskView {
  letters: PostalLetterView[];
  lockedCount: number;
  nextLockedHint: string | null;
  stamps: PostalStampView[];
  outboxRecipients: PostalOutboxRecipient[];
  unlockedCount: number;
  unreadCount: number;
  repliedCount: number;
  stampsCollected: number;
  totalStamps: number;
  outboxSentCount: number;
}

export function countCollectedStamps(world: WorldState): number {
  const sf = world.sideFlags ?? {};
  let count = 0;
  for (const s of VILLAGE_STAMPS) {
    if (sf[stampFlagKey(s.id)] === true) count++;
  }
  return count;
}

export function countSentPostcards(world: WorldState): number {
  const sf = world.sideFlags ?? {};
  return Number(sf[MAIL_REPLY_COUNT_KEY] ?? 0) + Number(sf[MAIL_OUTBOX_COUNT_KEY] ?? 0);
}

function isLetterReadInState(
  letterId: string,
  sf: Record<string, boolean | number | string>,
  world: Pick<WorldState, 'mailboxUnread' | 'dailyLettersRead'>,
): boolean {
  return (
    sf[letterReadKey(letterId)] === true ||
    (letterId === 'welcome_committee' &&
      !world.mailboxUnread &&
      world.dailyLettersRead.includes(1))
  );
}

export function hasUnreadVillageMail(world: WorldState): boolean {
  if (world.mailboxUnread) return true;
  const sf = world.sideFlags ?? {};
  for (let i = 0; i < VILLAGE_LETTERS.length; i++) {
    const def = VILLAGE_LETTERS[i];
    if (def.isUnlocked(world) && !isLetterReadInState(def.id, sf, world)) {
      return true;
    }
  }
  return false;
}

export function derivePostalDeskView(world: WorldState): PostalDeskView {
  const sf = world.sideFlags ?? {};
  const unlocked: PostalLetterView[] = [];
  let lockedCount = 0;
  let nextLockedHint: string | null = null;

  for (const def of VILLAGE_LETTERS) {
    if (def.isUnlocked(world)) {
      const isRead = isLetterReadInState(def.id, sf, world);
      const repliedRaw = sf[letterRepliedKey(def.id)];
      const repliedChoiceId = typeof repliedRaw === 'string' && repliedRaw.length > 0 ? repliedRaw : null;
      const stampOwned = sf[stampFlagKey(def.stampId)] === true;
      unlocked.push({
        def,
        isRead,
        repliedChoiceId,
        stampOwned,
      });
    } else {
      lockedCount++;
      if (!nextLockedHint) {
        nextLockedHint = def.unlockHint;
      }
    }
  }

  // Sort: unread first, then awaiting reply, then already replied
  unlocked.sort((a, b) => {
    const scoreA = !a.isRead ? 0 : !a.repliedChoiceId ? 1 : 2;
    const scoreB = !b.isRead ? 0 : !b.repliedChoiceId ? 1 : 2;
    return scoreA - scoreB;
  });

  const stamps: PostalStampView[] = VILLAGE_STAMPS.map((def) => ({
    def,
    owned: sf[stampFlagKey(def.id)] === true,
  }));

  const outboxRecipients: PostalOutboxRecipient[] = RESIDENT_ORDER.filter(
    (rid) => world.residents[rid]?.met,
  ).map((rid) => {
    const stampId = RESIDENT_STAMP_BY_ID[rid];
    const stampDef = VILLAGE_STAMPS.find((s) => s.id === stampId)!;
    const lastSentDay = Number(sf[outboxLastDayKey(rid)] ?? 0);
    return {
      residentId: rid,
      name: RESIDENTS[rid].name,
      roleLabel: RESIDENTS[rid].role,
      sentToday: lastSentDay >= world.day,
      stampOwned: sf[stampFlagKey(stampId)] === true,
      stampTitle: stampDef.title,
    };
  });

  return {
    letters: unlocked,
    lockedCount,
    nextLockedHint,
    stamps,
    outboxRecipients,
    unlockedCount: unlocked.length,
    unreadCount: unlocked.filter((l) => !l.isRead).length,
    repliedCount: unlocked.filter((l) => Boolean(l.repliedChoiceId)).length,
    stampsCollected: stamps.filter((s) => s.owned).length,
    totalStamps: VILLAGE_STAMPS.length,
    outboxSentCount: Number(sf[MAIL_OUTBOX_COUNT_KEY] ?? 0),
  };
}

function appendMemoryIfMissing(
  worldIn: Pick<WorldState, 'memories' | 'chronicle'>,
  mem: JournalMemory,
): { nextMemories: JournalMemory[]; nextChronicle: JournalMemory[]; unlockedTitle?: string } {
  // Stage 2 / WS4: mail milestone rows route through the classification table
  // (mem_first_postcard_reply, mem_stamp_collector_* → chronicle). Cross-
  // container dedup + cap overflow owned by the helper.
  const memAppend = appendJournalMemoryRow(worldIn, mem);
  return {
    nextMemories: memAppend.memories,
    nextChronicle: memAppend.chronicle,
    unlockedTitle: memAppend.appended ? mem.title : undefined,
  };
}

function applyPostcardWarmthAndMemory(
  world: WorldState,
  recipientId: ResidentId,
  eventTagId: string,
  noteKind: 'reply' | 'greeting',
): {
  residents: WorldState['residents'];
  playerRelations: WorldState['playerRelations'];
  npcMemories: WorldState['npcMemories'];
} {
  const currentRes = world.residents[recipientId];
  const existingRel = world.playerRelations?.[recipientId] ?? {
    residentId: recipientId,
    affinity: currentRes.trust * 20,
    familiarity: currentRes.met ? 10 : 0,
    dailyAffinityGained: 0,
    talkedCount: currentRes.met ? 1 : 0,
    lastTalkDay: null,
    lastTalkPhase: null,
    mood: currentRes.mood,
    moodUntilMinute: 0,
    reliability: 25,
    negativeCount: 0,
    favorsCompleted: 0,
    giftsGiven: 0,
    lastEmotion: 'relaxed' as const,
  };

  const phase = getTimePhase(world.minuteOfDay);
  const { relation: nextRel, progress: nextProg } = recordPlayerTalkAffinity(
    existingRel,
    currentRes,
    {
      day: world.day,
      phase,
      minuteOfDay: world.minuteOfDay,
      requestedTrustDelta: 1,
      requestedReliabilityDelta: 4,
      isStoryMilestone: false,
      isNegative: false,
      isGift: false,
      nextNodeId: currentRes.lastDialogueId ?? 'postal_exchange',
      forcedMood: 'warm',
      forcedEmotion: 'happy',
    },
  );

  const finalProg = {
    ...nextProg,
    met: currentRes.met,
    talkedToday: currentRes.talkedToday,
  };

  const nextNpcMemories = cloneNpcMemories(world.npcMemories);
  recordNpcMemoryInPlace(
    nextNpcMemories,
    recipientId,
    createNpcMemoryEntry({
      id: eventTagId,
      eventId: eventTagId,
      tag: noteKind === 'reply' ? 'postcard_reply' : 'postcard_greeting',
      category: 'interaction',
      subjectPlayer: true,
      subjectResidents: [recipientId],
      provenance: 'firsthand',
      sourceKind: 'participant',
      createdDay: world.day,
      createdMinute: Math.round(world.minuteOfDay),
      importance: 3,
      retention: 'durable',
      valence: 'warm',
      emotionalWeight: 62,
      detail: {
        placeName: 'Willow Mailbox',
      },
    }),
    world.day,
  );

  return {
    residents: {
      ...world.residents,
      [recipientId]: finalProg,
    },
    playerRelations: {
      ...(world.playerRelations ?? {}),
      [recipientId]: nextRel,
    },
    npcMemories: nextNpcMemories,
  };
}

export function markLetterReadAction(world: WorldState, letterId: string): WorldState {
  const def = VILLAGE_LETTERS.find((l) => l.id === letterId);
  if (!def || !def.isUnlocked(world)) return world;
  const sf = world.sideFlags ?? {};
  const key = letterReadKey(letterId);
  if (sf[key] === true && !world.mailboxUnread) return world;

  const nextSideFlags = {
    ...sf,
    [key]: true,
  };
  const provisionalWorld: WorldState = {
    ...world,
    sideFlags: nextSideFlags,
    dailyLettersRead: world.dailyLettersRead.includes(world.day)
      ? world.dailyLettersRead
      : [...world.dailyLettersRead, world.day],
  };
  const remainingUnread = VILLAGE_LETTERS.some(
    (l) => l.isUnlocked(provisionalWorld) && !isLetterReadInState(l.id, nextSideFlags, provisionalWorld),
  );
  return {
    ...provisionalWorld,
    mailboxUnread: remainingUnread ? world.mailboxUnread : false,
  };
}

export interface PostalActionResult {
  ok: boolean;
  nextWorld: WorldState;
  stampEarned?: VillageStampDef;
  memoryUnlockedTitle?: string;
  toast: string;
}

export function replyToLetterAction(
  world: WorldState,
  letterId: string,
  replyId: string,
): PostalActionResult {
  const def = VILLAGE_LETTERS.find((l) => l.id === letterId);
  if (!def || !def.isUnlocked(world)) {
    return {
      ok: false,
      nextWorld: world,
      toast: 'That letter has not arrived yet.',
    };
  }
  const sf = world.sideFlags ?? {};
  if (sf[letterRepliedKey(letterId)]) {
    return {
      ok: false,
      nextWorld: world,
      toast: 'You already mailed a postcard reply for this letter.',
    };
  }
  const reply = def.replies.find((r) => r.id === replyId);
  if (!reply) {
    return {
      ok: false,
      nextWorld: world,
      toast: 'Choose a postcard reply first.',
    };
  }

  const stampDef = VILLAGE_STAMPS.find((s) => s.id === def.stampId)!;
  const alreadyHadStamp = sf[stampFlagKey(stampDef.id)] === true;
  const nextReplyCount = Number(sf[MAIL_REPLY_COUNT_KEY] ?? 0) + 1;

  const nextSideFlags: Record<string, boolean | number | string> = {
    ...sf,
    [letterReadKey(letterId)]: true,
    [letterRepliedKey(letterId)]: replyId,
    [stampFlagKey(stampDef.id)]: true,
    [MAIL_REPLY_COUNT_KEY]: nextReplyCount,
  };

  const warmth = applyPostcardWarmthAndMemory(
    world,
    def.senderId,
    `ev_mail_reply_${letterId}`,
    'reply',
  );

  let nextMemories = world.memories;
  let nextChronicle = world.chronicle;
  let memoryUnlockedTitle: string | undefined;
  const phase = getTimePhase(world.minuteOfDay);

  if (nextReplyCount === 1) {
    const mRes = appendMemoryIfMissing({ memories: nextMemories, chronicle: nextChronicle }, {
      id: 'mem_first_postcard_reply',
      day: world.day,
      phase,
      title: 'Stamped Postcards on Willow Lane',
      summary:
        'Answered a neighbor’s letter from Willow Mailbox and tucked my very first commemorative village stamp into the folio.',
      residentId: def.senderId,
    });
    nextMemories = mRes.nextMemories;
    nextChronicle = mRes.nextChronicle;
    memoryUnlockedTitle = mRes.unlockedTitle;
  }

  const tempForStampCount: WorldState = { ...world, sideFlags: nextSideFlags };
  const totalStampsNow = countCollectedStamps(tempForStampCount);
  if (totalStampsNow >= 6) {
    const mRes = appendMemoryIfMissing({ memories: nextMemories, chronicle: nextChronicle }, {
      id: 'mem_stamp_collector_half',
      day: world.day,
      phase,
      title: 'Halfway Through the Village Folio',
      summary:
        'Six distinct neighborhood postmarks now line my keepsake stamp album, each carried across the lane by hand.',
    });
    nextMemories = mRes.nextMemories;
    nextChronicle = mRes.nextChronicle;
    memoryUnlockedTitle = memoryUnlockedTitle ?? mRes.unlockedTitle;
  }
  if (totalStampsNow >= VILLAGE_STAMPS.length) {
    const mRes = appendMemoryIfMissing({ memories: nextMemories, chronicle: nextChronicle }, {
      id: 'mem_stamp_collector_all',
      day: world.day,
      phase,
      title: 'Every Postmark in Little Somewhere',
      summary:
        'Collected all twelve village stamps through letters, replies, and morning cards shared with every neighbor.',
    });
    nextMemories = mRes.nextMemories;
    nextChronicle = mRes.nextChronicle;
    memoryUnlockedTitle = memoryUnlockedTitle ?? mRes.unlockedTitle;
  }

  const provisionalWorld: WorldState = {
    ...world,
    sideFlags: nextSideFlags,
    dailyLettersRead: world.dailyLettersRead.includes(world.day)
      ? world.dailyLettersRead
      : [...world.dailyLettersRead, world.day],
  };
  const remainingUnread = VILLAGE_LETTERS.some(
    (l) => l.isUnlocked(provisionalWorld) && !isLetterReadInState(l.id, nextSideFlags, provisionalWorld),
  );

  const nextWorld: WorldState = {
    ...provisionalWorld,
    minuteOfDay: Math.min(DAY_END_MINUTE, world.minuteOfDay + 6),
    mailboxUnread: remainingUnread ? world.mailboxUnread : false,
    residents: warmth.residents,
    playerRelations: warmth.playerRelations,
    npcMemories: warmth.npcMemories,
    memories: nextMemories,
    chronicle: nextChronicle,
  };

  return {
    ok: true,
    nextWorld,
    stampEarned: alreadyHadStamp ? undefined : stampDef,
    memoryUnlockedTitle,
    toast: alreadyHadStamp
      ? reply.residentReaction
      : `${reply.residentReaction} Stamp earned: ${stampDef.title}.`,
  };
}

export function sendGreetingPostcardAction(
  world: WorldState,
  residentId: ResidentId,
  motifId: PostcardMotifId,
): PostalActionResult {
  if (!world.residents[residentId]?.met) {
    return {
      ok: false,
      nextWorld: world,
      toast: 'Introduce yourself in person before sending a postcard.',
    };
  }
  const motif = POSTCARD_MOTIFS.find((m) => m.id === motifId);
  if (!motif) {
    return {
      ok: false,
      nextWorld: world,
      toast: 'Pick a postcard illustration first.',
    };
  }
  const sf = world.sideFlags ?? {};
  const lastDay = Number(sf[outboxLastDayKey(residentId)] ?? 0);
  if (lastDay >= world.day) {
    return {
      ok: false,
      nextWorld: world,
      toast: `You already mailed a postcard to ${RESIDENTS[residentId].name} today.`,
    };
  }

  const stampId = RESIDENT_STAMP_BY_ID[residentId];
  const stampDef = VILLAGE_STAMPS.find((s) => s.id === stampId)!;
  const alreadyHadStamp = sf[stampFlagKey(stampDef.id)] === true;
  const nextOutboxCount = Number(sf[MAIL_OUTBOX_COUNT_KEY] ?? 0) + 1;

  const nextSideFlags: Record<string, boolean | number | string> = {
    ...sf,
    [outboxLastDayKey(residentId)]: world.day,
    [MAIL_OUTBOX_COUNT_KEY]: nextOutboxCount,
    [stampFlagKey(stampDef.id)]: true,
  };

  const warmth = applyPostcardWarmthAndMemory(
    world,
    residentId,
    `ev_mail_outbox_${residentId}_${world.day}`,
    'greeting',
  );

  let nextMemories = world.memories;
  let nextChronicle = world.chronicle;
  let memoryUnlockedTitle: string | undefined;
  const phase = getTimePhase(world.minuteOfDay);

  if (nextOutboxCount === 1 && Number(sf[MAIL_REPLY_COUNT_KEY] ?? 0) === 0) {
    const mRes = appendMemoryIfMissing({ memories: nextMemories, chronicle: nextChronicle }, {
      id: 'mem_first_postcard_reply',
      day: world.day,
      phase,
      title: 'Stamped Postcards on Willow Lane',
      summary:
        'Sent a warm neighborhood postcard from Willow Mailbox and tucked my very first commemorative village stamp into the folio.',
      residentId,
    });
    nextMemories = mRes.nextMemories;
    nextChronicle = mRes.nextChronicle;
    memoryUnlockedTitle = mRes.unlockedTitle;
  }

  const totalStampsNow = countCollectedStamps({ ...world, sideFlags: nextSideFlags });
  if (totalStampsNow >= 6) {
    const mRes = appendMemoryIfMissing({ memories: nextMemories, chronicle: nextChronicle }, {
      id: 'mem_stamp_collector_half',
      day: world.day,
      phase,
      title: 'Halfway Through the Village Folio',
      summary:
        'Six distinct neighborhood postmarks now line my keepsake stamp album, each carried across the lane by hand.',
    });
    nextMemories = mRes.nextMemories;
    nextChronicle = mRes.nextChronicle;
    memoryUnlockedTitle = memoryUnlockedTitle ?? mRes.unlockedTitle;
  }
  if (totalStampsNow >= VILLAGE_STAMPS.length) {
    const mRes = appendMemoryIfMissing({ memories: nextMemories, chronicle: nextChronicle }, {
      id: 'mem_stamp_collector_all',
      day: world.day,
      phase,
      title: 'Every Postmark in Little Somewhere',
      summary:
        'Collected all twelve village stamps through letters, replies, and morning cards shared with every neighbor.',
    });
    nextMemories = mRes.nextMemories;
    nextChronicle = mRes.nextChronicle;
    memoryUnlockedTitle = memoryUnlockedTitle ?? mRes.unlockedTitle;
  }

  const nextWorld: WorldState = {
    ...world,
    minuteOfDay: Math.min(DAY_END_MINUTE, world.minuteOfDay + 6),
    residents: warmth.residents,
    playerRelations: warmth.playerRelations,
    npcMemories: warmth.npcMemories,
    memories: nextMemories,
    chronicle: nextChronicle,
    sideFlags: nextSideFlags,
  };

  return {
    ok: true,
    nextWorld,
    stampEarned: alreadyHadStamp ? undefined : stampDef,
    memoryUnlockedTitle,
    toast: alreadyHadStamp
      ? `Mailed a ${motif.title} card to ${RESIDENTS[residentId].name}.`
      : `Mailed a ${motif.title} card to ${RESIDENTS[residentId].name} and collected the ${stampDef.title} stamp!`,
  };
}
