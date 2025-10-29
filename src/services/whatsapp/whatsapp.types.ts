/**
 * WhatsApp API Type Definitions
 * Types specific to WhatsApp Business API integration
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

