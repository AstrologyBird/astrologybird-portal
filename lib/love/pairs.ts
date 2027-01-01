// Sun sign pairings. One entry per pair (78), shown on both signs' pages.
// Sun signs only give the broad picture: the real answer is in the full synastry.

export type Pair = { title: string; text: string; tip: string };

export const PAIRS: Record<string, Pair> = {
  'aries-aries': { title: 'Two sparks, one match', text: 'Fast, physical and fun. You understand each other’s need to move and to win. The trouble is that nobody wants to be the one who slows down, so fights flare quickly.', tip: 'Take turns leading, and make up fast.' },
  'aries-taurus': { title: 'The gas and the brake', text: 'Aries wants it now, Taurus wants it right. There is real attraction between fire and earth, and Taurus can ground Aries beautifully, but only if Aries stops pushing and Taurus stops digging in.', tip: 'Aries: slow down. Taurus: say yes to one new thing a week.' },
  'aries-gemini': { title: 'Playmates', text: 'Quick, witty and restless together. Gemini keeps Aries curious and Aries gives Gemini courage. This pair rarely gets bored, though it can skip the deeper feelings.', tip: 'Make space for the slow talk, not only the fast one.' },
  'aries-cancer': { title: 'Fire meets the tide', text: 'Aries acts, Cancer feels. Aries can make Cancer feel protected; Cancer can teach Aries tenderness. But Aries’ bluntness can hurt, and Cancer’s retreat can feel like a wall.', tip: 'Say what you feel before you act on it.' },
  'aries-leo': { title: 'A bonfire', text: 'Two fire signs who love big, play hard and admire each other’s courage. Passion is easy. The only question is who gets the spotlight, so share it generously.', tip: 'Cheer for each other out loud.' },
  'aries-virgo': { title: 'The rush and the plan', text: 'Aries jumps, Virgo checks. It is an unusual pair that can work well in daily life, because Virgo handles what Aries forgets. It needs patience with very different rhythms.', tip: 'Aries: listen to the details. Virgo: let some things be messy.' },
  'aries-libra': { title: 'Me and we', text: 'Opposite signs with a strong pull. Aries brings directness, Libra brings grace. Together you learn the balance between getting what you want and making room for the other. Magnetic when it works.', tip: 'Aries: ask. Libra: say what you actually want.' },
  'aries-scorpio': { title: 'Two warriors', text: 'Both ruled by Mars, so the chemistry is intense and so are the fights. Aries fights in the open, Scorpio fights in silence. Loyalty and passion are strong; trust must be earned.', tip: 'No games, no silent treatment.' },
  'aries-sagittarius': { title: 'The road trip', text: 'Two fire signs who love freedom, laughter and adventure. Easy, honest and full of plans. This pair needs shared goals, or it stays one big, fun weekend.', tip: 'Plan the adventure, then the life.' },
  'aries-capricorn': { title: 'The sprinter and the climber', text: 'Both ambitious, both stubborn. Capricorn respects Aries’ drive; Aries admires Capricorn’s staying power. Friction comes from pace and control. A strong team when the goal is shared.', tip: 'Agree on who leads what.' },
  'aries-aquarius': { title: 'The rebels', text: 'Independent, original and quick to act. You give each other freedom, and that is exactly why it works. It can feel more like best friends than lovers unless you make room for feeling.', tip: 'Let it get personal, not only clever.' },
  'aries-pisces': { title: 'The knight and the dreamer', text: 'Aries wants to protect, Pisces wants to be understood. Sweet and romantic, but Aries can overwhelm Pisces, and Pisces can feel too vague for Aries.', tip: 'Aries: be gentle. Pisces: be clear.' },

  'taurus-taurus': { title: 'Slow and sure', text: 'Comfort, loyalty, good food and a shared love of routine. Very stable and very sensual. The risk is a rut, and two stubborn people who will not change first.', tip: 'Schedule something new. Then do it.' },
  'taurus-gemini': { title: 'Roots and wings', text: 'Taurus wants to stay, Gemini wants to see everything. Gemini lightens Taurus up; Taurus gives Gemini a place to land. It works with humour and clear agreements.', tip: 'Taurus: be curious. Gemini: be consistent.' },
  'taurus-cancer': { title: 'Home', text: 'One of the coziest pairs in the zodiac. Both value safety, loyalty and home, and both show love through care. Just watch out for sulking instead of talking.', tip: 'Say the hard thing at the kitchen table, not in silence.' },
  'taurus-leo': { title: 'The lion and the bull', text: 'Both fixed, both loyal, both love luxury. Strong attraction and strong stubbornness. Leo wants applause, Taurus wants peace. Generosity on both sides is the key.', tip: 'Compliment more, compete less.' },
  'taurus-virgo': { title: 'Good earth', text: 'Two earth signs who understand reliability, practical love and quiet devotion. Easy to build a life together. Keep romance alive so it does not become only logistics.', tip: 'Plan a date like you plan the groceries.' },
  'taurus-libra': { title: 'Two lovers of beauty', text: 'Both ruled by Venus: art, pleasure and good taste. Taurus loves through the senses, Libra through charm. Taurus may find Libra indecisive; Libra may find Taurus stuck.', tip: 'Enjoy beauty together, decide together.' },
  'taurus-scorpio': { title: 'Magnetic opposites', text: 'Opposite signs with deep, possessive, sensual chemistry. Both are loyal and both hate letting go. Intensely bonding, but jealousy and stubbornness need honest handling.', tip: 'Trust out loud, not only in your head.' },
  'taurus-sagittarius': { title: 'The homebody and the traveller', text: 'Taurus wants roots, Sagittarius wants the horizon. Sagittarius shows Taurus the world; Taurus shows Sagittarius the pleasure of staying. Needs a lot of give and take.', tip: 'Alternate: one trip, one cozy weekend.' },
  'taurus-capricorn': { title: 'Built to last', text: 'Earth with earth: loyal, ambitious and patient. You share values around money, work and family. Capricorn brings direction, Taurus brings pleasure. A long-term pair.', tip: 'Do not forget to play.' },
  'taurus-aquarius': { title: 'Tradition and revolution', text: 'Both fixed and both sure they are right. Taurus loves the familiar, Aquarius loves the new. Fascinating, but change must come from both sides.', tip: 'Each keep one thing the other may not change.' },
  'taurus-pisces': { title: 'The shore and the sea', text: 'Taurus grounds Pisces; Pisces softens Taurus. Sensual, romantic and gentle. Taurus gives structure, Pisces gives magic. Just keep it honest, not only dreamy.', tip: 'Dream together, then make it real.' },

  'gemini-gemini': { title: 'The endless conversation', text: 'Twice the talk, twice the fun, twice the restlessness. You never get bored, but you might never land either. Great friends; great partners if someone remembers to go deeper.', tip: 'One serious talk a week, phones away.' },
  'gemini-cancer': { title: 'Head and heart', text: 'Gemini thinks about feelings, Cancer feels them. Gemini brings lightness, Cancer brings care. Cancer may feel Gemini is too detached; Gemini may feel Cancer is too heavy.', tip: 'Gemini: ask how it feels, not only what happened.' },
  'gemini-leo': { title: 'The party', text: 'Fun, flirty and sociable. Gemini entertains Leo; Leo adores Gemini’s wit. Lots of laughter and charm. Keep it real by giving Leo devotion and Gemini freedom.', tip: 'Leo: give space. Gemini: give loyalty.' },
  'gemini-virgo': { title: 'Two minds ruled by Mercury', text: 'Both clever, both talkative. Gemini brainstorms, Virgo edits. Stimulating, but it can become nervous and critical. Warmth matters more here than being right.', tip: 'Compliment before you correct.' },
  'gemini-libra': { title: 'Easy air', text: 'Two air signs who love conversation, people and ideas. Light, charming and social. This pair often feels effortless. It needs depth to last when life gets hard.', tip: 'Make plans, not only conversations.' },
  'gemini-scorpio': { title: 'The open book and the locked diary', text: 'Gemini is curious, Scorpio is secret. Scorpio wants depth, Gemini wants variety. The mystery can be thrilling, but trust breaks quickly if Gemini is too casual.', tip: 'Gemini: be reliable. Scorpio: be open.' },
  'gemini-sagittarius': { title: 'Curious opposites', text: 'Opposite signs who love freedom, ideas and travel. Gemini asks questions, Sagittarius seeks answers. Fun and lively, but commitment needs to be chosen consciously.', tip: 'Decide what you are building together.' },
  'gemini-capricorn': { title: 'The joker and the boss', text: 'Gemini is light, Capricorn is serious. Capricorn can give Gemini focus; Gemini can make Capricorn laugh. Works if respect runs both ways.', tip: 'Take each other’s strengths seriously.' },
  'gemini-aquarius': { title: 'Kindred minds', text: 'Two air signs who love ideas, freedom and strange conversations. Lots of mental chemistry and very little jealousy. Remember that feelings need words too.', tip: 'Say "I love you" as often as "did you see this".' },
  'gemini-pisces': { title: 'Words and dreams', text: 'Both mutable, both imaginative. Gemini talks, Pisces feels. Creative and sweet, but it can get confusing: Gemini can seem flippant, Pisces can seem vague.', tip: 'Say what you mean, gently.' },

  'cancer-cancer': { title: 'Two shells', text: 'Deep understanding, loyalty and care. You both know what it means to need safety. The risk is mood swings in stereo, and both waiting for the other to open up first.', tip: 'Take turns being the brave one.' },
  'cancer-leo': { title: 'The heart and the crown', text: 'Cancer nurtures, Leo protects. Warm and loyal, with a shared love of family and romance. Cancer needs reassurance, Leo needs admiration. Give both freely.', tip: 'Leo: be tender. Cancer: be proud of them out loud.' },
  'cancer-virgo': { title: 'The carers', text: 'Both show love by taking care of each other. Gentle, loyal and practical. Cancer brings feeling, Virgo brings order. Be careful not to worry together instead of enjoying.', tip: 'Let one evening be about fun, not fixing.' },
  'cancer-libra': { title: 'Feeling and fairness', text: 'Cancer wants closeness, Libra wants balance. Both want a lovely home and a real partnership, but Cancer feels more than Libra says, and Libra avoids what Cancer needs to discuss.', tip: 'Talk about feelings, not only about plans.' },
  'cancer-scorpio': { title: 'Deep water', text: 'Two water signs with an almost psychic bond. Loyal, protective and intense. Trust comes easily, and so does hurt. Keep communicating, even when you think they already know.', tip: 'Say it, even if you think they feel it.' },
  'cancer-sagittarius': { title: 'Home and the horizon', text: 'Cancer wants to nest, Sagittarius wants to roam. Sagittarius brings optimism, Cancer brings care. It works when freedom and closeness are both respected.', tip: 'Sagittarius: check in. Cancer: let go a little.' },
  'cancer-capricorn': { title: 'The classic pair', text: 'Opposite signs of home and career. Cancer cares, Capricorn provides. Strong potential for a long, committed partnership. Warmth must be shown, not only assumed.', tip: 'Capricorn: soften. Cancer: trust the plan.' },
  'cancer-aquarius': { title: 'Close and free', text: 'Cancer wants emotional closeness, Aquarius wants space. It is an unusual mix that can teach both a lot, but it needs patience and very clear words.', tip: 'Agree on how much space and how much closeness.' },
  'cancer-pisces': { title: 'Soft and sweet', text: 'Two water signs who love with their whole heart. Romantic, intuitive and caring. Beautiful, as long as you both keep your feet on the ground.', tip: 'Make one practical plan together.' },

  'leo-leo': { title: 'Two suns', text: 'Warm, generous and dramatic. You adore each other and love the show. The danger is competing for the stage. Applaud each other, and there is light enough for two.', tip: 'Take turns in the spotlight.' },
  'leo-virgo': { title: 'The star and the stage manager', text: 'Leo shines, Virgo makes it work behind the scenes. Virgo can feel unseen, Leo can feel criticised. With appreciation on both sides, it is a very capable pair.', tip: 'Leo: thank them. Virgo: praise before advice.' },
  'leo-libra': { title: 'Glamour', text: 'Leo brings warmth, Libra brings charm. Romantic, social and beautiful together. You enjoy the good life and each other. Watch for vanity and avoiding hard topics.', tip: 'Be honest, not only pleasant.' },
  'leo-scorpio': { title: 'Fire and depth', text: 'Two fixed signs with serious chemistry. Leo is open, Scorpio is private. Both are loyal and proud, so power struggles can get intense. When trust is there, it is unforgettable.', tip: 'Never use jealousy as a test.' },
  'leo-sagittarius': { title: 'Joy', text: 'Two fire signs who love fun, travel and big experiences. Optimistic and generous together. Leo wants devotion, Sagittarius wants freedom, and both can have it.', tip: 'Make room for both loyalty and space.' },
  'leo-capricorn': { title: 'The king and the CEO', text: 'Both ambitious and image-aware. Capricorn respects Leo’s presence; Leo respects Capricorn’s success. Warmth versus reserve is the main lesson.', tip: 'Capricorn: show the feeling. Leo: respect the plan.' },
  'leo-aquarius': { title: 'Heart and mind', text: 'Opposite signs with a magnetic pull. Leo is personal, Aquarius is universal. Fascinating and creative together, but Leo may feel Aquarius is too cool.', tip: 'Aquarius: make it personal. Leo: give space.' },
  'leo-pisces': { title: 'The romance', text: 'Leo loves grand gestures, Pisces loves romance. Sweet and dreamy, but Leo may need more applause than Pisces can give, and Pisces may need more gentleness.', tip: 'Be kind about each other’s needs.' },

  'virgo-virgo': { title: 'Perfectly organised', text: 'Reliable, thoughtful and very caring in practical ways. You get each other’s standards. The risk is nitpicking and forgetting to enjoy the relationship you worked so hard on.', tip: 'Celebrate, do not only improve.' },
  'virgo-libra': { title: 'The editor and the artist', text: 'Both value order and beauty. Virgo analyses, Libra harmonises. Polite and refined, but feelings can stay unspoken. Warmth is the missing ingredient.', tip: 'Say it messy. Say it anyway.' },
  'virgo-scorpio': { title: 'Quiet loyalty', text: 'Virgo is careful, Scorpio is deep. Both value loyalty and privacy. You trust each other slowly and then completely. A strong, quiet pair.', tip: 'Let some intensity in. Let some doubt go.' },
  'virgo-sagittarius': { title: 'The map and the compass', text: 'Virgo wants the plan, Sagittarius wants the journey. Both mutable and curious. It can be very growing, but criticism and restlessness need to be handled with humour.', tip: 'Laugh at your differences.' },
  'virgo-capricorn': { title: 'Steady ground', text: 'Earth with earth: practical, ambitious and loyal. You build something solid together. Just remember that romance is also a task worth doing well.', tip: 'Put romance on the list.' },
  'virgo-aquarius': { title: 'Practical and visionary', text: 'Virgo fixes the details, Aquarius sees the big picture. An unusual pair with interesting conversations. Emotional warmth needs extra attention here.', tip: 'Be affectionate, on purpose.' },
  'virgo-pisces': { title: 'The healer pair', text: 'Opposite signs of service and compassion. Virgo brings order to Pisces’ dream; Pisces brings softness to Virgo’s worry. Deeply caring when both feel appreciated.', tip: 'Virgo: do not fix. Pisces: do not vanish.' },

  'libra-libra': { title: 'Harmony squared', text: 'Romantic, social and beautiful. You love peace, art and each other. The risk is that nobody makes a decision or says the uncomfortable thing.', tip: 'Take turns deciding.' },
  'libra-scorpio': { title: 'Charm and intensity', text: 'Libra seeks balance, Scorpio seeks depth. Very attractive to each other. Libra can feel overwhelmed, Scorpio can feel Libra is holding back. Honesty keeps it alive.', tip: 'Scorpio: loosen up. Libra: go deeper.' },
  'libra-sagittarius': { title: 'Fun and fair', text: 'Sociable, optimistic and adventurous. Sagittarius brings excitement, Libra brings grace. Easy company and lots of laughter. Commitment needs a clear yes.', tip: 'Say what you want the future to look like.' },
  'libra-capricorn': { title: 'Taste and structure', text: 'Both cardinal, both ambitious in their own way. Libra wants harmony, Capricorn wants results. It works as a power couple when both respect each other’s strengths.', tip: 'Make decisions together, early.' },
  'libra-aquarius': { title: 'Air and light', text: 'Two air signs who share ideals, friends and great conversations. Free, fair and intellectually alive. Make sure the heart gets as much attention as the mind.', tip: 'Talk about us, not only about the world.' },
  'libra-pisces': { title: 'The romantics', text: 'Both idealistic and gentle. Libra brings charm, Pisces brings soul. Very romantic, but both avoid conflict, so problems can quietly grow.', tip: 'Have the awkward talk early.' },

  'scorpio-scorpio': { title: 'All or nothing', text: 'Intense, loyal and deeply passionate. You understand each other completely, including the dark parts. The risk is power games, jealousy and never letting anything go.', tip: 'Forgive on purpose.' },
  'scorpio-sagittarius': { title: 'Depth and freedom', text: 'Scorpio wants to merge, Sagittarius wants to explore. Attractive and challenging. Sagittarius’ honesty suits Scorpio, but their need for space can feel like a threat.', tip: 'Talk about jealousy before it talks for you.' },
  'scorpio-capricorn': { title: 'The power pair', text: 'Both serious, loyal and determined. Scorpio brings depth, Capricorn brings structure. Slow to start, strong to last. A very committed pairing.', tip: 'Show softness, not only strength.' },
  'scorpio-aquarius': { title: 'The unstoppable and the unmovable', text: 'Two fixed signs with opposite needs: Scorpio wants emotional closeness, Aquarius wants independence. Electric and stubborn. Honesty and respect are non-negotiable.', tip: 'Agree to disagree, then stay.' },
  'scorpio-pisces': { title: 'Soul deep', text: 'Two water signs with a strong emotional and spiritual bond. Scorpio protects, Pisces softens. Romantic and intuitive, with lots of understanding without words.', tip: 'Keep some words for the practical things.' },

  'sagittarius-sagittarius': { title: 'Two explorers', text: 'Fun, free and always on the move. You share a love of travel, ideas and laughter. The question is who stays when things need attention at home.', tip: 'Choose a home base together.' },
  'sagittarius-capricorn': { title: 'Faith and facts', text: 'Sagittarius is optimistic, Capricorn is realistic. Capricorn grounds Sagittarius; Sagittarius lightens Capricorn. Works well with shared goals and lots of humour.', tip: 'Dream big, plan well.' },
  'sagittarius-aquarius': { title: 'Free spirits', text: 'Independent, curious and idealistic. You give each other space and share big ideas. Easygoing and lively. Emotional closeness needs to be chosen, not assumed.', tip: 'Make time for closeness, not only for plans.' },
  'sagittarius-pisces': { title: 'Seekers', text: 'Both ruled by Jupiter in older astrology: generous, spiritual and idealistic. Sagittarius seeks truth, Pisces seeks meaning. Sweet, but Sagittarius can be too blunt for Pisces.', tip: 'Honesty, with tenderness.' },

  'capricorn-capricorn': { title: 'Two mountains', text: 'Ambitious, loyal and very reliable. You respect each other’s goals and work ethic. Remember to relax, and to let the relationship be more than another project.', tip: 'Block time for doing nothing together.' },
  'capricorn-aquarius': { title: 'Old and new', text: 'Both connected to Saturn. Capricorn honours structure, Aquarius questions it. Intellectually interesting and surprisingly loyal, but emotions need room.', tip: 'Be warm, even when you disagree.' },
  'capricorn-pisces': { title: 'The rock and the river', text: 'Capricorn gives stability, Pisces gives softness. A tender, supportive pair where Capricorn feels free to feel and Pisces feels safe.', tip: 'Capricorn: be gentle. Pisces: be clear.' },

  'aquarius-aquarius': { title: 'The club of two', text: 'Original, free and unconventional. You understand each other’s need for independence. Lots of friendship; make sure there is also enough warmth and touch.', tip: 'Hold hands more.' },
  'aquarius-pisces': { title: 'Vision and dream', text: 'Aquarius thinks about the world, Pisces feels it. Both idealistic and a bit otherworldly. Aquarius can seem distant to Pisces; Pisces can seem too emotional to Aquarius.', tip: 'Meet in the middle: feel, then talk.' },

  'pisces-pisces': { title: 'The dream', text: 'Deeply romantic, intuitive and kind. You understand each other without words. The risk is drifting away from reality together, or both avoiding hard choices.', tip: 'One of you needs to keep the calendar.' },
};

const ORDER = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

export function pairKey(a: string, b: string) {
  const [x, y] = [a, b].sort((p, q) => ORDER.indexOf(p) - ORDER.indexOf(q));
  return `${x}-${y}`;
}

export const getPair = (a: string, b: string) => PAIRS[pairKey(a, b)];

/** How the signs sit to each other: same, sextile, square, trine, quincunx, opposite. */
export function relation(a: string, b: string) {
  const d = Math.abs(ORDER.indexOf(a) - ORDER.indexOf(b));
  const steps = Math.min(d, 12 - d);
  return (['same', 'neighbour', 'sextile', 'square', 'trine', 'quincunx', 'opposite'] as const)[steps];
}
