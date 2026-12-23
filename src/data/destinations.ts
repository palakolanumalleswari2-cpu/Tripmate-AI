import heroTropicalSunset from '../assets/images/hero_tropical_sunset_1797954172473.jpg';
import heroAmalfiCoast from '../assets/images/hero_amalfi_coast_1797931867502.jpg';
import destKyotoTemple from '../assets/images/dest_kyoto_temple_1797931865429.jpg';
import destSantoriniCaldera from '../assets/images/dest_santorini_caldera_1797931868261.jpg';
import destSwissAlps from '../assets/images/dest_swiss_alps_1797931868707.jpg';
import destBaliUbud from '../assets/images/dest_bali_ubud_1797931867992.jpg';
import histTajMahal from '../assets/images/hist_taj_mahal_1797954173486.jpg';
import histColosseumRome from '../assets/images/hist_colosseum_rome_1797954173445.jpg';
import natBanffMoraine from '../assets/images/nat_banff_moraine_1797954173976.jpg';
import natIcelandWaterfall from '../assets/images/nat_iceland_waterfall_1797954174009.jpg';
import inspParisSeine from '../assets/images/insp_paris_seine_1797954174939.jpg';
import repHotelExterior from '../assets/images/rep_hotel_exterior_1797956056219.jpg';
import repHotelRoom from '../assets/images/rep_hotel_room_1797956056860.jpg';
import repHotelPool from '../assets/images/rep_hotel_pool_1797956057221.jpg';
import repHotelHeritage from '../assets/images/rep_hotel_heritage_1797956055758.jpg';

export interface FeaturedDestination {
  id: string;
  name: string;
  country: string;
  region: string;
  category: 'Coastal' | 'Culture' | 'Nature' | 'Heritage';
  duration: string;
  suggestedBudget: number;
  image: string;
  tagline: string;
  description: string;
  bestTime: string;
  highlights: string[];
  preferences: string;
  interests: string[];
}

export interface ShowcasePlace {
  name: string;
  destination: string;
  country: string;
  kind: 'historical' | 'natural';
  category: string;
  image: string;
  location: string;
  description: string;
  historical_background: string;
  why_famous: string;
  visitor_experience: string;
  best_time_to_visit: string;
  visit_duration: string;
  entry_fee_info: string;
  source_url: string;
}

export const HERO_BANNER_IMAGE = heroTropicalSunset;

export const REPRESENTATIVE_HOTEL_IMAGES: { src: string; label: string }[] = [
  { src: repHotelExterior, label: 'Representative hotel exterior' },
  { src: repHotelRoom, label: 'Representative hotel suite' },
  { src: repHotelPool, label: 'Representative pool & courtyard' },
  { src: repHotelHeritage, label: 'Representative heritage stay' },
];

export function getRepresentativeHotelImage(index: number, category = ''): { src: string; label: string } {
  const lower = category.toLowerCase();
  if (/(heritage|palace|haveli|ryokan|historic|boutique)/.test(lower) && index % 4 === 0) {
    return REPRESENTATIVE_HOTEL_IMAGES[3];
  }
  if (/(resort|villa|beach|spa)/.test(lower) && index % 3 === 0) {
    return REPRESENTATIVE_HOTEL_IMAGES[2];
  }
  return REPRESENTATIVE_HOTEL_IMAGES[Math.abs(index) % REPRESENTATIVE_HOTEL_IMAGES.length];
}

export function getRepresentativePlaceFallback(kind: 'historical' | 'natural', category = ''): string {
  const lower = category.toLowerCase();
  if (kind === 'historical') {
    if (/(temple|shrine|pagoda)/.test(lower)) return destKyotoTemple;
    if (/(fort|palace|mausoleum|monument)/.test(lower)) return histTajMahal;
    return histColosseumRome;
  }
  if (/(beach|coast|bay|island)/.test(lower)) return heroAmalfiCoast;
  if (/(waterfall|falls|cascade)/.test(lower)) return natIcelandWaterfall;
  if (/(forest|terrace|garden|valley)/.test(lower)) return destBaliUbud;
  return natBanffMoraine;
}

export const POPULAR_DESTINATIONS: FeaturedDestination[] = [
  {
    id: 'amalfi',
    name: 'Amalfi Coast, Italy',
    country: 'Italy',
    region: 'Campania',
    category: 'Coastal',
    duration: '5 days',
    suggestedBudget: 3400,
    image: heroAmalfiCoast,
    tagline: 'Pastel cliffside villages above sparkling Mediterranean coves.',
    description:
      'Drive the dramatic coastal road from Positano to Ravello, sail past sea cliffs, and linger over lemon groves and fresh seafood overlooking the Tyrrhenian Sea.',
    bestTime: 'May to September',
    highlights: ['Positano cliff walk', 'Villa Cimbrone gardens in Ravello', 'Boat day along Amalfi coves'],
    preferences: 'Coastal views, Italian seafood, scenic boat trips, relaxed sunsets',
    interests: ['Beaches', 'Food', 'Photography', 'Relaxation'],
  },
  {
    id: 'kyoto',
    name: 'Kyoto, Japan',
    country: 'Japan',
    region: 'Kansai',
    category: 'Culture',
    duration: '5 days',
    suggestedBudget: 3200,
    image: destKyotoTemple,
    tagline: 'Timber pagodas, moss gardens, and lantern-lit tea streets.',
    description:
      'Experience centuries of living heritage across historic wooden temples, bamboo groves, traditional machiya townhouses, and intimate kaiseki and market dining.',
    bestTime: 'March–May or October–November',
    highlights: ['Higashiyama & Yasaka Pagoda', 'Fushimi Inari early morning walk', 'Nishiki Market street food'],
    preferences: 'Historic temples, tea ceremonies, quiet gardens, local cuisine',
    interests: ['History', 'Culture', 'Food', 'Photography'],
  },
  {
    id: 'santorini',
    name: 'Santorini, Greece',
    country: 'Greece',
    region: 'Cyclades',
    category: 'Coastal',
    duration: '4 days',
    suggestedBudget: 2900,
    image: destSantoriniCaldera,
    tagline: 'Whitewashed terraces perched above a deep cobalt caldera.',
    description:
      'Wander bougainvillea-lined cliff lanes between Fira and Oia, visit ancient Akrotiri, sample volcanic-soil Assyrtiko wines, and watch golden hour sweep the Aegean.',
    bestTime: 'Late April–June or September–October',
    highlights: ['Fira to Oia caldera trail', 'Akrotiri archaeological site', 'Sunset sail around the caldera'],
    preferences: 'Aegean sunsets, cliffside walks, local vineyards, Mediterranean dining',
    interests: ['Beaches', 'Food', 'Photography', 'Relaxation'],
  },
  {
    id: 'zermatt',
    name: 'Zermatt, Switzerland',
    country: 'Switzerland',
    region: 'Valais Alps',
    category: 'Nature',
    duration: '4 days',
    suggestedBudget: 3900,
    image: destSwissAlps,
    tagline: 'Alpine lakes mirroring iconic snow-dusted peaks.',
    description:
      'Step off the mountain train into a car-free alpine village surrounded by glacial lakes, wildflower ridges, scenic cogwheel railways, and cozy timber chalets.',
    bestTime: 'June–September (hiking) or Dec–March (snow)',
    highlights: ['Riffelsee & Matterhorn reflection', 'Gornergrat scenic railway', 'Five Lakes trail'],
    preferences: 'Alpine lakes, mountain trails, panoramic trains, cozy dining',
    interests: ['Nature', 'Mountains', 'Photography', 'Relaxation'],
  },
  {
    id: 'bali',
    name: 'Ubud, Bali',
    country: 'Indonesia',
    region: 'Central Bali',
    category: 'Nature',
    duration: '5 days',
    suggestedBudget: 1950,
    image: destBaliUbud,
    tagline: 'Emerald rice terraces, tropical valleys, and artisan craft culture.',
    description:
      'Wake to sunrise mist over layered rice paddies, visit water temples, browse woodcarving and silver studios, and unwind with Balinese cuisine and wellness spas.',
    bestTime: 'April to October',
    highlights: ['Tegallalang sunrise terraces', 'Tirta Empul water temple', 'Campuhan Ridge Walk'],
    preferences: 'Lush landscapes, wellness, craft markets, Balinese food',
    interests: ['Nature', 'Culture', 'Food', 'Relaxation'],
  },
  {
    id: 'paris',
    name: 'Paris, France',
    country: 'France',
    region: 'Île-de-France',
    category: 'Heritage',
    duration: '4 days',
    suggestedBudget: 3300,
    image: inspParisSeine,
    tagline: 'Golden twilight walks along the Seine, art, and historic boulevards.',
    description:
      'Explore iconic museums, Gothic cathedrals, leafy Luxembourg Gardens, riverfront bookstalls, and neighborhood bakeries across Paris’s storied Left and Right Banks.',
    bestTime: 'April–June or September–October',
    highlights: ['Seine river promenade at dusk', 'Louvre & Musée d’Orsay', 'Montmartre backstreets'],
    preferences: 'Art museums, riverside walks, bakeries, historic architecture',
    interests: ['History', 'Culture', 'Food', 'Shopping'],
  },
];

export const HISTORICAL_PLACES: ShowcasePlace[] = [
  {
    name: 'Taj Mahal',
    destination: 'Agra, India',
    country: 'India',
    kind: 'historical',
    category: 'UNESCO World Heritage Monument',
    image: histTajMahal,
    location: 'Dharmapuri, Forest Colony, Tajganj, Agra, Uttar Pradesh',
    description:
      'An ivory-white marble mausoleum framed by manicured Mughal gardens and reflecting pools along the Yamuna River.',
    historical_background:
      'Commissioned in the 17th century by Mughal Emperor Shah Jahan in memory of Mumtaz Mahal, the complex was built over more than two decades by thousands of artisans and stonecutters from across South and Central Asia.',
    why_famous:
      'Celebrated worldwide for its symmetrical Mughal architecture, intricate semi-precious stone inlay (pietra dura), and changing hues from soft rose at dawn to luminous pearl in daylight.',
    visitor_experience:
      'Walk down the central Charbagh garden avenue, watch the dome reflect in the water channels, and admire delicate marble carvings up close inside the main terrace.',
    best_time_to_visit: 'Sunrise between October and March (closed Fridays for prayers)',
    visit_duration: '2–3 hours',
    entry_fee_info: 'Separate Indian and foreign visitor tiers apply; verify current rates on the official ASI portal.',
    source_url: 'https://en.wikipedia.org/wiki/Taj_Mahal',
  },
  {
    name: 'The Colosseum',
    destination: 'Rome, Italy',
    country: 'Italy',
    kind: 'historical',
    category: 'Ancient Roman Amphitheatre',
    image: histColosseumRome,
    location: 'Piazza del Colosseo, 1, Rome',
    description:
      'The largest ancient amphitheatre ever built, standing at the heart of historic Rome beside the Roman Forum and Palatine Hill.',
    historical_background:
      'Completed in AD 80 under the Flavian emperors Vespasian and Titus, the travertine and concrete arena once seated tens of thousands of spectators for public spectacles.',
    why_famous:
      'An enduring feat of Roman engineering featuring vaulted corridors, tiered seating, and an intricate underground hypogeum beneath the wooden arena floor.',
    visitor_experience:
      'Climb to the upper tiers for panoramic views of ancient Rome, then combine your walk with the neighbouring Arch of Constantine and Roman Forum ruins.',
    best_time_to_visit: 'Early morning or late afternoon in spring and autumn',
    visit_duration: '1.5–2.5 hours',
    entry_fee_info: 'Timed entry tickets are strongly recommended; confirm pricing on the official Parco Archeologico site.',
    source_url: 'https://en.wikipedia.org/wiki/Colosseum',
  },
  {
    name: 'Higashiyama & Yasaka Pagoda',
    destination: 'Kyoto, Japan',
    country: 'Japan',
    kind: 'historical',
    category: 'Historic Temple District',
    image: destKyotoTemple,
    location: 'Higashiyama Ward, Kyoto',
    description:
      'Preserved stone-paved lanes lined with wooden tea houses, ceramic workshops, and the graceful five-story silhouette of Yasaka Pagoda.',
    historical_background:
      'Forming part of the historic pilgrimage routes between Kiyomizu-dera and Yasaka Shrine, the pagoda (Hōkan-ji Temple) reflects centuries of Kyoto Buddhist craftsmanship.',
    why_famous:
      'One of Japan’s most atmospheric surviving historic streetscapes, especially quiet and photogenic in early morning mist.',
    visitor_experience:
      'Stroll slowly past traditional storefronts, stop for freshly whisked matcha, and continue uphill toward sweeping city views at Kiyomizu-dera.',
    best_time_to_visit: 'Early morning (before 8:30 AM) in spring or autumn foliage',
    visit_duration: '2–3 hours',
    entry_fee_info: 'District lanes are free to walk; temple grounds may have separate entry fees.',
    source_url: 'https://en.wikipedia.org/wiki/Higashiyama-ku,_Kyoto',
  },
];

export const NATURAL_WONDERS: ShowcasePlace[] = [
  {
    name: 'Moraine Lake',
    destination: 'Banff, Canada',
    country: 'Canada',
    kind: 'natural',
    category: 'Glacial Alpine Lake',
    image: natBanffMoraine,
    location: 'Valley of the Ten Peaks, Banff National Park, Alberta',
    description:
      'A brilliant turquoise glacier-fed lake cradled beneath ten rugged peaks of the Canadian Rockies and dense evergreen forests.',
    historical_background:
      'Formed following the retreat of ancient glaciers, its vivid blue hue comes from sunlight refracting off fine glacial rock flour suspended in the cold meltwater.',
    why_famous:
      'Widely regarded as one of North America’s most iconic mountain panoramas, once featured on the Canadian twenty-dollar bill.',
    visitor_experience:
      'Take the short Rockpile Trail for the classic elevated view, paddle across glassy morning waters, or wander the peaceful shoreline path.',
    best_time_to_visit: 'Late June to early October (seasonal shuttle access applies)',
    visit_duration: '2–4 hours',
    entry_fee_info: 'Parks Canada pass and advance shuttle reservations required during peak season.',
    source_url: 'https://en.wikipedia.org/wiki/Moraine_Lake',
  },
  {
    name: 'Seljalandsfoss & South Coast Falls',
    destination: 'Reykjavik, Iceland',
    country: 'Iceland',
    kind: 'natural',
    category: 'Basalt Cliff Waterfall',
    image: natIcelandWaterfall,
    location: 'South Coast, Ring Road, Iceland',
    description:
      'Dramatic plumes of glacial water plunging over sheer, moss-covered basalt sea cliffs framed by green meadows and rising mist.',
    historical_background:
      'Millions of years ago these cliffs marked Iceland’s ancient coastline before post-glacial rebound lifted the land inward from the North Atlantic.',
    why_famous:
      'Offers rare views straight into wild volcanic landscapes where sunlight regularly paints rainbows across the waterfall spray.',
    visitor_experience:
      'Pack a waterproof shell to walk the damp viewpoint path, breathe in the crisp spray, and catch golden light illuminating the cliff face.',
    best_time_to_visit: 'May to September for long daylight and lush green cliffs',
    visit_duration: '1–2 hours',
    entry_fee_info: 'Verify parking fees on official South Coast visitor notices.',
    source_url: 'https://en.wikipedia.org/wiki/Seljalandsfoss',
  },
  {
    name: 'Matterhorn & Riffelsee',
    destination: 'Zermatt, Switzerland',
    country: 'Switzerland',
    kind: 'natural',
    category: 'Alpine Peak & Mirror Lake',
    image: destSwissAlps,
    location: 'Above Zermatt, Valais Alps',
    description:
      'A high-altitude meadow lake renowned for its crisp mirror reflection of the pyramid-shaped Matterhorn peak.',
    historical_background:
      'The Matterhorn became a defining symbol of Alpine mountaineering after its dramatic first ascent in 1865.',
    why_famous:
      'Easily accessible via the scenic Gornergrat railway, delivering sweeping glacier views without technical climbing.',
    visitor_experience:
      'Ride the cogwheel train up to Rotenboden, walk ten minutes downhill to Riffelsee on a calm morning, and spot wildflowers along the trail.',
    best_time_to_visit: 'July to September when the lake is ice-free',
    visit_duration: 'Half day (including scenic train)',
    entry_fee_info: 'Confirm Gornergrat railway round-trip fare on the official rail site.',
    source_url: 'https://en.wikipedia.org/wiki/Riffelsee',
  },
];

export const TRAVEL_INSPIRATION = [
  {
    title: 'Five Golden Days Along the Seine',
    subtitle: 'Museums, twilight bridges, and quiet neighborhood bakeries in Paris.',
    destination: 'Paris, France',
    budget: 3300,
    image: inspParisSeine,
    readTag: 'City & Heritage',
    preferences: 'Riverside strolls, classic art museums, local bistros, bookshops',
    interests: ['History', 'Culture', 'Food'],
  },
  {
    title: 'Slow Mornings in Emerald Ubud',
    subtitle: 'Sunrise rice terraces, artisan craft villages, and restorative spas.',
    destination: 'Ubud, Bali',
    budget: 1950,
    image: destBaliUbud,
    readTag: 'Nature & Wellness',
    preferences: 'Rice terrace hikes, Balinese cooking, wellness retreats, local markets',
    interests: ['Nature', 'Relaxation', 'Food'],
  },
  {
    title: 'Sunlit Cliffs of the Amalfi Coast',
    subtitle: 'Lemon groves, boat coves, and panoramic village terraces by the sea.',
    destination: 'Amalfi Coast, Italy',
    budget: 3400,
    image: heroAmalfiCoast,
    readTag: 'Coastal Escape',
    preferences: 'Sea views, coastal boat tours, fresh pasta, picturesque villages',
    interests: ['Beaches', 'Food', 'Photography'],
  },
];

export const STAY_GUIDE_NOTES = [
  {
    name: 'Historic Quarter Boutique Stays',
    destination: 'Kyoto, Japan',
    category: 'Neighborhood Guide',
    location: 'Higashiyama & Gion',
    blurb: 'Traditional wooden townhouses (machiya) within walking distance of temples and evening lantern walks.',
    highlights: 'Walkable · Quiet evenings · Local character',
  },
  {
    name: 'Caldera-View Cliffside Suites',
    destination: 'Santorini, Greece',
    category: 'Neighborhood Guide',
    location: 'Oia & Imerovigli',
    blurb: 'Whitewashed terraced rooms overlooking the Aegean caldera, ideal for serene sunrise and sunset views.',
    highlights: 'Panoramic views · Adults-friendly · Iconic terraces',
  },
  {
    name: 'Car-Free Alpine Chalets',
    destination: 'Zermatt, Switzerland',
    category: 'Neighborhood Guide',
    location: 'Central Zermatt & Winkelmatten',
    blurb: 'Warm timber lodges near scenic rail stations and mountain trailheads for effortless morning starts.',
    highlights: 'Mountain peaks · Rail access · Cozy lounges',
  },
];
