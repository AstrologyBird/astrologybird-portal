// Synastry aspect guide (/synastry-aspects). English only.

export type SynAspect = { id: string; name: string; feels: string; text: string; watch: string };

export const ASPECT_TYPES: { name: string; angle: string; text: string }[] = [
  { name: 'Conjunction', angle: '0°', text: 'The two planets sit on top of each other. Whatever they are, you feel it strongly and at once.' },
  { name: 'Trine', angle: '120°', text: 'Easy flow. You understand this part of each other without effort.' },
  { name: 'Sextile', angle: '60°', text: 'Friendly support. Good potential that grows when you use it.' },
  { name: 'Square', angle: '90°', text: 'Friction and attraction. It rubs, it sparks, it makes you grow.' },
  { name: 'Opposition', angle: '180°', text: 'A pull from opposite sides. Magnetic, and a lesson in balance.' },
];

export const SYN_ASPECTS: SynAspect[] = [
  { id: 'sun-moon', name: 'Sun conjunct Moon', feels: 'Home', text: 'One of the classic marriage aspects. The Sun person’s identity fits the Moon person’s emotional needs. The Moon person feels seen; the Sun person feels supported. Trines and sextiles work the same way, more softly.', watch: 'The Moon person can slowly adjust too much to the Sun person’s life.' },
  { id: 'venus-mars', name: 'Venus conjunct Mars', feels: 'Chemistry', text: 'The best-known attraction aspect. Mars desires, Venus is desired, and both know it right away. Strong sexual and romantic pull. In a square or opposition the attraction is just as strong, with more tension.', watch: 'Attraction is not the same as compatibility. Look at the Moon and Saturn too.' },
  { id: 'venus-venus', name: 'Venus conjunct Venus', feels: 'Same taste', text: 'You love in the same way and like the same things: music, food, style, how affection is shown. Easy companionship and shared pleasure.', watch: 'Comfort can turn lazy if nobody brings challenge.' },
  { id: 'moon-moon', name: 'Moon conjunct Moon', feels: 'Understood', text: 'Your emotional instincts match. You need the same kind of comfort and react to stress in a similar way, which makes living together feel natural.', watch: 'When you are both down, nobody lifts the mood.' },
  { id: 'sun-venus', name: 'Sun conjunct Venus', feels: 'Adoration', text: 'Venus finds the Sun person lovely, and shows it; the Sun person feels admired. A warm, affectionate aspect that often appears in happy couples and close friendships.', watch: 'It is sweet, but on its own it does not make a relationship.' },
  { id: 'sun-sun', name: 'Sun conjunct Sun', feels: 'Twin', text: 'Same Sun sign, often born close in time. You recognise yourself in each other and share a core drive. Easy understanding, sometimes too much of the same.', watch: 'Blind spots are shared too.' },
  { id: 'mercury-mercury', name: 'Mercury aspects Mercury', feels: 'Talk', text: 'How you think and talk. A conjunction or trine means long conversations and quick understanding; a square means debate, misunderstandings and, at best, sharp minds keeping each other awake.', watch: 'With a square, check what the other meant before reacting.' },
  { id: 'mars-mars', name: 'Mars aspects Mars', feels: 'Drive', text: 'How you both act, fight and desire. Harmonious aspects make a great team; squares and oppositions bring heat, competition and arguments that can double as chemistry.', watch: 'Agree on how you fight before you need to.' },
  { id: 'saturn-venus', name: 'Saturn conjunct Venus', feels: 'Commitment', text: 'A binding aspect. Saturn takes Venus seriously and wants to make it last; Venus feels safe, and sometimes restricted. Common in long marriages, and in relationships that feel heavy.', watch: 'The Venus person can feel judged or held back if Saturn is cold.' },
  { id: 'saturn-moon', name: 'Saturn aspects Moon', feels: 'Duty', text: 'Saturn can offer the Moon person stability and care, or make them feel criticised and lonely. Much depends on maturity. It is a glue aspect: hard to walk away from.', watch: 'The Moon person needs warmth, not only reliability.' },
  { id: 'pluto-venus', name: 'Pluto conjunct Venus', feels: 'Obsession', text: 'Intense, transforming and often unforgettable. The Venus person feels pulled in deeply; the Pluto person can feel possessive. This aspect changes both people.', watch: 'Jealousy and control. Keep your own life.' },
  { id: 'node-conjunctions', name: 'North Node conjunctions', feels: 'Fate', text: 'When one person’s planet sits on the other’s North Node, the relationship feels meant to be. The node person grows toward something new; the planet person helps them get there.', watch: 'Fated does not mean easy. It means there is something to learn.' },
  { id: 'chiron', name: 'Chiron aspects', feels: 'Healing', text: 'Chiron touches the other person where it hurts, sometimes to heal it, sometimes to press on it. Chiron contacts to the Sun, Moon or Venus make a relationship tender and meaningful.', watch: 'Do not make your partner your therapist.' },
  { id: 'jupiter', name: 'Jupiter aspects', feels: 'Good luck', text: 'Jupiter makes the other planet feel bigger, more generous and more hopeful. Jupiter to the Sun, Moon or Venus is a kind, encouraging contact that shows up in happy relationships.', watch: 'Too much optimism can skip real problems.' },
  { id: 'ascendant', name: 'Planets on the Ascendant', feels: 'First sight', text: 'When someone’s Venus, Moon or Sun sits on your Ascendant, they like who you are from the start. This is often the "I noticed you across the room" aspect.', watch: 'It needs an exact birth time on both sides to be accurate.' },
];

export const SYN_FAQ: { q: string; a: string }[] = [
  { q: 'What is synastry?', a: 'Synastry compares two birth charts by placing one on top of the other. Each planet of one person makes aspects to the planets of the other, and those aspects describe how you affect each other.' },
  { q: 'Which synastry aspects matter most?', a: 'Sun-Moon, Venus-Mars, Moon-Moon, and Saturn to the Sun, Moon or Venus are usually the strongest for love. Aspects to the Ascendant matter a lot when both birth times are known.' },
  { q: 'Are square aspects bad in synastry?', a: 'No. Squares create friction, and friction is often where the attraction and the growth are. Many lasting couples have several squares. They need awareness, not fear.' },
  { q: 'What orb should I use for synastry?', a: 'Most astrologers use tight orbs for synastry, around 5 to 8 degrees for the Sun and Moon and smaller for other planets. The tighter the aspect, the stronger you feel it.' },
  { q: 'What is the difference between synastry and a composite chart?', a: 'Synastry shows how two people affect each other. A composite chart is a third chart made from the midpoints of both charts, describing the relationship itself.' },
  { q: 'Do we need exact birth times?', a: 'For the planets, no: a birth date is enough for most aspects. For the Ascendant, houses and a reliable Moon position, you need birth times for both people.' },
];
