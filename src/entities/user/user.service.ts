/**
 * User Service
 * Handles user management operations in Firestore
 * 
 * Database Structure:
 * chatbot_users/{userId}/
 *   - phone: string
 *   - name: string
 *   - createdAt: Timestamp
 *   - lastInteraction: Timestamp
 */

import { getFirestore, Timestamp } from "firebase-admin/firestore";
import type { ChatbotUser } from "./user.types";

/**
 * Get or create user document by phone number.
 * If user doesn't exist, creates a new document with phone only (name will be set later).
 * Returns both the user document ID and the user data.
 */
export async function getOrCreateUser(phone: string): Promise<{
  userId: string;
  userData: ChatbotUser | null;
}> {
  const db = getFirestore();
  
  // Try to find existing user
  const snapshot = await db
    .collection("chatbot_users")
    .where("phone", "==", phone)
    .limit(1)
    .get();

  if (!snapshot.empty) {
    const userData = snapshot.docs[0].data() as ChatbotUser;
    
    // Check if user is fully registered (has name)
    const isRegistered = userData.name && userData.name.trim() !== "";
    
    return {
      userId: snapshot.docs[0].id,
      userData: isRegistered ? userData : null,
    };
  }

  // Create new user document
  const now = Timestamp.now();
  const userRef = await db.collection("chatbot_users").add({
    phone,
    name: "", // Will be set later
    createdAt: now,
    lastInteraction: now,
  });

  return {
    userId: userRef.id,
    userData: null, // Not registered yet
  };
}

/**
 * Update user's name after registration.
 * Also updates lastInteraction timestamp.
 */
export async function updateUserName(phone: string, name: string): Promise<void> {
  const db = getFirestore();
  const snapshot = await db
    .collection("chatbot_users")
    .where("phone", "==", phone)
    .limit(1)
    .get();

  if (!snapshot.empty) {
    await snapshot.docs[0].ref.update({
      name,
      lastInteraction: Timestamp.now(),
    });
  }
}

/**
 * Update user's last interaction timestamp.
 */
export async function updateUserLastInteraction(phone: string): Promise<void> {
  const db = getFirestore();
  const snapshot = await db
    .collection("chatbot_users")
    .where("phone", "==", phone)
    .limit(1)
    .get();

  if (!snapshot.empty) {
    await snapshot.docs[0].ref.update({
      lastInteraction: Timestamp.now(),
    });
  }
}

