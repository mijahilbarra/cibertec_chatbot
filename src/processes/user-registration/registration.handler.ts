/**
 * User Registration Process Handler
 * Handles new user onboarding and name collection
 */

import { updateUserName } from "../../entities/user";

/**
 * Temporary in-memory store for users awaiting registration.
 * Key: phone number, Value: suggested name from WhatsApp
 * 
 * Note: In production, consider using Redis or Firestore for persistence
 * across function cold starts.
 */
export const pendingRegistrations = new Map<string, string>();

/**
 * Handle new user (first interaction)
 * Asks for name confirmation using WhatsApp profile name
 */
export async function handleNewUser(
  phone: string,
  profileName?: string
): Promise<string> {
  const suggestedName = profileName || "Usuario";
  
  // Store suggested name in memory for next interaction
  pendingRegistrations.set(phone, suggestedName);
  
  return `Veo que tu usuario es ${suggestedName}. ¿O cómo te gustaría que te llame?`;
}

/**
 * Handle user's response to name confirmation
 * Processes the user's name choice and registers them
 * Returns a special marker to trigger main menu display
 */
export async function handleNameResponse(phone: string, response: string): Promise<string> {
  const suggestedName = pendingRegistrations.get(phone) || "Usuario";
  const responseText = response.trim().toLowerCase();
  
  let finalName: string;

  // Check if user confirmed the suggested name
  if (responseText === "si" || responseText === "sí" || responseText === "yes") {
    finalName = suggestedName;
  } else {
    // User provided a custom name
    finalName = response.trim();
  }

  // Update user name in database (user document already created)
  await updateUserName(phone, finalName);
  
  // Clear pending registration
  pendingRegistrations.delete(phone);
  
  // Return marker that tells processor to send interactive menu
  return `__SEND_MAIN_MENU__|¡Perfecto, ${finalName}! Bienvenido a Perro Suelto Barber Shop. ¿Qué necesitas?`;
}

