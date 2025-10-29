/**
 * Walk-In Process Handler
 * Handles immediate appointment requests
 */

import { createAppointment } from "../../entities/appointment";
import { Timestamp } from "firebase-admin/firestore";

/**
 * Handle "Atenderme ahora" - Walk-in request
 * Creates an immediate walk-in appointment for the user
 */
export async function handleWalkInRequest(phone: string, userId: string, userName: string): Promise<string> {
  try {
    // Create walk-in appointment with current timestamp
    const now = Timestamp.now();
    const timeSlot = "walk-in"; // Walk-in appointments don't have specific time slots
    
    await createAppointment(
      userId,
      phone,
      userName,
      now,
      timeSlot,
      "walk-in"
    );
    
    return `__SEND_BUTTON_MENU__|Listo ${userName}, un barbero te estará llamando. ¡Atento! 💈\n\n` +
      `📍 Recuerda: Si llegas a tiempo tienes 10% de descuento.\n` +
      `⏰ Si demoras más de 10 minutos, no aseguramos reservarte el turno.|menu:Ver menú`;
  } catch (error) {
    console.error("Error creating walk-in appointment:", error);
    return `__SEND_BUTTON_MENU__|Lo siento, hubo un error al crear tu turno. Por favor intenta nuevamente.|menu:Ver menú`;
  }
}

