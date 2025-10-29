/**
 * Chat Entity
 * Barrel export for chat-related types and services
 */

// Export types
export type { ChatRole, ChatMessage } from "./chat.types";

// Export services
export { 
  saveChatMessage, 
  getChatHistory 
} from "./chat.service";

