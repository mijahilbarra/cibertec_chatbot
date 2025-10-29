/**
 * Appointment Scheduling Process Handler
 * Handles the complete appointment scheduling flow
 */

import { getOrCreateUser } from "../../entities/user";
import { 
  createAppointment, 
  getAvailableSlots,
  TIME_SLOTS,
  ALL_TIME_SLOTS,
  formatTimeSlotForDisplay, 
  isDateWithinBookingRange,
  isTimeSlotBookable
} from "../../entities/appointment";
import type { SchedulingContext } from "../../types";
import { Timestamp } from "firebase-admin/firestore";
import { extractDateTimeFromMessage } from "../../services/gemini";
import { conversationContexts } from "../main-menu";

/**
 * Temporary in-memory store for scheduling context data
 * Key: phone number, Value: scheduling context (date, time preferences, etc.)
 * 
 * Note: In production, consider using Redis or Firestore for persistence
 */
export const schedulingContexts = new Map<string, SchedulingContext>();

/**
 * Handle "Agendar" - Schedule appointment request
 * Starts the scheduling conversation flow
 */
export async function handleSchedulingRequest(phone: string): Promise<string> {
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

