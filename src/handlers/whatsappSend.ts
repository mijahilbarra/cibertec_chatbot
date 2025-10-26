import { onRequest } from "firebase-functions/v2/https";
import "../config/firebase-admin"; // Initialize Firebase Admin SDK
import { WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TOKEN } from "../config/secrets";
import { sendWhatsappTextMessage } from "../services/whatsapp";

export const whatsappSend = onRequest(
  async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    res.sendStatus(405);
    return;
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const to = (body?.to as string | undefined) || "";
    const text = (body?.text as string | undefined) || "";

    if (!WHATSAPP_TOKEN.value() || !WHATSAPP_PHONE_NUMBER_ID.value()) {
      res.status(500).json({ error: "Missing WhatsApp configuration on server" });
      return;
    }

    if (!to || !text) {
      res.status(400).json({ error: "Missing required fields: to, text" });
      return;
    }

    const apiResponse = await sendWhatsappTextMessage(to, text, WHATSAPP_TOKEN.value(), WHATSAPP_PHONE_NUMBER_ID.value());
    res.status(200).json(apiResponse);
  } catch (err: any) {
    console.error("whatsappSend failed", err);
    res.status(500).json({ error: err?.message || "Unknown error" });
  }
});


