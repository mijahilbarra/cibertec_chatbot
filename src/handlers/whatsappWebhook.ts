import { onRequest } from "firebase-functions/v2/https";
import "../config/firebase-admin"; // Initialize Firebase Admin SDK
import { WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TOKEN, WHATSAPP_VERIFY_TOKEN } from "../config/secrets";
import { handleWebhookVerification } from "./webhookVerification";
import { handleIncomingMessage } from "./webhookMessage";

/**
 * Main WhatsApp webhook endpoint.
 * 
 * Routes requests to appropriate handlers:
 * - GET: Webhook verification (Meta setup handshake)
 * - POST: Incoming messages and events (the chatbot)
 */
export const whatsappWebhook = onRequest(
  async (req, res) => {
    if (req.method === "GET") {
      // Meta webhook verification
      handleWebhookVerification(req, res, WHATSAPP_VERIFY_TOKEN.value());
      return;
    }

    if (req.method === "POST") {
      // Incoming messages from users
      await handleIncomingMessage(
        req,
        res,
        WHATSAPP_TOKEN.value(),
        WHATSAPP_PHONE_NUMBER_ID.value()
      );
      return;
    }

    // Unsupported method
    res.setHeader("Allow", "GET, POST");
    res.sendStatus(405);
  }
);


