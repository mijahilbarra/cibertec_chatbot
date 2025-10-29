/**
 * Services Barrel Export
 * External API integration services
 * 
 * Note: Entity-specific services (User, Chat, Appointment) are in src/entities/
 */

// WhatsApp Service (External API)
export type {
  IncomingMessage,
  InteractiveReply,
  ButtonConfig,
  ListRowConfig,
  ListSectionConfig
} from "./whatsapp";

export {
  sendWhatsappTextMessage,
  sendInteractiveButtonMessage,
  sendInteractiveListMessage
} from "./whatsapp";

// Gemini Service (External AI API)
export {
  callGeminiWithStructuredOutput,
  extractDateTimeFromMessage
} from "./gemini";

