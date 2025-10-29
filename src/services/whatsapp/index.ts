/**
 * WhatsApp Service Barrel Export
 * External WhatsApp Business API integration
 */

// WhatsApp API Types
export type {
  IncomingMessage,
  InteractiveReply,
  ButtonConfig,
  ListRowConfig,
  ListSectionConfig
} from "./whatsapp.types";

// WhatsApp API Service Functions
export {
  sendWhatsappTextMessage,
  sendInteractiveButtonMessage,
  sendInteractiveListMessage
} from "./whatsapp.service";

