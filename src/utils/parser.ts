/**
 * WhatsApp Message Parser
 * Extracts structured data from raw WhatsApp webhook payloads
 */

import type { IncomingMessage, InteractiveReply } from "../services/whatsapp";

/**
 * Parses a raw WhatsApp message object into a structured format.
 * Also extracts the user's WhatsApp profile name from the contacts array.
 * Handles text messages and interactive message responses (buttons and lists).
 */
export function parseWhatsAppMessage(message: any, contacts: any[]): IncomingMessage | null {
  const from = message?.from as string | undefined;
  const messageId = message?.id as string | undefined;
  const timestamp = message?.timestamp as string | undefined;
  const type = message?.type as string | undefined;

  if (!from || !messageId || !type) {
    console.log("Invalid message structure, skipping", message);
    return null;
  }

  const result: IncomingMessage = {
    from,
    messageId,
    timestamp: timestamp || new Date().toISOString(),
    type,
  };

  // Extract text content if present
  if (type === "text" && message?.text?.body) {
    result.text = message.text.body;
  }

  // Extract interactive message response (button or list reply)
  if (type === "interactive" && message?.interactive) {
    const interactive = message.interactive;
    const interactiveType = interactive.type;

    if (interactiveType === "button_reply" && interactive.button_reply) {
      const interactiveReply: InteractiveReply = {
        type: "button_reply",
        buttonReply: {
          id: interactive.button_reply.id,
          title: interactive.button_reply.title,
        },
      };
      result.interactive = interactiveReply;
      // Also set text field to button title for easier handling
      result.text = interactive.button_reply.title;
    } else if (interactiveType === "list_reply" && interactive.list_reply) {
      const interactiveReply: InteractiveReply = {
        type: "list_reply",
        listReply: {
          id: interactive.list_reply.id,
          title: interactive.list_reply.title,
          description: interactive.list_reply.description,
        },
      };
      result.interactive = interactiveReply;
      // Also set text field to list item title for easier handling
      result.text = interactive.list_reply.title;
    }
  }

  // Extract profile name from contacts array
  const contact = contacts.find((c: any) => c?.wa_id === from);
  if (contact?.profile?.name) {
    result.profileName = contact.profile.name;
  }

  return result;
}

