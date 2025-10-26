import { GoogleGenerativeAI } from "@google/generative-ai";
import { GEMINI_API_KEY, GEMINI_API_MODEL } from "../config/secrets";

/**
 * Gemini AI Service
 * Provides AI-powered natural language processing for scheduling and other conversational features
 */

let genAI: GoogleGenerativeAI | null = null;

/**
 * Initialize Gemini AI client
 */
function getGeminiClient(): GoogleGenerativeAI {
  if (!genAI) {
    genAI = new GoogleGenerativeAI(GEMINI_API_KEY.value());
  }
  return genAI;
}

/**
 * Generic function to call Gemini with a prompt and get structured output
 */
export async function callGeminiWithStructuredOutput<T>(
  prompt: string,
  systemInstruction: string,
  schema: any
): Promise<T> {
  try {
    const client = getGeminiClient();
    const model = client.getGenerativeModel({
      model: GEMINI_API_MODEL.value(),
      systemInstruction: systemInstruction,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: schema,
      },
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();
    
    console.log("📥 Gemini Response:", text);
    
    return JSON.parse(text) as T;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw error;
  }
}

/**
 * Date and time extraction result interface
 */
export interface DateTimeExtractionResult {
  hasDate: boolean;
  hasTime: boolean;
  date?: string; // ISO date string YYYY-MM-DD or undefined
  time?: string; // Time in 24h format HH:MM or undefined
  timePeriod?: "mañana" | "tarde" | "noche"; // Period preference or undefined
  confidence: "high" | "medium" | "low";
  interpretedText: string; // Natural language interpretation of what was understood
}

/**
 * Extract date and time from natural language message
 * Uses Gemini AI to parse user input like "mañana a las 3", "el viernes por la tarde"
 */
export async function extractDateTimeFromMessage(
  message: string
): Promise<DateTimeExtractionResult> {
  const systemInstruction = `You are a date and time extraction assistant for a barbershop scheduling system in Spanish.
Your task is to extract date and time information from user messages.

Current date reference: ${new Date().toISOString().split('T')[0]}
Current time: ${new Date().toTimeString().split(' ')[0].substring(0, 5)}

Rules:
1. Extract date as ISO format (YYYY-MM-DD), or leave undefined if not found
2. Extract time in 24-hour format (HH:MM), or leave undefined if not found
3. If user mentions "mañana" (morning), "tarde" (afternoon), or "noche" (evening/night) without specific time, set timePeriod to that value, otherwise leave undefined
4. "mañana" (tomorrow) is different from "por la mañana" (in the morning)
5. Set confidence based on clarity of the message
6. Provide natural language interpretation of what you understood
7. If no date/time found, set hasDate/hasTime to false and leave date/time/timePeriod undefined`;

  const schema = {
    type: "object",
    properties: {
      hasDate: { 
        type: "boolean",
        description: "Whether a date was found in the message"
      },
      hasTime: { 
        type: "boolean",
        description: "Whether a specific time was found in the message"
      },
      date: { 
        type: "string",
        description: "Date in ISO format YYYY-MM-DD, or empty string if not found",
        nullable: true
      },
      time: { 
        type: "string",
        description: "Time in 24h format HH:MM, or empty string if not found",
        nullable: true
      },
      timePeriod: { 
        type: "string",
        description: "Time period preference: mañana, tarde, or noche. Leave undefined if not specified",
        enum: ["mañana", "tarde", "noche"],
        nullable: true
      },
      confidence: { 
        type: "string", 
        enum: ["high", "medium", "low"],
        description: "Confidence level of the extraction"
      },
      interpretedText: { 
        type: "string",
        description: "Natural language description of what was understood"
      }
    },
    required: ["hasDate", "hasTime", "confidence", "interpretedText"]
  };

  return await callGeminiWithStructuredOutput<DateTimeExtractionResult>(
    message,
    systemInstruction,
    schema
  );
}

