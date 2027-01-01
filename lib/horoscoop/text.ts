// Dutch text for the daily horoscope. Each line belongs to a real placement
// (Moon, Venus or Mars in a house counted from your Sun sign, or a Moon aspect),
// so the reading changes with the sky, not with a random generator.

/** Moon in house 1-12 counted from your Sun sign (whole-sign solar houses): the theme of the day. */
export const MOON_HOUSE: { title: string; lines: string[] }[] = [
  { title: 'Jij staat vandaag voorop', lines: [
    'De maan staat in jouw teken. Je voelt alles wat sneller en mensen merken dat je er bent. Kies vandaag iets voor jezelf.',
    'Je eigen maandag, ook als het geen maandag is. Begin iets kleins dat al te lang wacht.',
    'Je humeur is vandaag je kompas. Luister ernaar, en laat het niet door anderen invullen.',
  ] },
  { title: 'Wat is het jou waard?', lines: [
    'Geld, spullen en eigenwaarde vragen aandacht. Kijk eens wat je echt nodig hebt, en wat alleen troost koopt.',
    'Een goede dag om iets te regelen: een rekening, een prijs, je eigen tarief. Vraag niet te weinig.',
    'Je lichaam wil comfort. Goed eten, een warme trui, iets wat je met je handen doet.',
  ] },
  { title: 'Praten, appen, even langs', lines: [
    'Je hoofd draait sneller dan anders. Dat ene berichtje dat je al dagen uitstelt? Stuur het.',
    'Kleine gesprekken brengen vandaag meer dan grote plannen. Een broer, een zus, de buurvrouw.',
    'Je pikt overal iets op. Schrijf het op voor je het vergeet.',
  ] },
  { title: 'Thuis is waar het gebeurt', lines: [
    'Je wilt vandaag nestelen. Bank, thee, de mensen die je al het langst kent. Dat is geen luiheid.',
    'Oude familiedingen komen boven. Je hoeft ze niet op te lossen, alleen even te zien.',
    'Maak je huis een beetje fijner. Eén la, één lamp, één plant. Het werkt door in je hoofd.',
  ] },
  { title: 'Tijd voor plezier', lines: [
    'Flirten, spelen, iets maken. De maan staat in je huis van plezier, dus neem het leven vandaag wat lichter.',
    'Je hart wil gezien worden. Laat iets van jezelf zien waar je normaal mee wacht.',
    'Een goede dag voor een date, een hobby of gewoon hardop lachen. Plannen mogen even wachten.',
  ] },
  { title: 'Ritme en lichaam', lines: [
    'Vandaag telt het kleine werk. Lijstjes afstrepen geeft meer rust dan je denkt.',
    'Je lichaam geeft signalen. Slaap, water, een rondje buiten. Begin daar.',
    'Help iemand met iets praktisch. Je bent vandaag goed in de details die anderen laten liggen.',
  ] },
  { title: 'De ander staat centraal', lines: [
    'De maan staat tegenover jouw teken. Vandaag draait het om de ander: je lief, je zakenpartner, je beste vriend.',
    'Je voelt goed wat anderen nodig hebben. Let op dat je jezelf niet kwijtraakt in hun wensen.',
    'Een goed gesprek met één persoon is vandaag meer waard dan een volle agenda.',
  ] },
  { title: 'De diepte in', lines: [
    'Vandaag voel je wat er onder de oppervlakte zit. Intimiteit, gedeeld geld, oude geheimen.',
    'Iets wat je lang hebt vastgehouden mag los. Je hoeft niet te weten waarom, alleen dat het klaar is.',
    'Je intuïtie is scherp. Als iets niet klopt, klopt het waarschijnlijk ook niet.',
  ] },
  { title: 'Verder kijken', lines: [
    'Je wilt weg, leren, iets nieuws zien. Plan een reis, lees dat boek, zoek het op.',
    'De grote vragen komen vandaag vanzelf. Waar ga je eigenlijk naartoe?',
    'Een ander perspectief helpt. Praat met iemand die heel anders denkt dan jij.',
  ] },
  { title: 'Werk en je naam', lines: [
    'Je bent vandaag zichtbaar, op je werk of daarbuiten. Laat zien wat je kunt, zonder het te verkopen.',
    'Een goede dag voor een serieuze stap. Die mail aan je baas, die sollicitatie, dat plan.',
    'Mensen kijken naar je. Handel zoals je zelf gezien wilt worden.',
  ] },
  { title: 'Vrienden en plannen', lines: [
    'Je vrienden zijn vandaag je beste medicijn. Stuur de groepsapp eens wat anders dan een meme.',
    'Dromen over later voelt vandaag heel echt. Schrijf op waar je over een jaar wilt staan.',
    'Samen kom je verder. Vraag hulp, of bied het aan.',
  ] },
  { title: 'Even terug naar binnen', lines: [
    'De maan staat vlak voor jouw teken. Je bent moe van buiten, en dat mag. Rust is vandaag het werk.',
    'Dromen, stilte, een lange douche. Wat je vandaag voelt, begrijp je morgen.',
    'Zeg wat vaker nee. Je batterij laadt zich vandaag op voor de dagen die komen.',
  ] },
];

/** Venus in house 1-12 from your Sun sign: the love line. */
export const VENUS_HOUSE = [
  'Venus staat in jouw teken. Je straalt, of je het nu zelf ziet of niet. Mensen komen vanzelf naar je toe.',
  'Liefde zit nu in kleine, tastbare dingen: een cadeautje, samen koken, iemand die blijft.',
  'Lieve woorden werken nu dubbel. Zeg het gewoon, of schrijf het op.',
  'Je zoekt geborgenheid. De liefde die je nu het meest nodig hebt, is die van thuis.',
  'Venus staat in je huis van plezier en verliefdheid. Flirten gaat je nu makkelijk af.',
  'Liefde is nu zorgen voor elkaar in het gewone leven. Dat is minder saai dan het klinkt.',
  'Venus staat in je relatiehuis. Een goede tijd om samen iets af te spreken, of iemand nieuws te ontmoeten.',
  'Liefde gaat nu diep, of helemaal niet. Oppervlakkig trekt je even niet.',
  'Je valt nu op iemand die anders is dan anders. Iemand van ver, of met een andere kijk.',
  'Liefde en werk lopen nu door elkaar. Charme helpt je verder dan je denkt.',
  'Vriendschap kan nu meer worden. Of je merkt juist hoe fijn het is dat het vriendschap blijft.',
  'Venus staat verstopt in je twaalfde huis. Stille gevoelens, een geheime crush, of liefde voor jezelf.',
];

/** Mars in house 1-12 from your Sun sign: where your energy goes. */
export const MARS_HOUSE = [
  'Mars staat in jouw teken. Je hebt energie voor tien. Kanaliseer het, anders wordt het ruzie.',
  'Je energie gaat naar geld en zekerheid. Werk hard, maar koop niets uit frustratie.',
  'Je zegt sneller wat je denkt. Handig, zolang je ook even luistert.',
  'Energie thuis: klussen, opruimen, of een discussie met huisgenoten. Kies het eerste.',
  'Je wilt iets maken, winnen of veroveren. Sport en creativiteit zijn nu je uitlaatklep.',
  'Werk gaat nu snel. Pas op dat je je lichaam niet voorbij rent.',
  'Mars staat in je relatiehuis. Spanning met anderen kan passie worden, of strijd. Jij kiest.',
  'Je gaat nu voor alles of niets. Gebruik die kracht om iets af te sluiten.',
  'Je wilt avontuur. Een reis, een cursus, een nieuw idee waar je vol voor gaat.',
  'Je ambitie staat aan. Een goed moment om door te zetten op je werk.',
  'Je energie gaat naar je vrienden en een groter plan. Samen iets aanpakken werkt nu.',
  'Je energie zit meer binnen dan buiten. Rust nu, dan heb je straks meer kracht.',
];

/** One line per Moon aspect, for the "sky today" list. Kind: conjunction, soft (sextile/trine) or hard (square/opposition). */
export const MOON_ASPECT: Record<string, { conj: string; soft: string; hard: string }> = {
  sun: { conj: 'Nieuw begin, zet een intentie.', soft: 'Hoofd en hart zijn het eens.', hard: 'Wat je wilt en wat je voelt botsen even.' },
  mercury: { conj: 'Gevoel krijgt woorden.', soft: 'Makkelijk om te praten en te regelen.', hard: 'Je denkt te veel, je voelt te weinig.' },
  venus: { conj: 'Zacht en lief, goed voor de liefde.', soft: 'Een fijn moment voor mooie dingen en mensen.', hard: 'Je wilt meer aandacht dan je krijgt.' },
  mars: { conj: 'Snel op de kast, maar ook veel energie.', soft: 'Goed moment om door te pakken.', hard: 'Lont kort. Tel tot tien.' },
  jupiter: { conj: 'Hoop en ruimte, alles voelt groter.', soft: 'Geluk zit in de kleine dingen.', hard: 'Te veel van het goede, let op je grenzen.' },
  saturn: { conj: 'Ernstig, maar je kunt veel aan.', soft: 'Rustig en serieus, goed om iets af te maken.', hard: 'Alles voelt zwaar. Dat gaat over.' },
  uranus: { conj: 'Onverwacht. Laat je verrassen.', soft: 'Een nieuw idee valt ineens op zijn plek.', hard: 'Onrustig, plannen lopen anders.' },
  neptune: { conj: 'Dromerig en gevoelig.', soft: 'Goed voor muziek, meditatie en intuïtie.', hard: 'Vaag. Teken nu niets.' },
  pluto: { conj: 'Diepe gevoelens komen boven.', soft: 'Kracht om iets echt te veranderen.', hard: 'Jaloezie of controle, kijk wat eronder zit.' },
};

export const ASPECT_NL = { conjunction: 'conjunctie', sextile: 'sextiel', square: 'vierkant', trine: 'driehoek', opposition: 'oppositie' } as const;

export const PHASE_NL: Record<string, string> = {
  new: 'Nieuwe maan', waxingCrescent: 'Wassende maan', firstQuarter: 'Eerste kwartier', waxingGibbous: 'Wassende maan, bijna vol',
  full: 'Volle maan', waningGibbous: 'Afnemende maan', lastQuarter: 'Laatste kwartier', waningCrescent: 'Afnemende maan, bijna nieuw',
};

export const PLANET_NL: Record<string, string> = {
  sun: 'Zon', moon: 'Maan', mercury: 'Mercurius', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter',
  saturn: 'Saturnus', uranus: 'Uranus', neptune: 'Neptunus', pluto: 'Pluto',
};

// After "met de maan in ...": a few words for the mood of each Moon sign.
export const MOON_SIGN_MOOD: Record<string, string> = {
  aries: 'snel, direct en een beetje ongeduldig',
  taurus: 'rustig, zintuiglijk en gericht op comfort',
  gemini: 'nieuwsgierig, praterig en druk in je hoofd',
  cancer: 'gevoelig, zorgzaam en gericht op thuis',
  leo: 'warm, speels en graag gezien',
  virgo: 'praktisch, opruimend en een tikje kritisch',
  libra: 'sociaal, charmant en op zoek naar balans',
  scorpio: 'intens, diep en niet voor halve dingen',
  sagittarius: 'vrolijk, avontuurlijk en eerlijk tot op het bot',
  capricorn: 'serieus, nuchter en gericht op resultaat',
  aquarius: 'vrij, eigenwijs en vol ideeën',
  pisces: 'dromerig, zacht en intuïtief',
};
