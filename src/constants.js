export const BOOKING_STATUSES = ["Pending", "Confirmed", "Cancelled", "Completed"];

// Which status can change into which (enforced in services/db.js)
export const ALLOWED_TRANSITIONS = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Completed", "Cancelled"],
  Cancelled: [],
  Completed: [],
};

// Statuses that use up seats on a departure date
export const ACTIVE_BOOKING_STATUSES = ["Pending", "Confirmed", "Completed"];

export const MAX_TRAVELERS = 10;
export const CANCEL_NOTICE_DAYS = 7; // user can cancel a Confirmed booking up to 7 days before travel
export const TOUR_CATEGORIES = ["Mountains", "Beach", "City", "Culture", "Adventure"];
export const PAGE_SIZE = 6;
