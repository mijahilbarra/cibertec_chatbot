/**
 * User Type Definitions
 * Types related to chatbot users and user management
 */

/**
 * Chatbot user from Firestore
 * Collection: chatbot_users/{userId}
 */
export interface ChatbotUser {
  phone: string;           // User's phone number in E.164 format
  name: string;            // User's registered name
  createdAt: string;       // User creation timestamp
  lastInteraction: string; // Last interaction timestamp
}

