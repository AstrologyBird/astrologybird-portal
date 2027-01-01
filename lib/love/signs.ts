// Love profiles per zodiac sign, used by /compatibility and /venus.
// English only for now. Written by AstrologyBird; no predictions, no guarantees.

export type Element = 'fire' | 'earth' | 'air' | 'water';
export type Modality = 'cardinal' | 'fixed' | 'mutable';

export type SignProfile = {
  id: string;
  name: string;
  glyph: string;
  element: Element;
  modality: Modality;
  ruler: string;
  dates: string;
  /** How this Sun sign tends to love, 2 to 3 sentences. */
  love: string;
  /** What this sign needs from a partner. */
  needs: string[];
  /** How you can tell they are into you. */
  tells: string;
  /** The hard part, said kindly. */
  shadow: string;
  faq: { q: string; a: string }[];
  /** Venus in this sign: how someone with Venus here loves. */
  venus: {
    title: string;
    intro: string;
    attracts: string;
    gives: string;
    needs: string;
    shadow: string;
    tip: string;
    faq: { q: string; a: string }[];
  };
};

export const SIGNS: SignProfile[] = [
  {
    id: 'aries', name: 'Aries', glyph: '♈', element: 'fire', modality: 'cardinal', ruler: 'Mars', dates: '21 March to 19 April',
    love: 'Aries falls fast and says so. Love is something you do, not something you wait for: the first message, the spontaneous plan, the fight for the relationship when it matters. What kills it is boredom and being handled like a project.',
    needs: ['Honesty, even when it stings', 'Room to lead sometimes, and to lose sometimes', 'A partner who has their own fire', 'Quick repair after a fight, no cold war'],
    tells: 'They make the first move, then the second. They tease you, challenge you, and show up with a plan instead of asking what you want to do.',
    shadow: 'Impatience. Aries can read a slow reply as a no and leave before the other person has even warmed up. Anger flares fast and is gone just as fast, which is not always true for the person on the receiving end.',
    faq: [
      { q: 'Who is the best match for Aries?', a: 'Leo and Sagittarius share the fire and the pace, so it feels easy. Gemini and Aquarius keep Aries curious. Libra, the opposite sign, is the strongest pull and the biggest lesson in give and take.' },
      { q: 'Who is the hardest match for Aries?', a: 'Cancer and Capricorn square Aries, so the rhythm clashes: Cancer wants safety first, Capricorn wants a plan first, Aries wants to go now. It can work well, but only when both stop trying to win.' },
      { q: 'How do you keep an Aries interested?', a: 'Stay a little unpredictable and say what you want directly. Aries loses interest in games it cannot win and in people who never push back.' },
    ],
    venus: {
      title: 'Love at first spark',
      intro: 'Venus in Aries loves like a starting shot. Attraction is instant and physical, and you would rather chase than be chased. You want love to feel alive, a little dangerous, and very honest.',
      attracts: 'Confidence, directness and people who are slightly out of reach. A good argument can be foreplay.',
      gives: 'Courage, loyalty in a crisis, and the kind of enthusiasm that makes the other person feel chosen.',
      needs: 'Excitement that keeps renewing itself, and a partner who does not take your bluntness personally.',
      shadow: 'You can lose interest once the chase is over, or pick fights just to feel something move.',
      tip: 'Let the slow parts of love count too. Staying is also an act of courage.',
      faq: [
        { q: 'What is Venus in Aries attracted to?', a: 'Confidence, independence and a bit of challenge. Venus in Aries is drawn to people who know what they want and say it.' },
        { q: 'Is Venus in Aries good in relationships?', a: 'Yes, when the relationship stays active. Venus in Aries is passionate and loyal, but needs newness, shared adventures and honest conflict instead of silence.' },
      ],
    },
  },
  {
    id: 'taurus', name: 'Taurus', glyph: '♉', element: 'earth', modality: 'fixed', ruler: 'Venus', dates: '20 April to 20 May',
    love: 'Taurus loves slowly and then for a very long time. Trust is built with your body and your days: good food, the same side of the bed, someone who turns up when they said they would. Once Taurus is in, they are really in.',
    needs: ['Consistency over grand gestures', 'Touch, lots of it', 'Time to decide without pressure', 'A partner who enjoys the simple good things'],
    tells: 'They cook for you, remember what you like and keep inviting you into their routine. Taurus shows love by making your life more comfortable.',
    shadow: 'Stubbornness. Taurus can stay too long in something that stopped working because change feels worse than discomfort, and can go silent instead of saying what hurts.',
    faq: [
      { q: 'Who is the best match for Taurus?', a: 'Virgo and Capricorn share the earth and the wish to build something real. Cancer and Pisces bring the tenderness Taurus loves. Scorpio, the opposite sign, is the deepest and most intense pull.' },
      { q: 'Who is the hardest match for Taurus?', a: 'Leo and Aquarius square Taurus. Leo wants more drama, Aquarius wants more freedom, and Taurus wants things to stay as they are. All three are fixed signs, so nobody moves first.' },
      { q: 'How do you know a Taurus loves you?', a: 'They make you part of their routine. Meals, weekends, the people they see: if you are in it, you matter.' },
    ],
    venus: {
      title: 'Love you can touch',
      intro: 'Venus is at home in Taurus. You love through the senses: taste, touch, scent, the feeling of safety in someone’s arms. You are not in a hurry, because you are choosing for the long run.',
      attracts: 'Calm confidence, a good voice, good taste and people who are steady in themselves.',
      gives: 'Loyalty, patience, physical warmth and a home that feels like a soft landing.',
      needs: 'Security, reliability and time. Rushing you is the fastest way to lose you.',
      shadow: 'Possessiveness, and holding on to people or habits long after they stopped feeding you.',
      tip: 'Say what you need out loud. Comfort is lovely, but it cannot replace a real conversation.',
      faq: [
        { q: 'What does Venus in Taurus want in a partner?', a: 'Stability, affection and someone who enjoys life’s simple pleasures. Venus in Taurus values loyalty and physical closeness over drama.' },
        { q: 'Is Venus in Taurus jealous?', a: 'It can be possessive when it feels insecure. Clear commitment and regular closeness usually calm it down.' },
      ],
    },
  },
  {
    id: 'gemini', name: 'Gemini', glyph: '♊', element: 'air', modality: 'mutable', ruler: 'Mercury', dates: '21 May to 20 June',
    love: 'Gemini falls for a mind first. Love lives in the conversation: the late messages, the inside jokes, the feeling that you can talk about anything and never run out. If it gets dull, Gemini drifts, not out of coldness but out of restlessness.',
    needs: ['Talk, play and wit', 'Freedom to have their own friends and plans', 'A partner who changes a little too', 'Lightness, even in serious moments'],
    tells: 'They text a lot, send you links, ask a thousand questions and introduce you to their friends early. Their attention is the gift.',
    shadow: 'Gemini can avoid heavy feelings by talking around them, and may send mixed signals because they genuinely feel two things at once.',
    faq: [
      { q: 'Who is the best match for Gemini?', a: 'Libra and Aquarius share the air and the love of ideas. Aries and Leo bring energy and fun. Sagittarius, the opposite sign, is a strong match of two restless minds.' },
      { q: 'Who is the hardest match for Gemini?', a: 'Virgo and Pisces square Gemini. Virgo wants precision, Pisces wants depth, and Gemini wants variety. It can work beautifully when Gemini slows down enough to really listen.' },
      { q: 'Are Geminis unfaithful?', a: 'No sign is unfaithful by nature. Gemini does need mental stimulation and variety, so a relationship that keeps growing and talking is the best protection.' },
    ],
    venus: {
      title: 'Love as a conversation',
      intro: 'Venus in Gemini flirts with words. You fall for wit, curiosity and someone who can keep up. A partner has to be your best friend and your favourite person to message, or it will not hold your attention.',
      attracts: 'Quick minds, humour, good stories and a little mystery you can keep asking about.',
      gives: 'Playfulness, new ideas, and the rare feeling of being truly listened to and answered.',
      needs: 'Variety, space to breathe and a relationship where you can still surprise each other.',
      shadow: 'Keeping things light to avoid depth, or losing interest when the talking stops being fun.',
      tip: 'Let someone see you when you have nothing clever to say.',
      faq: [
        { q: 'What is Venus in Gemini attracted to?', a: 'Intelligence, humour and great conversation. Venus in Gemini needs a partner who is also a friend.' },
        { q: 'How does Venus in Gemini show love?', a: 'Through attention, messages, shared jokes and curiosity about your life. Talking is how Venus in Gemini gets close.' },
      ],
    },
  },
  {
    id: 'cancer', name: 'Cancer', glyph: '♋', element: 'water', modality: 'cardinal', ruler: 'the Moon', dates: '21 June to 22 July',
    love: 'Cancer loves like family. Once you are in, you are looked after: fed, remembered, protected. But first Cancer has to feel safe, and that takes time, because the soft inside is kept behind a very good shell.',
    needs: ['Emotional safety and reassurance', 'Someone who notices how they feel', 'Home, in whatever form', 'Loyalty to them and the people they love'],
    tells: 'They take care of you before you ask, remember the small things and bring you into their inner circle of family and old friends.',
    shadow: 'Moodiness and indirectness. Cancer may retreat or sulk instead of saying what hurt, and can hold on to old wounds for a long time.',
    faq: [
      { q: 'Who is the best match for Cancer?', a: 'Scorpio and Pisces share the water and understand feelings without words. Taurus and Virgo offer the steadiness Cancer craves. Capricorn, the opposite sign, is the classic home-and-structure pair.' },
      { q: 'Who is the hardest match for Cancer?', a: 'Aries and Libra square Cancer. Aries is too fast, Libra too cool in conflict. Both can work when feelings are named clearly and early.' },
      { q: 'How do you make a Cancer feel loved?', a: 'Be consistent and warm. Check in, remember what they told you, and show that you are not going anywhere when they are having a hard day.' },
    ],
    venus: {
      title: 'Love that takes care of you',
      intro: 'Venus in Cancer loves by nurturing. You want to feel safe, wanted and at home with someone, and you give that back tenfold. Your love is tender, protective and deeply loyal.',
      attracts: 'Kindness, emotional openness and people who make you feel safe enough to be soft.',
      gives: 'Care, memory for every detail, and a home where people feel held.',
      needs: 'Reassurance, emotional presence and a partner who does not make fun of your feelings.',
      shadow: 'Clinging, mothering, or withdrawing into your shell instead of asking for what you need.',
      tip: 'You are allowed to be cared for too. Let someone look after you for once.',
      faq: [
        { q: 'What does Venus in Cancer need in love?', a: 'Emotional safety, reassurance and closeness. Venus in Cancer bonds through care and shared home life.' },
        { q: 'Is Venus in Cancer clingy?', a: 'It can be when it feels insecure. With a steady, affectionate partner it is one of the most loyal placements.' },
      ],
    },
  },
  {
    id: 'leo', name: 'Leo', glyph: '♌', element: 'fire', modality: 'fixed', ruler: 'the Sun', dates: '23 July to 22 August',
    love: 'Leo loves out loud. Big gestures, big warmth, big loyalty. Leo wants to be proud of you and wants you to be proud of them. Underneath the show is a very open heart that needs to know it is chosen.',
    needs: ['Admiration, said and shown', 'Fun, play and romance', 'Loyalty without games', 'A partner who shines too, but not against them'],
    tells: 'They show you off, plan something special and make you feel like the only person in the room.',
    shadow: 'Pride. Leo can take criticism as rejection, and may need more attention than a tired partner can give. Wounded Leos turn cold and dramatic.',
    faq: [
      { q: 'Who is the best match for Leo?', a: 'Aries and Sagittarius share the fire and the joy. Gemini and Libra bring charm and conversation. Aquarius, the opposite sign, is the magnetic pair of heart and mind.' },
      { q: 'Who is the hardest match for Leo?', a: 'Taurus and Scorpio square Leo. All are fixed signs, so power struggles are likely. When they work, they are among the most loyal pairs in the zodiac.' },
      { q: 'How do you win a Leo’s heart?', a: 'Give sincere compliments, show up with warmth and enthusiasm, and never make them feel like a second choice.' },
    ],
    venus: {
      title: 'Love with the lights on',
      intro: 'Venus in Leo loves generously and theatrically. You want romance that feels like a film: devotion, gestures, a partner who adores you and whom you can adore back.',
      attracts: 'Confidence, style, warmth and people who light up when they see you.',
      gives: 'Loyalty, big-heartedness and the feeling that love is a celebration.',
      needs: 'Appreciation, attention and a partner who takes pride in being with you.',
      shadow: 'Needing constant proof of love, or sulking when the spotlight moves.',
      tip: 'The quiet days are part of the story too. Let small love count.',
      faq: [
        { q: 'What is Venus in Leo attracted to?', a: 'Confidence, warmth, creativity and style. Venus in Leo loves partners who are proud to be with them.' },
        { q: 'How does Venus in Leo show love?', a: 'With grand gestures, generosity, loyalty and lots of affection in public and in private.' },
      ],
    },
  },
  {
    id: 'virgo', name: 'Virgo', glyph: '♍', element: 'earth', modality: 'mutable', ruler: 'Mercury', dates: '23 August to 22 September',
    love: 'Virgo loves in the details. Not with fireworks, but with the charger they bring, the appointment they remember, the problem they quietly fix. Virgo takes time to trust and wants to be sure before saying it.',
    needs: ['Reliability and clean communication', 'Appreciation for the small things they do', 'A calm, grounded rhythm', 'Patience with their worry'],
    tells: 'They help. Constantly. Advice, errands, a list of places you mentioned once. If a Virgo is improving your life, they like you.',
    shadow: 'Criticism and overthinking. Virgo can pick at a partner or at themselves, and may keep love at a safe distance by analysing it.',
    faq: [
      { q: 'Who is the best match for Virgo?', a: 'Taurus and Capricorn share the earth and the practical love. Cancer and Scorpio bring depth and loyalty. Pisces, the opposite sign, is the soft, healing pair of order and dream.' },
      { q: 'Who is the hardest match for Virgo?', a: 'Gemini and Sagittarius square Virgo. Both are restless and big-picture; Virgo wants the plan and the details. It works with humour and clear agreements.' },
      { q: 'How do you know a Virgo likes you?', a: 'They notice what you need and take care of it without making a show of it. Acts of service are Virgo’s love language.' },
    ],
    venus: {
      title: 'Love in the small things',
      intro: 'Venus in Virgo loves through devotion and care. You show love by being useful, attentive and honest, and you fall for people who are kind, capable and real.',
      attracts: 'Intelligence, competence, good manners and a quiet kind of kindness.',
      gives: 'Thoughtful help, loyalty and the feeling that someone has your back in daily life.',
      needs: 'Respect, tidy communication and a partner who notices your efforts.',
      shadow: 'Holding back love until everything is perfect, or criticising instead of asking.',
      tip: 'You do not have to earn love by being useful. You are already enough.',
      faq: [
        { q: 'What does Venus in Virgo want in a partner?', a: 'Reliability, kindness and clear communication. Venus in Virgo is drawn to people who are capable and genuine.' },
        { q: 'Is Venus in Virgo cold?', a: 'Not cold, just careful. Venus in Virgo shows love through actions and care rather than big declarations.' },
      ],
    },
  },
  {
    id: 'libra', name: 'Libra', glyph: '♎', element: 'air', modality: 'cardinal', ruler: 'Venus', dates: '23 September to 22 October',
    love: 'Libra is built for partnership. They love beauty, fairness and the feeling of being a good team. Libra courts with charm and good taste, and wants a relationship that feels balanced, elegant and kind.',
    needs: ['Harmony and respectful conflict', 'Romance and beauty in daily life', 'A partner who meets them halfway', 'Time to make up their mind'],
    tells: 'They mirror you, ask your opinion, and start planning things as a "we" surprisingly early.',
    shadow: 'Avoidance. Libra can keep the peace at the cost of the truth, and may say yes while meaning maybe. Indecision can leave a partner waiting.',
    faq: [
      { q: 'Who is the best match for Libra?', a: 'Gemini and Aquarius share the air and the love of ideas and people. Leo and Sagittarius bring warmth and fun. Aries, the opposite sign, is the strong pull between me and we.' },
      { q: 'Who is the hardest match for Libra?', a: 'Cancer and Capricorn square Libra. Cancer needs more emotional depth, Capricorn more structure. It works when Libra says what it really thinks.' },
      { q: 'What does a Libra want in a relationship?', a: 'Partnership in the real sense: fairness, beauty, good conversation and a partner who treats them as an equal.' },
    ],
    venus: {
      title: 'Love as a fair duet',
      intro: 'Venus is at home in Libra. You love romance, beauty and partnership, and you are at your best with someone who treats you as an equal. Good manners matter. So do flowers.',
      attracts: 'Elegance, charm, kindness and people who are easy to be around.',
      gives: 'Grace, attention to the other person’s needs and a talent for making love feel beautiful.',
      needs: 'Balance, respect and a relationship without harsh edges.',
      shadow: 'People pleasing, avoiding conflict, and losing yourself in what the other person wants.',
      tip: 'Harmony that hides what you feel is not harmony. Say the hard thing kindly.',
      faq: [
        { q: 'What is Venus in Libra attracted to?', a: 'Charm, beauty, good manners and fairness. Venus in Libra seeks an equal partnership.' },
        { q: 'Is Venus in Libra a people pleaser?', a: 'It can be. Venus in Libra wants harmony, so it helps to practise saying what you really want.' },
      ],
    },
  },
  {
    id: 'scorpio', name: 'Scorpio', glyph: '♏', element: 'water', modality: 'fixed', ruler: 'Pluto and Mars', dates: '23 October to 21 November',
    love: 'Scorpio does not do casual, even when it says it does. Love is all or nothing: total trust, total honesty, total intimacy. Scorpio wants to know you completely, and will test whether you can be trusted with the same.',
    needs: ['Depth and emotional honesty', 'Loyalty without exceptions', 'Privacy for the relationship', 'A partner who does not flinch at intensity'],
    tells: 'They look at you for a long time, ask the real questions and remember every answer. Scorpio’s attention is intense and focused.',
    shadow: 'Jealousy and control. Scorpio can keep score, test partners, or go cold to protect itself. Betrayal is rarely forgiven.',
    faq: [
      { q: 'Who is the best match for Scorpio?', a: 'Cancer and Pisces share the water and the depth. Virgo and Capricorn offer loyalty and steadiness. Taurus, the opposite sign, is the most magnetic and possessive pair.' },
      { q: 'Who is the hardest match for Scorpio?', a: 'Leo and Aquarius square Scorpio. All are fixed signs with strong wills. It can be electric, but only with honesty about power and jealousy.' },
      { q: 'How do you earn a Scorpio’s trust?', a: 'Be consistent, keep their secrets and tell the truth, even the uncomfortable parts. Scorpio trusts people who do not play games.' },
    ],
    venus: {
      title: 'Love that goes all the way down',
      intro: 'Venus in Scorpio loves intensely and privately. You want a bond that changes you: deep trust, real intimacy and a partner who sees your darkness and stays.',
      attracts: 'Mystery, depth, emotional honesty and a certain magnetic gaze.',
      gives: 'Fierce loyalty, passion and the rare experience of being truly known.',
      needs: 'Complete trust, emotional honesty and exclusivity.',
      shadow: 'Jealousy, testing partners, and holding on to hurt as a form of protection.',
      tip: 'Trust can be given in steps. You do not have to control love to keep it.',
      faq: [
        { q: 'What is Venus in Scorpio attracted to?', a: 'Depth, mystery and emotional intensity. Venus in Scorpio wants a soul-level bond, not small talk.' },
        { q: 'Is Venus in Scorpio jealous?', a: 'It can be, because it loves so deeply. Honesty and clear commitment help Venus in Scorpio feel safe.' },
      ],
    },
  },
  {
    id: 'sagittarius', name: 'Sagittarius', glyph: '♐', element: 'fire', modality: 'mutable', ruler: 'Jupiter', dates: '22 November to 21 December',
    love: 'Sagittarius loves like a road trip. They want a partner who is also an adventure: someone to laugh with, travel with, argue about big ideas with. Freedom is not the opposite of love for Sagittarius. It is part of it.',
    needs: ['Freedom and trust', 'Humour and honesty', 'Shared adventures and growth', 'A partner with their own life'],
    tells: 'They invite you along: to a trip, a class, a plan for next year. Sagittarius shows love by sharing their world.',
    shadow: 'Restlessness and bluntness. Sagittarius can run from the boring parts of love, and sometimes says the true thing in the most tactless way.',
    faq: [
      { q: 'Who is the best match for Sagittarius?', a: 'Aries and Leo share the fire and the appetite for life. Libra and Aquarius bring ideas and space. Gemini, the opposite sign, is the curious, chatty pair.' },
      { q: 'Who is the hardest match for Sagittarius?', a: 'Virgo and Pisces square Sagittarius. Virgo wants structure, Pisces wants emotional closeness, and Sagittarius wants the open road. It works when freedom and care are both respected.' },
      { q: 'Do Sagittarius commit?', a: 'Yes, when commitment feels like a shared adventure instead of a cage. Give a Sagittarius space and they come back by choice.' },
    ],
    venus: {
      title: 'Love with the windows open',
      intro: 'Venus in Sagittarius loves freely and generously. You fall for people who make life bigger: new places, new ideas, big laughs. A relationship has to feel like growth, not like a closed room.',
      attracts: 'Humour, optimism, honesty and people from other places and other worlds.',
      gives: 'Fun, encouragement and a love that makes the other person braver.',
      needs: 'Freedom, trust and a partner who wants to explore with you.',
      shadow: 'Leaving when it gets heavy, or promising more than you can keep in the moment.',
      tip: 'The biggest adventure can be staying and getting to know one person deeply.',
      faq: [
        { q: 'What is Venus in Sagittarius attracted to?', a: 'Adventure, humour, honesty and open minds. Venus in Sagittarius loves partners who expand their world.' },
        { q: 'Is Venus in Sagittarius afraid of commitment?', a: 'Not of commitment, but of feeling trapped. With enough freedom and trust, Venus in Sagittarius is loyal and generous.' },
      ],
    },
  },
  {
    id: 'capricorn', name: 'Capricorn', glyph: '♑', element: 'earth', modality: 'cardinal', ruler: 'Saturn', dates: '22 December to 19 January',
    love: 'Capricorn loves like an investment. Slow, serious, built to last. They show love by showing up, making plans and taking responsibility. Under the composure is a dry sense of humour and a big heart that opens only for people who prove they stay.',
    needs: ['Respect and reliability', 'A partner with ambition of their own', 'Clear commitments', 'Patience while they let you in'],
    tells: 'They talk about the future with you in it. They introduce you properly, make time in a busy schedule and keep their word.',
    shadow: 'Coldness under stress and work before love. Capricorn can control feelings so well that a partner feels shut out.',
    faq: [
      { q: 'Who is the best match for Capricorn?', a: 'Taurus and Virgo share the earth and the long view. Scorpio and Pisces bring the depth and softness Capricorn needs. Cancer, the opposite sign, is the pair of home and world.' },
      { q: 'Who is the hardest match for Capricorn?', a: 'Aries and Libra square Capricorn. Aries is too impulsive, Libra too indecisive for Capricorn’s taste. It works with respect for each other’s pace.' },
      { q: 'How does a Capricorn show love?', a: 'Through reliability, planning, practical help and making you part of their long-term plans.' },
    ],
    venus: {
      title: 'Love built to last',
      intro: 'Venus in Capricorn loves with intention. You are not interested in games. You want a partner you can build a life with, and you show love through loyalty, effort and keeping your word.',
      attracts: 'Maturity, ambition, competence and people with a quiet, dry wit.',
      gives: 'Stability, commitment and a love that grows stronger every year.',
      needs: 'Respect, reliability and a partner who takes the relationship seriously.',
      shadow: 'Holding back emotion, treating love as a duty, or choosing status over feeling.',
      tip: 'Let yourself be soft before it is safe. Love is not a contract.',
      faq: [
        { q: 'What is Venus in Capricorn attracted to?', a: 'Maturity, ambition and reliability. Venus in Capricorn is drawn to people with direction and integrity.' },
        { q: 'Is Venus in Capricorn romantic?', a: 'Yes, in a steady way. Venus in Capricorn shows romance through commitment, effort and planning a shared future.' },
      ],
    },
  },
  {
    id: 'aquarius', name: 'Aquarius', glyph: '♒', element: 'air', modality: 'fixed', ruler: 'Saturn and Uranus', dates: '20 January to 18 February',
    love: 'Aquarius wants to be loved as they are, odd parts included. Friendship comes first, then everything else. They need a partner who is also a fellow thinker, and a relationship with room for both people to stay themselves.',
    needs: ['Freedom and individuality', 'Friendship and shared ideas', 'Honesty without drama', 'A partner who is not threatened by their difference'],
    tells: 'They share their strange interests with you, make you part of their group and talk to you about the future of everything.',
    shadow: 'Detachment. Aquarius can retreat into the head when feelings get big and may seem distant exactly when a partner needs warmth.',
    faq: [
      { q: 'Who is the best match for Aquarius?', a: 'Gemini and Libra share the air and the love of ideas. Aries and Sagittarius bring energy and freedom. Leo, the opposite sign, is the pull between the crowd and the spotlight.' },
      { q: 'Who is the hardest match for Aquarius?', a: 'Taurus and Scorpio square Aquarius. All are fixed signs: Taurus wants routine, Scorpio wants emotional merging, Aquarius wants space.' },
      { q: 'How do you get an Aquarius to open up?', a: 'Be a friend first. Give them space, respect their independence and let emotional closeness grow at their pace.' },
    ],
    venus: {
      title: 'Love with room to breathe',
      intro: 'Venus in Aquarius loves as a friend first. You fall for minds, ideals and people who are different. The best relationship for you is two free people choosing each other again and again.',
      attracts: 'Originality, intelligence, independence and people who do not fit the template.',
      gives: 'Acceptance, loyalty as a friend and a love that lets the other person be fully themselves.',
      needs: 'Space, honesty and a partner who does not try to change you.',
      shadow: 'Keeping people at arm’s length, or intellectualising feelings instead of feeling them.',
      tip: 'Closeness will not cost you your freedom. Let someone in a little further.',
      faq: [
        { q: 'What is Venus in Aquarius attracted to?', a: 'Originality, intelligence and independence. Venus in Aquarius wants a partner who is also a friend.' },
        { q: 'Why does Venus in Aquarius seem distant?', a: 'Venus in Aquarius needs space and processes feelings through the head first. It is not a lack of love, just a different rhythm.' },
      ],
    },
  },
  {
    id: 'pisces', name: 'Pisces', glyph: '♓', element: 'water', modality: 'mutable', ruler: 'Jupiter and Neptune', dates: '19 February to 20 March',
    love: 'Pisces loves like a song you cannot stop playing. Romantic, intuitive, tender and completely devoted, Pisces feels what a partner feels before it is said. The risk is loving the dream of someone more than the person.',
    needs: ['Tenderness and emotional safety', 'Romance, music and imagination', 'A partner who is gentle with their sensitivity', 'Some structure they do not have to create alone'],
    tells: 'They write to you, make you playlists, remember your dreams and seem to know how you feel without asking.',
    shadow: 'Escapism and self-sacrifice. Pisces may avoid conflict, lose itself in a partner or see what it wants to see instead of what is there.',
    faq: [
      { q: 'Who is the best match for Pisces?', a: 'Cancer and Scorpio share the water and the emotional depth. Taurus and Capricorn give the grounding Pisces needs. Virgo, the opposite sign, is the pair of care and devotion.' },
      { q: 'Who is the hardest match for Pisces?', a: 'Gemini and Sagittarius square Pisces. Both are restless and light where Pisces is deep. It works with patience and honest tenderness.' },
      { q: 'How do you know a Pisces is in love?', a: 'They become softer around you, open up their inner world and make romantic gestures that feel like they came from a dream.' },
    ],
    venus: {
      title: 'Love like a dream',
      intro: 'Venus is exalted in Pisces: love at its most romantic, forgiving and spiritual. You love unconditionally, feel everything and can see the best in someone even when they cannot.',
      attracts: 'Sensitivity, creativity, kindness and people with a bit of sadness in their eyes.',
      gives: 'Compassion, devotion and a love that feels like being understood without words.',
      needs: 'Tenderness, emotional safety and a partner who is honest and kind.',
      shadow: 'Rescuing people, losing your boundaries, or loving a fantasy instead of a real person.',
      tip: 'Love with open eyes. Your kindness deserves someone who gives it back.',
      faq: [
        { q: 'What is Venus in Pisces attracted to?', a: 'Sensitivity, creativity and emotional depth. Venus in Pisces is drawn to soulful, gentle people.' },
        { q: 'Is Venus in Pisces too idealistic?', a: 'It can be. Venus in Pisces loves deeply and sees the best in people, so clear boundaries help it love well.' },
      ],
    },
  },
];

export const findSign = (id: string) => SIGNS.find((s) => s.id === id);
