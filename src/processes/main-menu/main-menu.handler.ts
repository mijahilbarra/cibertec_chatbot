/**
 * Main Menu Process Handler
 * Handles main menu display and routing for registered users
 */

import { getOrCreateUser } from "../../entities/user";
import { getActiveAppointments } from "../../entities/appointment";
import type { ButtonConfig } from "../../services/whatsapp";
import { handleWalkInRequest } from "../walk-in";
import { handleAgentRequest } from "../agent-request";

/**
 * Temporary in-memory store for tracking conversation contexts
 * Key: phone number, Value: context state (e.g., "APPOINTMENT_CANCEL_CONFIRM", "SCHEDULING")
 * 
 * Note: In production, consider using Redis or Firestore for persistence
 */
export const conversationContexts = new Map<string, string>();

/**
 * Handle registered user's messages
 * Routes based on menu selections or text commands
 * 
 * This is imported and called by other processes for routing
 */
export async function handleRegisteredUser(
  phone: string, 
  message: string,
  buttonId?: string,
  schedulingFlowHandler?: (phone: string, message: string, buttonId?: string) => Promise<string>,
  cancelConfirmHandler?: (phone: string, message: string, buttonId?: string) => Promise<string>,
  viewAppointmentHandler?: (phone: string) => Promise<string>,
  cancelRequestHandler?: (phone: string) => Promise<string>,
  schedulingRequestHandler?: (phone: string) => Promise<string>
): Promise<string> {
  // Get user data for context
  const { userId, userData } = await getOrCreateUser(phone);
  const userName = userData?.name || "Usuario";
  
  // Check if user is in a special conversation context
  const context = conversationContexts.get(phone);
  
  // Handle scheduling flow if user is in scheduling context
  if (context === "SCHEDULING" && schedulingFlowHandler) {
    return await schedulingFlowHandler(phone, message, buttonId);
  }
  
  // Handle appointment cancellation confirmation
  if (context === "APPOINTMENT_CANCEL_CONFIRM" && cancelConfirmHandler) {
    conversationContexts.delete(phone); // Clear context
    return await cancelConfirmHandler(phone, message, buttonId);
  }
  
  // Check if this is a button response
  if (buttonId) {
    // Handle menu button click
    if (buttonId === "menu") {
      return "__SEND_MAIN_MENU__|¿Qué necesitas?";
    }
    return await routeMenuSelection(
      buttonId, 
      phone, 
      userId, 
      userName,
      viewAppointmentHandler,
      cancelRequestHandler,
      schedulingRequestHandler
    );
  }
  
  // Parse message for commands or intents
  const lowerMessage = message.toLowerCase().trim();
  
  // Handle help command
  if (lowerMessage.startsWith("/help") || lowerMessage === "ayuda") {
    return getHelpMessage();
  }
  
  // Handle menu command - trigger interactive menu
  if (lowerMessage.startsWith("/menu") || lowerMessage === "menu") {
    return "__SEND_MAIN_MENU__|¿Qué necesitas?";
  }
  
  // Intent detection based on keywords
  if (lowerMessage.includes("ahora") || lowerMessage.includes("atender")) {
    return await handleWalkInRequest(phone, userId, userName);
  }
  
  if (lowerMessage.includes("agendar") || lowerMessage.includes("reserva") || lowerMessage.includes("turno")) {
    if (schedulingRequestHandler) {
      return await schedulingRequestHandler(phone);
    }
  }
  
  if (lowerMessage.includes("ver reserva") || lowerMessage.includes("mi reserva")) {
    if (viewAppointmentHandler) {
      return await viewAppointmentHandler(phone);
    }
  }
  
  if (lowerMessage.includes("cancelar")) {
    if (cancelRequestHandler) {
      const response = await cancelRequestHandler(phone);
      if (response.includes("Confirmar Cancelación")) {
        conversationContexts.set(phone, "APPOINTMENT_CANCEL_CONFIRM");
      }
      return response;
    }
  }
  
  if (lowerMessage.includes("humano") || lowerMessage.includes("persona") || lowerMessage.includes("ayuda")) {
    return await handleAgentRequest(phone);
  }
  
  // Default response - show menu again
  return `__SEND_MAIN_MENU__|Hola ${userName}, ¿qué necesitas?`;
}

/**
 * Get help message with available commands
 */
function getHelpMessage(): string {
  return `🤖 *Comandos disponibles:*\n\n` +
    `• menu - Ver el menú principal\n` +
    `• ayuda - Ver este mensaje\n\n` +
    `También puedes escribir directamente lo que necesitas y te ayudaré.`;
}

/**
 * Route menu button selection to appropriate handler
 */
async function routeMenuSelection(
  buttonId: string, 
  phone: string, 
  userId: string, 
  userName: string,
  viewAppointmentHandler?: (phone: string) => Promise<string>,
  cancelRequestHandler?: (phone: string) => Promise<string>,
  schedulingRequestHandler?: (phone: string) => Promise<string>
): Promise<string> {
  switch (buttonId) {
    case "walk_in":
      return await handleWalkInRequest(phone, userId, userName);
    case "schedule":
      if (schedulingRequestHandler) {
        return await schedulingRequestHandler(phone);
      }
      return "__SEND_MAIN_MENU__|Opción no disponible. ¿Qué necesitas?";
    case "agent":
      return await handleAgentRequest(phone);
    case "view_appointment":
      if (viewAppointmentHandler) {
        return await viewAppointmentHandler(phone);
      }
      return "__SEND_MAIN_MENU__|Opción no disponible. ¿Qué necesitas?";
    case "cancel_appointment":
      if (cancelRequestHandler) {
        const response = await cancelRequestHandler(phone);
        // Set context to wait for confirmation if cancellation was requested
        if (response.includes("Confirmar Cancelación")) {
          conversationContexts.set(phone, "APPOINTMENT_CANCEL_CONFIRM");
        }
        return response;
      }
      return "__SEND_MAIN_MENU__|Opción no disponible. ¿Qué necesitas?";
    default:
      return "__SEND_MAIN_MENU__|Opción no válida. ¿Qué necesitas?";
  }
}

/**
 * Get main menu button configuration
 * Returns different buttons based on whether user has an active appointment
 */
export async function getMainMenuButtons(phone: string): Promise<ButtonConfig[]> {
  try {
    const activeAppointments = await getActiveAppointments(phone);
    const hasActiveAppointment = activeAppointments.length > 0;
    
    if (hasActiveAppointment) {
      // User has an active appointment - show appointment management options
      return [
        {
          id: "view_appointment",
          title: "Ver reserva",
        },
        {
          id: "cancel_appointment",
          title: "Cancelar reserva",
        },
        {
          id: "agent",
          title: "Hablar con alguien",
        },
      ];
    } else {
      // User has no active appointment - show standard menu
      return [
        {
          id: "walk_in",
          title: "Atenderme ahora",
        },
        {
          id: "schedule",
          title: "Agendar",
        },
        {
          id: "agent",
          title: "Hablar con alguien",
        },
      ];
    }
  } catch (error) {
    console.error("Error getting main menu buttons:", error);
    // Return default menu on error
    return [
      {
        id: "walk_in",
        title: "Atenderme ahora",
      },
      {
        id: "schedule",
        title: "Agendar",
      },
      {
        id: "agent",
        title: "Hablar con alguien",
      },
    ];
  }
}

/**
 * Check if user has active appointment
 * Helper function for other parts of the system
 */
export async function hasActiveAppointment(phone: string): Promise<boolean> {
  try {
    const activeAppointments = await getActiveAppointments(phone);
    return activeAppointments.length > 0;
  } catch (error) {
    console.error("Error checking active appointments:", error);
    return false;
  }
}

