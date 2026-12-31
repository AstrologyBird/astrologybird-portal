import extra from './oracle-deck-extra.json';
import deck from './oracle-deck.json';
import type { Locale } from './i18n';

export type DeckCard = (typeof deck)[number];
export const CARDS: DeckCard[] = deck;
export const SUITES = ['signs', 'planets', 'soulpoints'] as const;
export const findCard = (id: string) => CARDS.find((c) => c.id === id);
export const cardPath = (id: string) => `/cards/${id}`;
export const cardText = (card: DeckCard, lang: Locale) => card[lang];

type Extra = { tarot: { roman: string; en: string; nl: string } | null; element: string | null; modality: string | null; ruler: string | null; dates: string | null; soul: { en: string; nl: string } };
export const cardExtra = (id: string) => (extra as Record<string, Extra>)[id];
