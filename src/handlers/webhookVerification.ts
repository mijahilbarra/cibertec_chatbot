import type { Request } from "firebase-functions/v2/https";
import type { Response } from "express";

/**
 * Handles WhatsApp webhook verification (GET request).
 * 
 * Meta sends this during initial setup to verify you own the endpoint.
 * You must echo back the challenge parameter if the verify_token matches.
 * 
 * Query parameters expected from Meta:
 * - hub.mode: Should be "subscribe"
 * - hub.verify_token: Must match your configured WHATSAPP_VERIFY_TOKEN
 * - hub.challenge: String to echo back for verification
 */
export function handleWebhookVerification(
  req: Request,
  res: Response,
  verifyToken: string
): void {
  const mode = (req.query["hub.mode"] as string) || "";
  const token = (req.query["hub.verify_token"] as string) || "";
  const challenge = (req.query["hub.challenge"] as string) || "";

  // Verify the token matches and mode is subscribe
  if (mode === "subscribe" && token === verifyToken) {
    console.log("Webhook verified successfully");
    res.status(200).send(challenge);
    return;
  }

  // Verification failed
  console.log("Webhook verification failed. Invalid token:", token);
  res.sendStatus(403);
}

