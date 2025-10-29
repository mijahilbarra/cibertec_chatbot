/**
 * Appointment Cancellation Process Handler
 * Handles appointment cancellation requests and confirmations
 */

import { getActiveAppointments, cancelAppointment } from "../../entities/appointment";

/**
 * Handle "Cancelar reserva" - Cancel appointment request
 * Shows confirmation message before cancelling
 */
export async function handleCancelAppointmentRequest(phone: string): Promise<string> {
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
export async function handleCancelAppointmentConfirm(phone: string, confirmation: string, buttonId?: string): Promise<string> {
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
 * Handle "Ver reserva" - View appointment details
 * Shows the user their active appointment information
 */
export async function handleViewAppointment(phone: string): Promise<string> {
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

