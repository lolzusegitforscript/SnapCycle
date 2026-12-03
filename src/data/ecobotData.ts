import type {
  GuideItem,
  MaterialInfo,
  MaterialKey,
  RankTier,
  RewardTier,
} from '../types/ecobot';

export const MODEL_URL = 'https://teachablemachine.withgoogle.com/models/BarAg_g9A/';
export const CONFIDENCE_THRESHOLD = 0.7;
export const DAILY_GOAL = 5;

export const MATERIALS: Record<MaterialKey, MaterialInfo> = {
  paper: {
    key: 'paper',
    name: 'Paper',
    binLabel: 'Blue / Paper Recycling',
    color: '#4fd2ff',
    goesIn: [
      'Newspaper, magazines, and office paper',
      'Flattened cardboard boxes and cereal cartons',
      'Clean paper bags and envelopes',
    ],
    keepOut: [
      'Greasy pizza boxes and food-soaked paper',
      'Used tissues, paper towels, and napkins',
      'Wax-coated or foil-lined paper',
    ],
    tips: [
      'Keep it dry. Wet paper fibers cannot be recycled.',
      'Flatten boxes and peel off plastic tape or envelope windows.',
    ],
  },
  plastic: {
    key: 'plastic',
    name: 'Plastic',
    binLabel: 'Orange / Plastic Recycling',
    color: '#ffc86b',
    goesIn: [
      'Rinsed drink bottles and food tubs',
      'Milk jugs and detergent bottles',
      'Rigid plastic trays where accepted locally',
    ],
    keepOut: [
      'Loose plastic bags, cling wrap, and film',
      'Polystyrene foam takeaway containers',
      'Containers with leftover food or liquid',
    ],
    tips: [
      'Empty and rinse it quickly before binning.',
      'Check the resin code in the triangle against your council list.',
    ],
  },
  leaf: {
    key: 'leaf',
    name: 'Leaf',
    binLabel: 'Compost / Green Waste',
    color: '#ff6fd8',
    goesIn: [
      'Fallen leaves and fresh grass clippings',
      'Garden plant trimmings and twigs',
      'Raw fruit and vegetable kitchen scraps',
    ],
    keepOut: [
      'Plastic bags, including "compostable" bags unless certified locally',
      'Diseased plants or weed seeds',
      'Cooked food, dairy, and meat scraps',
    ],
    tips: [
      'Leaves belong in compost or green waste, not dry recycling.',
      'Dry leaves also work well as natural garden mulch.',
    ],
  },
  metal: {
    key: 'metal',
    name: 'Metal',
    binLabel: 'Metal / Can Recycling',
    color: '#9a7dff',
    goesIn: [
      'Rinsed aluminum drink cans and food tins',
      'Clean aluminum foil balled to fist size',
      'Clean metal jar lids and bottle caps',
    ],
    keepOut: [
      'Pressurized aerosols that are not completely empty',
      'Household batteries and power banks',
      'Paint tins with wet paint remaining inside',
    ],
    tips: [
      'Rinse cans out. Paper labels can stay on.',
      'Never crush or puncture an aerosol canister.',
    ],
  },
};

export const MATERIAL_ORDER: MaterialKey[] = ['paper', 'plastic', 'leaf', 'metal'];

export function getMaterialKey(className: string): MaterialKey | null {
  const normalized = className.toLowerCase();
  if (normalized.includes('plast')) return 'plastic';
  if (normalized.includes('organ') || normalized.includes('leaf') || normalized.includes('bio') || normalized.includes('compost')) return 'leaf';
  if (normalized.includes('metal') || normalized.includes('can') || normalized.includes('tin') || normalized.includes('alu')) return 'metal';
  if (normalized.includes('paper') || normalized.includes('card')) return 'paper';
  return MATERIAL_ORDER.find((key) => normalized.includes(key)) ?? null;
}

export const GUIDE_ITEMS: GuideItem[] = [
  { item: 'Pizza box', verdict: 'Paper (clean lid only)', category: 'paper', note: 'Recycle the clean top lid. Greasy bottoms belong in compost or trash.' },
  { item: 'Cardboard box', verdict: 'Paper', category: 'paper', note: 'Flatten it flat and peel off loose packing tape.' },
  { item: 'Newspaper & magazines', verdict: 'Paper', category: 'paper', note: 'Keep dry and bundle flat.' },
  { item: 'Egg carton (cardboard)', verdict: 'Paper', category: 'paper', note: 'Clean molded pulp cartons can be recycled or composted.' },
  { item: 'Paper bag', verdict: 'Paper', category: 'paper', note: 'Clean kraft bags go in paper recycling; remove rope handles if synthetic.' },
  { item: 'Tetra Pak / drink carton', verdict: 'Check council', category: 'special', note: 'Rinsed cartons are accepted in many cities, though some separate them from regular paper.' },
  { item: 'Thermal receipt', verdict: 'Trash', category: 'special', note: 'Most receipts are coated in BPA/BPS thermal paper and cannot be recycled.' },
  { item: 'Used tissue or napkin', verdict: 'Compost or trash', category: 'leaf', note: 'Fibers are too short for paper recycling. Compost if unsoiled by grease or chemicals.' },
  { item: 'Paper coffee cup', verdict: 'Usually trash', category: 'special', note: 'Most paper cups have a thin plastic inner lining that blocks paper pulping.' },
  { item: 'Plastic water bottle', verdict: 'Plastic', category: 'plastic', note: 'Empty, rinse, and replace the cap if your city accepts caps attached.' },
  { item: 'Yogurt tub', verdict: 'Plastic', category: 'plastic', note: 'Rinse clean and peel off foil lids first.' },
  { item: 'Shampoo & detergent bottle', verdict: 'Plastic', category: 'plastic', note: 'Rinse out soap residue so it does not contaminate paper nearby.' },
  { item: 'Takeaway container (rigid)', verdict: 'Plastic', category: 'plastic', note: 'Only recycle if rinsed clean and rigid. Black plastic or foam usually goes to trash.' },
  { item: 'Bubble tea cup', verdict: 'Plastic (check locally)', category: 'plastic', note: 'Rinse out pearls/liquid, remove the sealed film top, and recycle the rigid cup if numbered #1 or #5.' },
  { item: 'Plastic grocery bag', verdict: 'Store drop-off', category: 'special', note: 'Never put soft bags in curbside bins; they jam sorting machines. Return to supermarket drop-off.' },
  { item: 'Bubble wrap', verdict: 'Store drop-off', category: 'special', note: 'Treat like plastic film. Reuse for parcels or drop off with soft plastics.' },
  { item: 'Styrofoam / foam tray', verdict: 'Trash', category: 'special', note: 'Expanded polystyrene is rarely accepted in household recycling.' },
  { item: 'Plastic cutlery & straws', verdict: 'Trash', category: 'special', note: 'Too small for optical sorters to capture reliably.' },
  { item: 'Soda & beer can', verdict: 'Metal', category: 'metal', note: 'Rinse quickly. Crushing is optional depending on your city.' },
  { item: 'Tin food can', verdict: 'Metal', category: 'metal', note: 'Rinse out food; paper labels burn off cleanly during smelting.' },
  { item: 'Aluminum foil', verdict: 'Metal', category: 'metal', note: 'Wipe clean and scrunch into a ball at least fist-sized so it is not lost.' },
  { item: 'Metal jar lid', verdict: 'Metal', category: 'metal', note: 'Rinse clean and recycle separately or loosely placed inside a steel tin.' },
  { item: 'Aerosol spray can', verdict: 'Metal (if empty)', category: 'metal', note: 'Only recycle when completely empty. Never puncture or flatten.' },
  { item: 'Fallen leaves', verdict: 'Leaf (compost)', category: 'leaf', note: 'Great carbon-rich material for home compost or green-waste collection.' },
  { item: 'Grass clippings', verdict: 'Leaf (compost)', category: 'leaf', note: 'Mix with dry leaves in compost or place in green-waste bins.' },
  { item: 'Fruit & vegetable peels', verdict: 'Leaf (compost)', category: 'leaf', note: 'Ideal for compost bins; keep meat, bones, and dairy out.' },
  { item: 'Coffee grounds & tea leaves', verdict: 'Leaf (compost)', category: 'leaf', note: 'Compost directly; remove synthetic nylon tea bags first.' },
  { item: 'Glass jar & bottle', verdict: 'Glass bank', category: 'special', note: 'SnapCycle does not scan glass yet. Rinse and bring to a bottle bank or glass bin.' },
  { item: 'Cooking oil', verdict: 'Drop-off / sealed trash', category: 'special', note: 'Never pour down drains. Collect in a sealed bottle for biodiesel or council drop-off.' },
  { item: 'Household battery', verdict: 'Hazardous drop-off', category: 'special', note: 'Never bin batteries—they cause fires in collection trucks. Use store e-waste drop-offs.' },
  { item: 'Light bulb / LED', verdict: 'Hazardous drop-off', category: 'special', note: 'Use hardware store or council recycling points, especially for CFLs.' },
  { item: 'Old phone & cables', verdict: 'E-waste drop-off', category: 'special', note: 'Recycle at electronics retailers or municipal e-waste drives.' },
];

export const RANKS: RankTier[] = [
  { name: 'Stardust', minPoints: 0 },
  { name: 'Comet', minPoints: 10 },
  { name: 'Planet', minPoints: 50 },
  { name: 'Star', minPoints: 150 },
  { name: 'Nebula', minPoints: 400 },
  { name: 'Galaxy', minPoints: 1000 },
];

export const REWARD_LADDER: RewardTier[] = [
  { name: 'RM 1', pointsRequired: 1000 },
  { name: 'RM 5', pointsRequired: 5000 },
  { name: 'RM 10', pointsRequired: 10000 },
  { name: 'RM 25', pointsRequired: 25000 },
  { name: 'RM 50', pointsRequired: 50000 },
  { name: '1,000 Robux', pointsRequired: 50000 },
];

export function getRankIndex(points: number): number {
  return RANKS.reduce((best, tier, idx) => (points >= tier.minPoints ? idx : best), 0);
}
