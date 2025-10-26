/**
 * WhatsApp Webhook Message Handler
 * 
 * Thin controller layer that:
 * 1. Receives webhook events from Meta's WhatsApp API
 * 2. Parses and validates the payload
 * 3. Delegates message processing to the conversation processor
 * 4. Acknowledges receipt to Meta
 * 
 * Architecture:
 * - Types: /types/whatsapp.ts
 * - Parser: /utils/parser.ts
 * - Processor: /conversation/processor.ts
 * - Handlers: /conversation/handlers.ts
 * - State: /conversation/state.ts
 * - Database: /services/firestore.ts
 */

import type { Request } from "firebase-functions/v2/https";
import type { Response } from "express";
import { parseWhatsAppMessage } from "../utils/parser";
import { processMessage } from "../conversation/processor";

/**
 * Handles incoming WhatsApp messages (POST request).
 * 
 * Meta sends webhook events when:
 * - Users send messages to your WhatsApp number
 * - Message status changes (sent, delivered, read)
 * - Other events occur
 * 
 * Within the 24-hour customer service window (after user messages you),
 * you can send free-form text responses.
 */
export async function handleIncomingMessage(
  req: Request,
  res: Response,
  whatsappToken: string,
  phoneNumberId: string
): Promise<void> {
  try {
    console.log("Webhook received", JSON.stringify(req.body, null, 2));

    // Parse webhook payload
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;

    // WhatsApp sends nested structure: body.entry[].changes[].value.messages[]
    const entries = Array.isArray(body?.entry) ? body.entry : [];
    
    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      
      for (const change of changes) {
        const value = change?.value;
        const messages = Array.isArray(value?.messages) ? value.messages : [];
        const contacts = Array.isArray(value?.contacts) ? value.contacts : [];

        // Process each message
        for (const message of messages) {
          const incomingMessage = parseWhatsAppMessage(message, contacts);
          
          if (incomingMessage) {
            await processMessage(incomingMessage, whatsappToken, phoneNumberId);
          }
        }
      }
    }

    // Always acknowledge receipt to Meta with 200
    // (Even if message processing fails, we don't want Meta to retry)
    res.sendStatus(200);
  } catch (err) {
    console.error("Webhook handler failed", err);
    // Still send 200 to prevent Meta retries
    res.sendStatus(200);
  }
}
