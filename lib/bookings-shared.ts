// Booking labels used in the browser and on the server (no server-only imports here).
import type { BookingStatus, OfferKind } from './bookings';

export const STATUS_SHORT: Record<BookingStatus, string> = {
  pending_payment: 'Not paid', requested: 'Waiting for a yes', accepted: 'Confirmed', delivered: 'Done',
  completed: 'Done and paid out', issue: 'Problem reported', declined: 'Declined, refunded', expired: 'No answer, refunded',
  canceled: 'Canceled', refunded: 'Refunded',
};
export const money = (cents: number) => `€${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

/** Sessions with a date and time: live video and in person. */
export const timed = (kind: OfferKind) => kind === 'live' || kind === 'in_person';
/** Short line under an offer: "45 min · live video", "60 min · in person, Utrecht", "Written reading". */
export const offerLine = (o: { kind: OfferKind; minutes: number | null; place?: string | null }) =>
  o.kind === 'live' ? `${o.minutes} min · live video`
    : o.kind === 'in_person' ? `${o.minutes} min · in person${o.place ? `, ${o.place}` : ''}`
    : 'Written reading';
