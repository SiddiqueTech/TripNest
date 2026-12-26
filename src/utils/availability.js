import { ACTIVE_BOOKING_STATUSES } from "../constants";
import { todayISO } from "./format";

export function bookedSeats(bookings, tourId, date) {
  return bookings
    .filter(
      (b) =>
        b.tourId === tourId &&
        b.travelDate === date &&
        ACTIVE_BOOKING_STATUSES.includes(b.status)
    )
    .reduce((sum, b) => sum + b.travelerCount, 0);
}

export function seatsLeft(tour, date, bookings) {
  const liveAvailability = tour.availability?.find((departure) => departure.date === date);
  if (liveAvailability) return Math.max(0, Number(liveAvailability.seatsLeft) || 0);
  return Math.max(0, Number(tour.capacity) - bookedSeats(bookings, tour.id, date));
}

export function upcomingDates(tour) {
  const today = todayISO();
  return [...(tour.availableDates || [])].filter((d) => d >= today).sort();
}
