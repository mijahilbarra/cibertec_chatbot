/**
 * Conversation State Management
 * Determines the current state of a user's conversation
 */

import { ConversationState } from "../types/whatsapp";
import { getOrCreateUser } from "../services/firestore";

/**
 * Temporary in-memory store for users awaiting registration.
 * Key: phone number, Value: suggested name from WhatsApp
 * 
 * Note: In production, consider using Redis or Firestore for persistence
 * across function cold starts.
 */
export const pendingRegistrations = new Map<string, string>();

/**
 * Get user's conversation state based on DB and memory state
 */
export async function getConversationState(phone: string): Promise<ConversationState> {
  // Get or create user (will auto-create if doesn't exist)
  const { userData } = await getOrCreateUser(phone);
  
  // If user data exists with name, they're registered
  if (userData) {
    return ConversationState.REGISTERED;
  }

  // Check if we already asked them for their name
  if (pendingRegistrations.has(phone)) {
    return ConversationState.AWAITING_NAME;
  }

  // Brand new user - never seen before
  return ConversationState.NEW_USER;
}

