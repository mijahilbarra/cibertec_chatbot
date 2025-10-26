import { Timestamp } from "firebase-admin/firestore";

/**
 * WhatsApp and Chatbot Type Definitions
 */

/**
 * Represents an incoming WhatsApp message from a user.
 */
export interface IncomingMessage {
  from: string;             // User's phone number in E.164 format (e.g., "+1234567890")
  messageId: string;        // WhatsApp message ID
  timestamp: string;        // Message timestamp
  text?: string;            // Text content (if type is text)
  type: string;             // Message type: text, image, audio, video, document, interactive, etc.
  profileName?: string;     // User's WhatsApp profile name
  interactive?: InteractiveReply;  // Interactive message reply data
}

/**
 * Interactive message reply data
 */
export interface InteractiveReply {
  type: "button_reply" | "list_reply";
  buttonReply?: {
    id: string;
    title: string;
  };
  listReply?: {
    id: string;
    title: string;
    description?: string;
  };
}

/**
 * Button configuration for interactive button messages
 */
export interface ButtonConfig {
  id: string;      // Unique button identifier (max 256 chars)
  title: string;   // Button text (max 20 chars)
}

/**
 * Row configuration for interactive list messages
 */
export interface ListRowConfig {
  id: string;           // Unique row identifier (max 200 chars)
  title: string;        // Row title (max 24 chars)
  description?: string; // Row description (max 72 chars)
}

/**
 * Section configuration for interactive list messages
 */
export interface ListSectionConfig {
  title?: string;           // Section title (max 24 chars)
  rows: ListRowConfig[];   // Rows in this section (min 1, max 10 per section)
}

/**
 * Chatbot user from Firestore
 */
export interface ChatbotUser {
  phone: string;
  name: string;
  createdAt: string;
  lastInteraction: string;
}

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
 * Chat message role
 */
export type ChatRole = "user" | "bot";


export type ChatMessage = {
  role: ChatRole;
  message: string;
  timestamp: Timestamp;
};

/**
 * Appointment status types
 */
export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";

/**
 * Appointment type
 */
export type AppointmentType = "walk-in" | "scheduled";

/**
 * Appointment document structure in Firestore
 * Collection: appointments/{appointmentId}
 */
export interface Appointment {
  userId: string;              // Reference to chatbot_users/{userId}
  phone: string;               // User's phone number for quick lookups
  userName: string;            // User's name at time of appointment
  date: Timestamp;             // Appointment date
  timeSlot: string;            // Time slot (e.g., "10:00-11:00")
  status: AppointmentStatus;   // Current status
  type: AppointmentType;       // Type of appointment
  createdAt: Timestamp;        // When appointment was created
  updatedAt: Timestamp;        // Last update timestamp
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