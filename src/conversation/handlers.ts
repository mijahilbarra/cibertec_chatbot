/**
 * Conversation Handlers
 * Each handler manages a specific conversation state
 */

import { 
  updateUserName, 
  createAppointment, 
  getActiveAppointments,
  cancelAppointment,
  getAppointmentById,
  getOrCreateUser,
  getAvailableSlots
} from "../services/firestore";
import { pendingRegistrations } from "./state";
import type { ButtonConfig, SchedulingContext, ListSectionConfig } from "../types/whatsapp";
import { Timestamp } from "firebase-admin/firestore";
import { extractDateTimeFromMessage } from "../services/gemini";
import { 
  TIME_SLOTS,
  ALL_TIME_SLOTS,
  formatTimeSlotForDisplay, 
  isDateWithinBookingRange,
  isTimeSlotBookable 
} from "../config/timeslots";

/**
 * Temporary in-memory store for tracking conversation contexts
 * Key: phone number, Value: context state (e.g., "APPOINTMENT_CANCEL_CONFIRM")
 * 
 * Note: In production, consider using Redis or Firestore for persistence
 */
export const conversationContexts = new Map<string, string>();

/**
 * Temporary in-memory store for scheduling context data
 * Key: phone number, Value: scheduling context (date, time preferences, etc.)
 * 
 * Note: In production, consider using Redis or Firestore for persistence
 */
export const schedulingContexts = new Map<string, SchedulingContext>();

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

/**
 * Handle registered user's messages
 * Routes based on menu selections or text commands
 */
export async function handleRegisteredUser(
  phone: string, 
  message: string,
  buttonId?: string
): Promise<string> {
  // Get user data for context
  const { userId, userData } = await getOrCreateUser(phone);
  const userName = userData?.name || "Usuario";
  
  // Check if user is in a special conversation context
  const context = conversationContexts.get(phone);
  
  // Handle scheduling flow if user is in scheduling context
  if (context === "SCHEDULING") {
    return await handleSchedulingFlow(phone, message, buttonId);
  }
  
  // Handle appointment cancellation confirmation
  if (context === "APPOINTMENT_CANCEL_CONFIRM") {
    conversationContexts.delete(phone); // Clear context
    return await handleCancelAppointmentConfirm(phone, message, buttonId);
  }
  
  // Check if this is a button response
  if (buttonId) {
    // Handle menu button click
    if (buttonId === "menu") {
      return "__SEND_MAIN_MENU__|¿Qué necesitas?";
    }
    return await routeMenuSelection(buttonId, phone, userId, userName);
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
    return await handleSchedulingRequest(phone);
  }
  
  if (lowerMessage.includes("ver reserva") || lowerMessage.includes("mi reserva")) {
    return await handleViewAppointment(phone);
  }
  
  if (lowerMessage.includes("cancelar")) {
    const response = await handleCancelAppointmentRequest(phone);
    if (response.includes("Confirmar Cancelación")) {
      conversationContexts.set(phone, "APPOINTMENT_CANCEL_CONFIRM");
    }
    return response;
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
  userName: string
): Promise<string> {
  switch (buttonId) {
    case "walk_in":
      return await handleWalkInRequest(phone, userId, userName);
    case "schedule":
      return await handleSchedulingRequest(phone);
    case "agent":
      return await handleAgentRequest(phone);
    case "view_appointment":
      return await handleViewAppointment(phone);
    case "cancel_appointment":
      const response = await handleCancelAppointmentRequest(phone);
      // Set context to wait for confirmation if cancellation was requested
      if (response.includes("Confirmar Cancelación")) {
        conversationContexts.set(phone, "APPOINTMENT_CANCEL_CONFIRM");
      }
      return response;
    default:
      return "__SEND_MAIN_MENU__|Opción no válida. ¿Qué necesitas?";
  }
}

/**
 * Handle "Atenderme ahora" - Walk-in request
 * Creates an immediate walk-in appointment for the user
 */
async function handleWalkInRequest(phone: string, userId: string, userName: string): Promise<string> {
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

/**
 * Handle "Agendar" - Schedule appointment request
 * Starts the scheduling conversation flow
 */
async function handleSchedulingRequest(phone: string): Promise<string> {
  // Initialize scheduling context
  schedulingContexts.set(phone, {
    state: "scheduling_date" as any,
  });
  
  conversationContexts.set(phone, "SCHEDULING");
  
  return `¡Genial! Vamos a agendarte un turno. 📅\n\n` +
    `¿Para cuándo quieres agendarte? Puedes decirme por ejemplo:\n` +
    `• "Mañana a las 3 de la tarde"\n` +
    `• "El viernes por la mañana"\n` +
    `• "El próximo lunes a las 5 pm"\n` +
    `• "El 25 de octubre por la tarde"\n\n` +
    `O simplemente escribe "cancelar" si cambiaste de opinión.`;
}

/**
 * Main router for scheduling conversation flow
 * Handles messages during the scheduling process
 */
export async function handleSchedulingFlow(phone: string, message: string, buttonId?: string): Promise<string> {
  const context = schedulingContexts.get(phone);
  
  if (!context) {
    // No scheduling context - should not happen
    conversationContexts.delete(phone);
    return "__SEND_MAIN_MENU__|Lo siento, algo salió mal. ¿Qué necesitas?";
  }
  
  // Check for cancellation (button or text)
  if (buttonId === "cancel_scheduling" || message.toLowerCase().trim() === "cancelar") {
    schedulingContexts.delete(phone);
    conversationContexts.delete(phone);
    return "__SEND_MAIN_MENU__|Entendido, cancelé el agendamiento. ¿Qué más necesitas?";
  }
  
  // Route based on current scheduling state
  if (context.state === "scheduling_date" as any) {
    return await handleSchedulingDateInput(phone, message);
  } else if (context.state === "scheduling_time_slot" as any) {
    return await handleSchedulingTimeSlotSelection(phone, message, buttonId);
  } else if (context.state === "scheduling_confirm" as any) {
    return await handleSchedulingConfirm(phone, message, buttonId);
  }
  
  // Unknown state - reset
  schedulingContexts.delete(phone);
  conversationContexts.delete(phone);
  return "__SEND_MAIN_MENU__|Lo siento, algo salió mal. ¿Qué necesitas?";
}

/**
 * Handle date input from user using Gemini AI
 * Processes natural language and extracts date/time information
 */
async function handleSchedulingDateInput(phone: string, message: string): Promise<string> {
  try {
    // Use Gemini to extract date/time from message
    console.log(`🤖 Processing date input from user: "${message}"`);
    const extraction = await extractDateTimeFromMessage(message);
    
    console.log("📊 Date/time extraction result:", JSON.stringify(extraction, null, 2));
    
    // Check if we got date information
    if (!extraction.hasDate) {
      return `No pude entender la fecha que mencionaste. 😅\n\n` +
        `¿Puedes intentar de nuevo? Por ejemplo:\n` +
        `• "Mañana a las 3"\n` +
        `• "El viernes por la tarde"\n` +
        `• "El 25 de octubre"\n\n` +
        `O escribe "cancelar" para volver al menú.`;
    }
    
    // Validate the date
    const requestedDate = new Date(extraction.date || "");
    if (!isDateWithinBookingRange(requestedDate)) {
      return `Lo siento, esa fecha no está disponible. 📅\n\n` +
        `Solo puedo agendar turnos desde mañana hasta 30 días en el futuro.\n\n` +
        `¿Qué otra fecha te vendría bien?`;
    }
    
    // Update context with date
    const context = schedulingContexts.get(phone)!;
    context.date = extraction.date || "";
    const validPeriods = ["mañana", "tarde", "noche"];
    context.timePeriod = (extraction.timePeriod && validPeriods.includes(extraction.timePeriod)) ? (extraction.timePeriod as "mañana" | "tarde" | "noche") : undefined;
    
    // If user specified a specific time, check if we can find a matching slot
    if (extraction.hasTime && extraction.time && extraction.time !== "") {
      // Try to find a matching time slot
      const requestedTimestamp = Timestamp.fromDate(requestedDate);
      const allSlots = await getAvailableSlots(requestedTimestamp, ALL_TIME_SLOTS);
      const matchingSlot = allSlots.find(slot => slot.includes(extraction.time!.substring(0, 5)));
      
      if (matchingSlot && isTimeSlotBookable(requestedDate, matchingSlot)) {
        // Direct match found - go to confirmation
        context.timeSlot = matchingSlot;
        context.state = "scheduling_confirm" as any;
        schedulingContexts.set(phone, context);
        
        return await showSchedulingConfirmation(phone, extraction.interpretedText);
      } else {
        // Time was requested but not available - acknowledge it
        const formattedTime = extraction.time.substring(0, 5);
        context.requestedTime = formattedTime; // Store for later message
      }
    }
    
    // Get available slots for the date
    const requestedTimestamp = Timestamp.fromDate(requestedDate);
    const availableSlots = await getAvailableSlots(requestedTimestamp, ALL_TIME_SLOTS);
    
    // Filter out slots that are too soon
    const bookableSlots = availableSlots.filter(slot => 
      isTimeSlotBookable(requestedDate, slot)
    );
    
    if (bookableSlots.length === 0) {
      return `Lo siento, no hay horarios disponibles para ${formatDateForDisplay(requestedDate)}. 😔\n\n` +
        `¿Te gustaría probar con otra fecha?`;
    }
    
    // Store available slots in context
    context.availableSlots = bookableSlots;
    context.state = "scheduling_time_slot" as any;
    schedulingContexts.set(phone, context);
    
    // Show available time slots with optional unavailable time message
    const requestedTime = (context as any).requestedTime;
    return await showAvailableTimeSlots(phone, requestedDate, bookableSlots, extraction.timePeriod, requestedTime);
    
  } catch (error) {
    console.error("Error processing scheduling date input:", error);
    return `Lo siento, tuve un problema al procesar tu mensaje. 😅\n\n` +
      `¿Puedes intentar de nuevo? Por ejemplo: "Mañana a las 3" o "El viernes por la tarde"`;
  }
}

/**
 * Show available time slots to the user
 * Returns message with numbered list or interactive list based on available slots
 */
async function showAvailableTimeSlots(
  phone: string,
  date: Date,
  availableSlots: string[],
  preferredPeriod?: "mañana" | "tarde" | "noche",
  requestedTime?: string
): Promise<string> {
  const formattedDate = formatDateForDisplay(date);
  
  let message = "";
  
  // If user requested a specific unavailable time, acknowledge it
  if (requestedTime) {
    message = `Lo siento, a las *${requestedTime}* no tengo espacio disponible. 😔\n\n` +
      `Pero para el *${formattedDate}* tengo estos horarios:\n\n`;
  } else {
    message = `Perfecto! Para el *${formattedDate}* tengo estos horarios disponibles:\n\n`;
  }
  
  // Group slots by period if we have a preferred period
  const groupedSlots: Record<string, string[]> = {
    mañana: [],
    tarde: [],
    noche: [],
  };
  
  availableSlots.forEach(slot => {
    if (TIME_SLOTS.mañana.includes(slot)) groupedSlots.mañana.push(slot);
    else if (TIME_SLOTS.tarde.includes(slot)) groupedSlots.tarde.push(slot);
    else if (TIME_SLOTS.noche.includes(slot)) groupedSlots.noche.push(slot);
  });
  
  // If user has a preferred period, show that first
  if (preferredPeriod && groupedSlots[preferredPeriod].length > 0) {
    message += `*${capitalizeFirst(preferredPeriod)}:*\n`;
    groupedSlots[preferredPeriod].forEach((slot, idx) => {
      message += `${idx + 1}. ${formatTimeSlotForDisplay(slot)}\n`;
    });
    message += `\n`;
    
    // Show other periods
    const otherPeriods = Object.keys(groupedSlots).filter(p => p !== preferredPeriod);
    otherPeriods.forEach(period => {
      if (groupedSlots[period].length > 0) {
        message += `*${capitalizeFirst(period)}:*\n`;
        groupedSlots[period].forEach((slot, idx) => {
          message += `• ${formatTimeSlotForDisplay(slot)}\n`;
        });
        message += `\n`;
      }
    });
  } else {
    // Show all slots grouped by period
    Object.entries(groupedSlots).forEach(([period, slots]) => {
      if (slots.length > 0) {
        message += `*${capitalizeFirst(period)}:*\n`;
        slots.forEach((slot, idx) => {
          message += `• ${formatTimeSlotForDisplay(slot)}\n`;
        });
        message += `\n`;
      }
    });
  }
  
  message += `Responde con el horario que prefieres (por ejemplo: "10:00" o "3 de la tarde")`;
  
  return `__SEND_BUTTON_CANCEL__|${message}|cancel_scheduling:Cancelar`;

}

/**
 * Handle time slot selection from user
 */
async function handleSchedulingTimeSlotSelection(phone: string, message: string, buttonId?: string): Promise<string> {
  const context = schedulingContexts.get(phone);
  
  if (!context || !context.availableSlots || !context.date) {
    schedulingContexts.delete(phone);
    conversationContexts.delete(phone);
    return "__SEND_MAIN_MENU__|Lo siento, algo salió mal. ¿Qué necesitas?";
  }
  
  const lowerMessage = message.toLowerCase().trim();
  
  // Try to use Gemini to parse time if it looks like a time expression
  console.log(`⏰ User time selection: "${message}"`);
  
  let selectedSlot: string | null = null;
  
  // Try to extract time using Gemini for better parsing
  try {
    const extraction = await extractDateTimeFromMessage(message);
    console.log("⏰ Time extraction result:", JSON.stringify(extraction, null, 2));
    
    if (extraction.hasTime && extraction.time) {
      // Find matching slot for the extracted time
      const extractedHour = parseInt(extraction.time.split(':')[0]);
      for (const slot of context.availableSlots) {
        const slotHour = parseInt(slot.split('-')[0].split(':')[0]);
        if (slotHour === extractedHour) {
          selectedSlot = slot;
          break;
        }
      }
    }
  } catch (error) {
    console.log("⚠️ Gemini parsing failed, falling back to manual parsing");
  }
  
  // Fallback: Manual parsing if Gemini didn't find it
  if (!selectedSlot) {
    for (const slot of context.availableSlots) {
      const [startTime] = slot.split('-');
      const startHour = parseInt(startTime.split(':')[0]);
      
      // Direct 24h format match (e.g., "10:00", "14:00")
      if (lowerMessage.includes(startTime)) {
        selectedSlot = slot;
        break;
      }
      
      // Extract first number from message
      const timeMatch = lowerMessage.match(/(\d{1,2})/);
      if (timeMatch) {
        const userHour = parseInt(timeMatch[1]);
        
        // PM conversion (1-11 pm → 13-23, 12 pm → 12)
        if (lowerMessage.includes('pm')) {
          const hour24 = userHour === 12 ? 12 : userHour + 12;
          if (startHour === hour24) {
            selectedSlot = slot;
            break;
          }
        }
        // AM conversion (12 am → 0, 1-11 am → 1-11)
        else if (lowerMessage.includes('am')) {
          const hour24 = userHour === 12 ? 0 : userHour;
          if (startHour === hour24) {
            selectedSlot = slot;
            break;
          }
        }
        // Check for "tarde" keyword (12-18)
        else if (lowerMessage.includes('tarde') && userHour >= 1 && userHour <= 6) {
          const hour24 = userHour + 12;
          if (startHour === hour24) {
            selectedSlot = slot;
            break;
          }
        }
      }
    }
  }
  
  if (!selectedSlot) {
    return `No pude identificar ese horario entre los disponibles. 😅\n\n` +
      `Por favor elige uno de los horarios que te mostré arriba, o escribe "cancelar" para volver al menú.`;
  }
  
  // Update context with selected slot
  context.timeSlot = selectedSlot;
  context.state = "scheduling_confirm" as any;
  schedulingContexts.set(phone, context);
  
  // Show confirmation
  return await showSchedulingConfirmation(phone, `${formatDateForDisplay(new Date(context.date))} a las ${formatTimeSlotForDisplay(selectedSlot)}`);
}

/**
 * Show confirmation message before creating appointment
 */
async function showSchedulingConfirmation(phone: string, interpretation: string): Promise<string> {
  const context = schedulingContexts.get(phone);
  
  if (!context || !context.date || !context.timeSlot) {
    schedulingContexts.delete(phone);
    conversationContexts.delete(phone);
    return "__SEND_MAIN_MENU__|Lo siento, algo salió mal. ¿Qué necesitas?";
  }
  
  const date = new Date(context.date);
  const formattedDate = formatDateForDisplay(date);
  const formattedTime = formatTimeSlotForDisplay(context.timeSlot);
  
  return `__SEND_BUTTONS__|📅 *Confirmar tu reserva*\n\n` +
    `Fecha: ${formattedDate}\n` +
    `Horario: ${formattedTime}\n\n` +
    `¿Confirmas esta reserva?|confirm_yes:Sí, confirmar|confirm_no:No, cancelar`;
}

/**
 * Handle final confirmation from user
 */
async function handleSchedulingConfirm(phone: string, message: string, buttonId?: string): Promise<string> {
  const response = message.toLowerCase().trim();
  
  // Check if user declined (button or text)
  if (buttonId === "confirm_no" || 
      response.includes("no") || 
      response.includes("cancelar")) {
    schedulingContexts.delete(phone);
    conversationContexts.delete(phone);
    return "__SEND_MAIN_MENU__|Entendido, cancelé el agendamiento. ¿Qué más necesitas?";
  }
  
  // Check if user confirmed (button ID, button text, or typed confirmation)
  const isConfirmed = buttonId === "confirm_yes" || 
                      response.includes("confirmar") ||
                      response === "si" || 
                      response === "sí" || 
                      response === "yes";
  
  if (!isConfirmed) {
    schedulingContexts.delete(phone);
    conversationContexts.delete(phone);
    return "__SEND_MAIN_MENU__|Entendido, cancelé el agendamiento. ¿Qué más necesitas?";
  }
  
  // Get context and user data
  const context = schedulingContexts.get(phone);
  
  if (!context || !context.date || !context.timeSlot) {
    schedulingContexts.delete(phone);
    conversationContexts.delete(phone);
    return "__SEND_MAIN_MENU__|Lo siento, algo salió mal. ¿Qué necesitas?";
  }
  
  try {
    const { userId, userData } = await getOrCreateUser(phone);
    const userName = userData?.name || "Usuario";
    
    // Create the appointment
    const appointmentDate = new Date(context.date);
    const timestamp = Timestamp.fromDate(appointmentDate);
    
    await createAppointment(
      userId,
      phone,
      userName,
      timestamp,
      context.timeSlot,
      "scheduled"
    );
    
    // Clear scheduling context
    schedulingContexts.delete(phone);
    conversationContexts.delete(phone);
    
    // Format success message
    const formattedDate = formatDateForDisplay(appointmentDate);
    const formattedTime = formatTimeSlotForDisplay(context.timeSlot);
    
    return `__SEND_BUTTON_MENU__|✅ *¡Listo, ${userName}!*\n\n` +
      `Te agendé para el *${formattedDate}* a las *${formattedTime}*. 💈\n\n` +
      `📍 *Recordatorios:*\n` +
      `• Si llegas a tiempo tienes 10% de descuento\n` +
      `• Si demoras más de 10 minutos, no aseguramos reservarte el turno\n\n` +
      `¡Nos vemos pronto!|menu:Ver menú`;
    
  } catch (error) {
    console.error("Error creating scheduled appointment:", error);
    schedulingContexts.delete(phone);
    conversationContexts.delete(phone);
    return `__SEND_BUTTON_MENU__|Lo siento, hubo un error al crear tu reserva. Por favor intenta nuevamente.|menu:Ver menú`;
  }
}

/**
 * Helper: Format date for display in Spanish
 */
function formatDateForDisplay(date: Date): string {
  return date.toLocaleDateString('es-ES', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

/**
 * Helper: Capitalize first letter
 */
function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Handle "Conversar con alguien" - Agent handoff request
 * TODO: Implement agent notification system
 */
async function handleAgentRequest(phone: string): Promise<string> {
  return `__SEND_BUTTON_MENU__|Entendido, voy a conectarte con alguien del equipo. 🙋\n\n` +
    `Un momento por favor, estoy notificando a un agente para que te atienda.\n\n` +
    `_Nota: Esta funcionalidad está en desarrollo._|menu:Ver menú`;
}

/**
 * Handle "Ver reserva" - View appointment details
 * Shows the user their active appointment information
 */
async function handleViewAppointment(phone: string): Promise<string> {
  try {
    const activeAppointments = await getActiveAppointments(phone);
    
    if (activeAppointments.length === 0) {
      return `__SEND_BUTTON_MENU__|No tienes ninguna reserva activa en este momento.|menu:Ver menú`;
    }
    
    // Get the first (earliest) active appointment
    const { appointment } = activeAppointments[0];
    
    // Format the date and time
    const appointmentDate = appointment.date.toDate();
    const formattedDate = appointmentDate.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    let message = `📅 *Tu Reserva*\n\n`;
    
    if (appointment.type === "walk-in") {
      message += `📍 Tipo: Atención inmediata\n`;
      message += `⏰ Creada: ${appointmentDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}\n`;
      message += `✅ Estado: ${appointment.status === "pending" ? "Pendiente" : "Confirmada"}\n\n`;
    } else {
      message += `📆 Fecha: ${formattedDate}\n`;
      message += `⏰ Horario: ${appointment.timeSlot}\n`;
      message += `✅ Estado: ${appointment.status === "pending" ? "Pendiente" : "Confirmada"}\n\n`;
    }
    
    message += `📍 *Recordatorio*\n`;
    message += `Si llegas a tiempo tienes 10% de descuento.\n`;
    message += `Si demoras más de 10 minutos, no aseguramos reservarte el turno.`;
    
    return `__SEND_BUTTON_MENU__|${message}|menu:Ver menú`;
  } catch (error) {
    console.error("Error viewing appointment:", error);
    return `Lo siento, hubo un error al ver tu reserva. Por favor intenta nuevamente.`;
  }
}

/**
 * Handle "Cancelar reserva" - Cancel appointment request
 * Shows confirmation message before cancelling
 */
async function handleCancelAppointmentRequest(phone: string): Promise<string> {
  try {
    const activeAppointments = await getActiveAppointments(phone);
    
    if (activeAppointments.length === 0) {
      return `__SEND_BUTTON_MENU__|No tienes ninguna reserva activa para cancelar.|menu:Ver menú`;
    }
    
    const { appointment } = activeAppointments[0];
    const appointmentDate = appointment.date.toDate();
    const formattedDate = appointmentDate.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
    
    const timeInfo = appointment.type === "walk-in" 
      ? "atención inmediata" 
      : appointment.timeSlot;
    
    return `__SEND_BUTTONS__|⚠️ *Confirmar Cancelación*\n\n` +
      `¿Estás seguro que quieres cancelar tu reserva para ${formattedDate} (${timeInfo})?|cancel_yes:Sí, cancelar|cancel_no:No, mantener`;
  } catch (error) {
    console.error("Error requesting appointment cancellation:", error);
    return `Lo siento, hubo un error. Por favor intenta nuevamente.`;
  }
}

/**
 * Handle cancellation confirmation
 * Actually cancels the appointment after user confirms
 */
async function handleCancelAppointmentConfirm(phone: string, confirmation: string, buttonId?: string): Promise<string> {
  // Check if user clicked "No" button or typed no/mantener
  if (buttonId === "cancel_no" || 
      confirmation.toLowerCase().includes("no") || 
      confirmation.toLowerCase().includes("mantener")) {
    return `__SEND_BUTTON_MENU__|Perfecto, tu reserva se mantiene activa. 👍|menu:Ver menú`;
  }
  
  const response = confirmation.toLowerCase().trim();
  
  // Check if user confirmed (button ID, button text, or typed confirmation)
  const isConfirmed = buttonId === "cancel_yes" || 
                      response.includes("cancelar") ||
                      response === "si" || 
                      response === "sí" || 
                      response === "yes";
  
  if (!isConfirmed) {
    return `__SEND_BUTTON_MENU__|Perfecto, tu reserva se mantiene activa. 👍|menu:Ver menú`;
  }
  
  try {
    const activeAppointments = await getActiveAppointments(phone);
    
    if (activeAppointments.length === 0) {
      return `__SEND_BUTTON_MENU__|No tienes ninguna reserva activa para cancelar.|menu:Ver menú`;
    }
    
    const { id } = activeAppointments[0];
    const success = await cancelAppointment(id);
    
    if (success) {
      return `__SEND_BUTTON_MENU__|✅ Tu reserva ha sido cancelada exitosamente.\n\n` +
        `Cuando quieras volver a agendarte, usa el menú para seleccionar la opción que prefieras.|menu:Ver menú`;
    } else {
      return `__SEND_BUTTON_MENU__|Lo siento, hubo un error al cancelar tu reserva. Por favor intenta nuevamente.|menu:Ver menú`;
    }
  } catch (error) {
    console.error("Error confirming appointment cancellation:", error);
    return `Lo siento, hubo un error al cancelar tu reserva. Por favor intenta nuevamente.`;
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

