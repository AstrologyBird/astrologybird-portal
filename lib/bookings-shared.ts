// Booking labels used in the browser and on the server (no server-only imports here).
import type { BookingStatus } from './bookings';

export const STATUS_SHORT: Record<BookingStatus, string> = {
  pending_payment: 'Not paid', requested: 'Waiting for a yes', accepted: 'Confirmed', delivered: 'Done',
  completed: 'Done and paid out', issue: 'Problem reported', declined: 'Declined, refunded', expired: 'No answer, refunded',
  canceled: 'Canceled', refunded: 'Refunded',
};
export const money = (cents: number) => `€${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
