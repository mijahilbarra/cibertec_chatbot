import { defineString } from "firebase-functions/params";

export const WHATSAPP_TOKEN = defineString("WHATSAPP_TOKEN");
export const WHATSAPP_PHONE_NUMBER_ID = defineString("WHATSAPP_PHONE_NUMBER_ID");
export const WHATSAPP_VERIFY_TOKEN = defineString("WHATSAPP_VERIFY_TOKEN");
export const GEMINI_API_KEY = defineString("GEMINI_API_KEY");
export const GEMINI_API_MODEL = defineString("GEMINI_API_MODEL", { default: "gemini-1.5-flash-lite" });


