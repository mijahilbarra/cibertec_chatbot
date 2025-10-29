/**
 * Appointment Entity
 * Barrel export for appointment-related types and services
 */

// Export types
export type { 
  Appointment, 
  AppointmentStatus, 
  AppointmentType 
} from "./appointment.types";

export type {
  TimeSlotConfig
} from "./appointment.timeslots";

// Export services
export { 
  createAppointment,
  getAvailableSlots,
  getUserAppointments,
  getActiveAppointments,
  cancelAppointment,
  updateAppointmentStatus,
  getAppointmentById,
  isSlotAvailable
} from "./appointment.service";

// Export timeslot configuration and utilities
export {
  TIME_SLOTS,
  ALL_TIME_SLOTS,
  BUSINESS_HOURS,
  getTimeSlotsByPeriod,
  mapTimePeriodKeyword,
  formatTimeSlotForDisplay,
  isDateWithinBookingRange,
  isTimeSlotBookable
} from "./appointment.timeslots";

