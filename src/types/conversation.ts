/**
 * Conversation Domain Type Definitions
 * Types specific to conversation flow and business logic
 */

/**
 * Conversation states for user registration flow and menu navigation
 */
export enum ConversationState {
  NEW_USER = "new_user",                      // Brand new user, need to ask for name
  AWAITING_NAME = "awaiting_name",            // Already asked, waiting for name response
  REGISTERED = "registered",                  // User exists in DB, showing main menu
  WALK_IN_REQUEST = "walk_in_request",        // User selected "Atenderme ahora"
  SCHEDULING = "scheduling",                  // User selected "Agendar" - initial state
  SCHEDULING_DATE = "scheduling_date",        // Waiting for date input from user
  SCHEDULING_TIME_SLOT = "scheduling_time_slot", // Waiting for time slot selection
  SCHEDULING_CONFIRM = "scheduling_confirm",  // Waiting for final confirmation
  AGENT_REQUEST = "agent_request",            // User selected "Conversar con alguien"
  APPOINTMENT_CANCEL_CONFIRM = "appointment_cancel_confirm", // Waiting for cancellation confirmation
}

/**
 * Scheduling context data stored during the scheduling flow
 * Stored in-memory during conversation
 */
export interface SchedulingContext {
  state: ConversationState;    // Current scheduling state
  date?: string;               // ISO date string (YYYY-MM-DD)
  timeSlot?: string;           // Selected time slot (e.g., "10:00-11:00")
  timePeriod?: "mañana" | "tarde" | "noche"; // Preferred time period
  availableSlots?: string[];   // Available time slots for selected date
  requestedTime?: string;      // User's originally requested time if unavailable
}

