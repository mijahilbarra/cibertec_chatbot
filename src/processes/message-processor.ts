/**
 * Message Processor
 * Orchestrates message handling based on conversation state
 */

import type { IncomingMessage, ButtonConfig } from "../services/whatsapp";
import { ConversationState } from "../types";
import { saveChatMessage } from "../entities/chat";
import { updateUserLastInteraction } from "../entities/user";
import { sendWhatsappTextMessage, sendInteractiveButtonMessage } from "../services/whatsapp";
import { getConversationState } from "./state-manager";
import { handleNewUser, handleNameResponse } from "./user-registration";
import { getMainMenuButtons, handleRegisteredUser } from "./main-menu";
import { handleSchedulingFlow, handleSchedulingRequest } from "./appointment-scheduling";
import { 
  handleCancelAppointmentRequest,
  handleCancelAppointmentConfirm,
  handleViewAppointment 
} from "./appointment-cancellation";

/**
 * Main message processing logic with state-based routing
 */
export async function processMessage(
  message: IncomingMessage,
  whatsappToken: string,
  phoneNumberId: string
): Promise<void> {
  console.log("Processing message from", message.from, ":", message.text);

  // Handle both text and interactive messages
  if (message.type !== "text" && message.type !== "interactive") {
    console.log("Received unsupported message type:", message.type);
    return;
  }

  // For interactive messages, ensure we have text extracted
  if (message.type === "interactive" && !message.text) {
    console.log("Interactive message has no text content");
    return;
  }

  if (!message.text) {
    console.log("Message has no text content");
    return;
  }

  try {
    // Save user message to chat history
    await saveChatMessage(message.from, "user", message.text);

    // Determine conversation state
    const state = await getConversationState(message.from);
    
    // Extract button ID if this is an interactive button response
    const buttonId = message.interactive?.buttonReply?.id;
    
    // Route to appropriate handler based on state
    const botResponse = await routeMessageByState(
      state,
      message.from,
      message.text,
      message.profileName,
      buttonId
    );

    // Check for various button markers and handle accordingly
    if (botResponse.startsWith("__SEND_MAIN_MENU__|")) {
      const messageText = botResponse.replace("__SEND_MAIN_MENU__|", "");
      const buttons = await getMainMenuButtons(message.from);
      
      await sendInteractiveButtonMessage(
        message.from,
        messageText,
        buttons,
        whatsappToken,
        phoneNumberId,
        "Perro Suelto Barber Shop 💈"
      );
      
      await saveChatMessage(message.from, "bot", messageText + " [Menú interactivo]");
    } 
    else if (botResponse.startsWith("__SEND_BUTTONS__|")) {
      // Format: __SEND_BUTTONS__|message|buttonId:title|buttonId:title
      const parts = botResponse.replace("__SEND_BUTTONS__|", "").split("|");
      const messageText = parts[0];
      const buttons: ButtonConfig[] = parts.slice(1).map(btn => {
        const [id, title] = btn.split(":");
        return { id, title };
      });
      
      await sendInteractiveButtonMessage(
        message.from,
        messageText,
        buttons,
        whatsappToken,
        phoneNumberId
      );
      
      await saveChatMessage(message.from, "bot", messageText + " [Botones interactivos]");
    }
    else if (botResponse.startsWith("__SEND_BUTTON_CANCEL__|")) {
      // Format: __SEND_BUTTON_CANCEL__|message|buttonId:title
      const parts = botResponse.replace("__SEND_BUTTON_CANCEL__|", "").split("|");
      const messageText = parts[0];
      const buttonPart = parts[1];
      const [id, title] = buttonPart.split(":");
      const buttons: ButtonConfig[] = [{ id, title }];
      
      await sendInteractiveButtonMessage(
        message.from,
        messageText,
        buttons,
        whatsappToken,
        phoneNumberId
      );
      
      await saveChatMessage(message.from, "bot", messageText + " [Botón cancelar]");
    }
    else if (botResponse.startsWith("__SEND_BUTTON_MENU__|")) {
      // Format: __SEND_BUTTON_MENU__|message|buttonId:title
      const parts = botResponse.replace("__SEND_BUTTON_MENU__|", "").split("|");
      const messageText = parts[0];
      const buttonPart = parts[1];
      const [id, title] = buttonPart.split(":");
      const buttons: ButtonConfig[] = [{ id, title }];
      
      await sendInteractiveButtonMessage(
        message.from,
        messageText,
        buttons,
        whatsappToken,
        phoneNumberId
      );
      
      await saveChatMessage(message.from, "bot", messageText + " [Botón menú]");
    }
    else {
      // Send regular text message
      await sendWhatsappTextMessage(
        message.from,
        botResponse,
        whatsappToken,
        phoneNumberId
      );

      await saveChatMessage(message.from, "bot", botResponse);
    }

  } catch (err) {
    console.error("Failed to process message from", message.from, err);
  }
}

/**
 * Route message to appropriate handler based on conversation state
 * This is where the switch logic lives - easy to extend with new states
 */
async function routeMessageByState(
  state: ConversationState,
  phone: string,
  messageText: string,
  profileName?: string,
  buttonId?: string
): Promise<string> {
  switch (state) {
    case ConversationState.NEW_USER:
      // Brand new user - ask for name
      return handleNewUser(phone, profileName);

    case ConversationState.AWAITING_NAME:
      // User is responding to name confirmation
      return handleNameResponse(phone, messageText);

    case ConversationState.REGISTERED:
      // User exists - proceed with normal bot logic
      await updateUserLastInteraction(phone);
      return handleRegisteredUser(
        phone, 
        messageText, 
        buttonId,
        handleSchedulingFlow,
        handleCancelAppointmentConfirm,
        handleViewAppointment,
        handleCancelAppointmentRequest,
        handleSchedulingRequest
      );

    default:
      // Fallback - treat as new user
      console.warn(`Unknown conversation state: ${state}, treating as new user`);
      return handleNewUser(phone, profileName);
  }
}

