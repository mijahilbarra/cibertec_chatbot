/**
 * Chat and Message Type Definitions
 * Types related to chat history and messaging
 */

import { Timestamp } from "firebase-admin/firestore";

/**
 * Chat message role
 * Indicates who sent the message
 */
export type ChatRole = "user" | "bot";

/**
 * Chat message structure
 * Stored in chatbot_users/{userId}/chat/{chatId}/messages array
 */
export interface ChatMessage {
  role: ChatRole;          // Who sent the message
  message: string;         // Message content
  timestamp: Timestamp;    // When the message was sent
}

