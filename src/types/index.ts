/**
 * Types Barrel Export
 * Domain-specific conversation types
 * 
 * Note: Entity-specific types (User, Chat, Appointment) are in src/entities/
 * Note: WhatsApp API types are in src/services/whatsapp/
 */

// Conversation Domain Types
export type {
  SchedulingContext
} from "./conversation";

export { ConversationState } from "./conversation";

