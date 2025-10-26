/**
 * Time Slot Configuration for Appointment Scheduling
 * Defines available time slots grouped by period of the day
 */

export interface TimeSlotConfig {
  mañana: string[];
  tarde: string[];
  noche: string[];
}

/**
 * Available time slots organized by period
 * Each slot is 1 hour long
 */
export const TIME_SLOTS: TimeSlotConfig = {
  mañana: ["10:00-11:00", "11:00-12:00", "12:00-13:00"],
  tarde: ["14:00-15:00", "15:00-16:00", "16:00-17:00", "17:00-18:00"],
  noche: ["18:00-19:00", "19:00-20:00", "20:00-21:00"],
};

/**
 * All time slots in order (for reference)
 */
export const ALL_TIME_SLOTS: string[] = [
  ...TIME_SLOTS.mañana,
  ...TIME_SLOTS.tarde,
  ...TIME_SLOTS.noche,
];

/**
 * Business hours configuration
 */
export const BUSINESS_HOURS = {
  openingTime: "10:00",
  closingTime: "21:00",
  maxAdvanceBookingDays: 30, // Maximum days in advance a user can book
  minAdvanceBookingHours: 2, // Minimum hours in advance for booking
};

/**
 * Get time slots for a specific period
 */
export function getTimeSlotsByPeriod(period: "mañana" | "tarde" | "noche"): string[] {
  return TIME_SLOTS[period] || [];
}

/**
 * Map time period keywords to period types
 */
export function mapTimePeriodKeyword(keyword: string): "mañana" | "tarde" | "noche" | null {
  const lowerKeyword = keyword.toLowerCase();
  
  if (lowerKeyword.includes("mañana") || lowerKeyword.includes("morning")) {
    return "mañana";
  }
  
  if (lowerKeyword.includes("tarde") || lowerKeyword.includes("afternoon")) {
    return "tarde";
  }
  
  if (lowerKeyword.includes("noche") || lowerKeyword.includes("night") || lowerKeyword.includes("evening")) {
    return "noche";
  }
  
  return null;
}

/**
 * Convert 24h time to 12h format for display
 */
export function formatTimeSlotForDisplay(timeSlot: string): string {
  const [start, end] = timeSlot.split('-');
  return `${convertTo12Hour(start)} - ${convertTo12Hour(end)}`;
}

function convertTo12Hour(time24: string): string {
  const [hourStr, minute] = time24.split(':');
  const hour = parseInt(hourStr);
  
  if (hour === 0) return `12:${minute} AM`;
  if (hour < 12) return `${hour}:${minute} AM`;
  if (hour === 12) return `12:${minute} PM`;
  return `${hour - 12}:${minute} PM`;
}

/**
 * Check if a date is within business booking range
 */
export function isDateWithinBookingRange(date: Date): boolean {
  const now = new Date();
  const maxDate = new Date();
  maxDate.setDate(now.getDate() + BUSINESS_HOURS.maxAdvanceBookingDays);
  
  // Check if date is in the past
  if (date < now) {
    return false;
  }
  
  // Check if date is too far in the future
  if (date > maxDate) {
    return false;
  }
  
  return true;
}

/**
 * Check if a specific time slot can be booked (not too soon)
 */
export function isTimeSlotBookable(date: Date, timeSlot: string): boolean {
  const [startTime] = timeSlot.split('-');
  const [hour, minute] = startTime.split(':').map(Number);
  
  const appointmentDateTime = new Date(date);
  appointmentDateTime.setHours(hour, minute, 0, 0);
  
  const now = new Date();
  const minBookingTime = new Date(now.getTime() + BUSINESS_HOURS.minAdvanceBookingHours * 60 * 60 * 1000);
  
  return appointmentDateTime >= minBookingTime;
}

