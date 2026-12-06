export interface PuzzleCategorySeed {
  id: string;
  title: string;
  words: string[];
}

export interface PuzzleSeed {
  slug: string;
  title: string;
  pack: string;
  difficulty: 'easy' | 'medium' | 'hard';
  foundation_slots: number;
  tableau_columns: number;
  move_limit: number;
  categories: PuzzleCategorySeed[];
}

export const PUZZLE_SEEDS: PuzzleSeed[] = [
  {
    slug: 'morning-routine',
    title: 'Morning Routine',
    pack: 'Everyday Essentials',
    difficulty: 'easy',
    foundation_slots: 4,
    tableau_columns: 4,
    move_limit: 40,
    categories: [
      { id: 'coffee-shop', title: 'Coffee Shop', words: ['ESPRESSO', 'LATTE', 'BARISTA', 'CROISSANT'] },
      { id: 'bathroom', title: 'Bathroom', words: ['TOOTHBRUSH', 'TOWEL', 'SHAMPOO', 'MIRROR'] },
      { id: 'weather', title: 'Weather', words: ['DRIZZLE', 'SUNSHINE', 'BREEZE', 'HUMIDITY'] },
      { id: 'footwear', title: 'Footwear', words: ['SNEAKERS', 'BOOTS', 'SANDALS', 'SLIPPERS'] },
    ],
  },
  {
    slug: 'out-in-space',
    title: 'Out in Space',
    pack: 'Nature & Science',
    difficulty: 'easy',
    foundation_slots: 4,
    tableau_columns: 4,
    move_limit: 40,
    categories: [
      { id: 'planets', title: 'Planets', words: ['MERCURY', 'VENUS', 'SATURN', 'NEPTUNE'] },
      { id: 'citrus-fruits', title: 'Citrus Fruits', words: ['LEMON', 'LIME', 'ORANGE', 'GRAPEFRUIT'] },
      { id: 'chess-pieces', title: 'Chess Pieces', words: ['KNIGHT', 'BISHOP', 'ROOK', 'PAWN'] },
      { id: 'trees', title: 'Trees', words: ['OAK', 'MAPLE', 'BIRCH', 'PINE'] },
    ],
  },
  {
    slug: 'weekend-kitchen',
    title: 'Weekend Kitchen',
    pack: 'Everyday Essentials',
    difficulty: 'easy',
    foundation_slots: 4,
    tableau_columns: 4,
    move_limit: 40,
    categories: [
      { id: 'cookware', title: 'Cookware', words: ['SKILLET', 'SPATULA', 'COLANDER', 'SAUCEPAN'] },
      { id: 'herbs-spices', title: 'Herbs & Spices', words: ['BASIL', 'OREGANO', 'CINNAMON', 'PAPRIKA'] },
      { id: 'instruments', title: 'Instruments', words: ['CELLO', 'TRUMPET', 'HARP', 'BANJO'] },
      { id: 'colors', title: 'Colors', words: ['CRIMSON', 'INDIGO', 'EMERALD', 'AMBER'] },
    ],
  },
  {
    slug: 'wild-expedition',
    title: 'Wild Expedition',
    pack: 'Nature & Science',
    difficulty: 'easy',
    foundation_slots: 4,
    tableau_columns: 4,
    move_limit: 40,
    categories: [
      { id: 'ocean-life', title: 'Ocean Life', words: ['DOLPHIN', 'OCTOPUS', 'SEAHORSE', 'JELLYFISH'] },
      { id: 'camping-gear', title: 'Camping Gear', words: ['TENT', 'LANTERN', 'COMPASS', 'SLEEPING BAG'] },
      { id: 'gems', title: 'Gemstones', words: ['RUBY', 'SAPPHIRE', 'OPAL', 'TOPAZ'] },
      { id: 'hand-tools', title: 'Hand Tools', words: ['HAMMER', 'WRENCH', 'CHISEL', 'PLIERS'] },
    ],
  },
  {
    slug: 'city-culture',
    title: 'City & Culture',
    pack: 'Culture & Mind',
    difficulty: 'medium',
    foundation_slots: 4,
    tableau_columns: 5,
    move_limit: 48,
    categories: [
      { id: 'architecture', title: 'Architecture', words: ['ARCHWAY', 'BALCONY', 'PILLAR', 'DOME'] },
      { id: 'dance-styles', title: 'Dance Styles', words: ['TANGO', 'SALSA', 'WALTZ', 'BALLET'] },
      { id: 'pasta-shapes', title: 'Pasta Shapes', words: ['PENNE', 'FUSILLI', 'RAVIOLI', 'RIGATONI'] },
      { id: 'office-supplies', title: 'Office Supplies', words: ['STAPLER', 'CLIPBOARD', 'HIGHLIGHTER', 'BINDER'] },
      { id: 'reptiles', title: 'Reptiles', words: ['IGUANA', 'GECKO', 'CHAMELEON', 'TORTOISE'] },
    ],
  },
  {
    slug: 'science-lab',
    title: 'Science Lab',
    pack: 'Nature & Science',
    difficulty: 'medium',
    foundation_slots: 4,
    tableau_columns: 5,
    move_limit: 48,
    categories: [
      { id: 'elements', title: 'Elements', words: ['HELIUM', 'CARBON', 'TITANIUM', 'NEON'] },
      { id: 'lab-gear', title: 'Lab Equipment', words: ['BEAKER', 'PIPETTE', 'MICROSCOPE', 'CENTRIFUGE'] },
      { id: 'fabrics', title: 'Fabrics', words: ['VELVET', 'LINEN', 'DENIM', 'CASHMERE'] },
      { id: 'card-games', title: 'Card Games', words: ['POKER', 'BRIDGE', 'RUMMY', 'CRIBBAGE'] },
      { id: 'mountains', title: 'Mountains', words: ['EVEREST', 'KILIMANJARO', 'MATTERHORN', 'FUJI'] },
    ],
  },
  {
    slug: 'screen-and-stage',
    title: 'Screen & Stage',
    pack: 'Culture & Mind',
    difficulty: 'medium',
    foundation_slots: 4,
    tableau_columns: 5,
    move_limit: 48,
    categories: [
      { id: 'cinema', title: 'Cinema', words: ['PROJECTOR', 'TRAILER', 'SEQUEL', 'DIRECTOR'] },
      { id: 'dog-breeds', title: 'Dog Breeds', words: ['BEAGLE', 'COLLIE', 'POODLE', 'GREYHOUND'] },
      { id: 'berries', title: 'Berries', words: ['BLUEBERRY', 'RASPBERRY', 'CRANBERRY', 'BLACKBERRY'] },
      { id: 'currencies', title: 'Currencies', words: ['YEN', 'EURO', 'PESO', 'FRANC'] },
      { id: 'winter-sports', title: 'Winter Sports', words: ['SKIING', 'CURLING', 'LUGE', 'BIATHLON'] },
    ],
  },
  {
    slug: 'world-traveler',
    title: 'World Traveler',
    pack: 'Culture & Mind',
    difficulty: 'medium',
    foundation_slots: 4,
    tableau_columns: 5,
    move_limit: 48,
    categories: [
      { id: 'capitals', title: 'Capital Cities', words: ['TOKYO', 'LISBON', 'OTTAWA', 'NAIROBI'] },
      { id: 'baking', title: 'Baking', words: ['YEAST', 'WHISK', 'DOUGH', 'FROSTING'] },
      { id: 'birds', title: 'Birds', words: ['FALCON', 'PELICAN', 'FLAMINGO', 'SPARROW'] },
      { id: 'geometry', title: 'Geometry', words: ['HEXAGON', 'RHOMBUS', 'CYLINDER', 'PRISM'] },
      { id: 'storms', title: 'Storms', words: ['CYCLONE', 'BLIZZARD', 'MONSOON', 'TORNADO'] },
    ],
  },
  {
    slug: 'grand-master',
    title: 'Grand Master',
    pack: 'Brain Teasers',
    difficulty: 'hard',
    foundation_slots: 3,
    tableau_columns: 5,
    move_limit: 55,
    categories: [
      { id: 'mythology', title: 'Mythology', words: ['ZEUS', 'ATHENA', 'POSEIDON', 'APOLLO'] },
      { id: 'programming', title: 'Programming', words: ['COMPILER', 'RECURSION', 'VARIABLE', 'ALGORITHM'] },
      { id: 'desserts', title: 'Desserts', words: ['TIRAMISU', 'GELATO', 'MACARON', 'CHEESECAKE'] },
      { id: 'astronomy', title: 'Astronomy', words: ['NEBULA', 'QUASAR', 'SUPERNOVA', 'PULSAR'] },
      { id: 'insects', title: 'Insects', words: ['MANTIS', 'FIREFLY', 'DRAGONFLY', 'BEETLE'] },
      { id: 'ships', title: 'Sailing Ships', words: ['GALLEON', 'FRIGATE', 'CATAMARAN', 'SCHOONER'] },
    ],
  },
  {
    slug: 'wordsmiths-vault',
    title: "Wordsmith's Vault",
    pack: 'Brain Teasers',
    difficulty: 'hard',
    foundation_slots: 3,
    tableau_columns: 5,
    move_limit: 55,
    categories: [
      { id: 'literature', title: 'Literature', words: ['SATIRE', 'MEMOIR', 'TRAGEDY', 'SONNET'] },
      { id: 'cheeses', title: 'Cheeses', words: ['CHEDDAR', 'BRIE', 'GOUDA', 'PARMESAN'] },
      { id: 'car-parts', title: 'Car Parts', words: ['RADIATOR', 'ALTERNATOR', 'MUFFLER', 'CLUTCH'] },
      { id: 'musical-terms', title: 'Musical Terms', words: ['CRESCENDO', 'STACCATO', 'TEMPO', 'HARMONY'] },
      { id: 'flowers', title: 'Flowers', words: ['ORCHID', 'LAVENDER', 'MARIGOLD', 'DAHLIA'] },
      { id: 'martial-arts', title: 'Martial Arts', words: ['JUDO', 'AIKIDO', 'TAEKWONDO', 'KARATE'] },
    ],
  },
  {
    slug: 'brain-teaser',
    title: 'Brain Teaser',
    pack: 'Brain Teasers',
    difficulty: 'hard',
    foundation_slots: 3,
    tableau_columns: 5,
    move_limit: 55,
    categories: [
      { id: 'things-with-keys', title: 'Things With Keys', words: ['PIANO', 'KEYBOARD', 'PADLOCK', 'ACCORDION'] },
      { id: 'units-of-time', title: 'Units of Time', words: ['FORTNIGHT', 'CENTURY', 'DECADE', 'MILLENNIUM'] },
      { id: 'volcanoes', title: 'Volcanic Terms', words: ['MAGMA', 'CRATER', 'LAVA', 'CALDERA'] },
      { id: 'coffee-drinks', title: 'Coffee Drinks', words: ['MACCHIATO', 'AMERICANO', 'CAPPUCCINO', 'MOCHA'] },
      { id: 'board-games', title: 'Board Games', words: ['SCRABBLE', 'MONOPOLY', 'CHECKERS', 'BACKGAMMON'] },
      { id: 'punctuation', title: 'Punctuation', words: ['SEMICOLON', 'APOSTROPHE', 'HYPHEN', 'ELLIPSIS'] },
    ],
  },
  {
    slug: 'midnight-puzzle',
    title: 'Midnight Puzzle',
    pack: 'Brain Teasers',
    difficulty: 'hard',
    foundation_slots: 3,
    tableau_columns: 5,
    move_limit: 55,
    categories: [
      { id: 'constellations', title: 'Constellations', words: ['ORION', 'CASSIOPEIA', 'ANDROMEDA', 'URSA MAJOR'] },
      { id: 'woodworking', title: 'Woodworking', words: ['LATHE', 'SANDPAPER', 'SAWDUST', 'VARNISH'] },
      { id: 'spicy-peppers', title: 'Chili Peppers', words: ['JALAPENO', 'HABANERO', 'CAYENNE', 'SERRANO'] },
      { id: 'olympic-events', title: 'Olympic Events', words: ['JAVELIN', 'DECATHLON', 'FENCING', 'ROWING'] },
      { id: 'phobias', title: 'Phobias', words: ['CLAUSTROPHOBIA', 'ARACHNOPHOBIA', 'ACROPHOBIA', 'AGORAPHOBIA'] },
      { id: 'rivers', title: 'Great Rivers', words: ['AMAZON', 'DANUBE', 'NILE', 'MEKONG'] },
    ],
  },
];
