/**
 * WhatsApp Business API Service
 * Handles communication with WhatsApp Business API
 */

import type { ButtonConfig, ListSectionConfig } from "./whatsapp.types";

export async function sendWhatsappTextMessage(
  recipientPhoneNumberE164: string,
  text: string,
  token: string,
  phoneNumberId: string
) {
  const url = `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: recipientPhoneNumberE164,
      type: "text",
      text: { body: text },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`WhatsApp API error ${response.status}: ${errorBody}`);
  }

  return response.json();
}

/**
 * Sends an interactive button message to a WhatsApp user
 * @param recipientPhoneNumberE164 - Recipient's phone number in E.164 format
 * @param bodyText - Main message text
 * @param buttons - Array of button configurations (max 3 buttons)
 * @param token - WhatsApp API access token
 * @param phoneNumberId - WhatsApp Phone Number ID
 * @param headerText - Optional header text
 * @param footerText - Optional footer text
 */
export async function sendInteractiveButtonMessage(
  recipientPhoneNumberE164: string,
  bodyText: string,
  buttons: ButtonConfig[],
  token: string,
  phoneNumberId: string,
  headerText?: string,
  footerText?: string
) {
  // Validate button count (max 3 buttons for WhatsApp)
  if (buttons.length === 0 || buttons.length > 3) {
    throw new Error("Interactive button messages must have between 1 and 3 buttons");
  }

  // Validate button titles (max 20 chars)
  buttons.forEach((btn, idx) => {
    if (btn.title.length > 20) {
      throw new Error(`Button ${idx + 1} title exceeds 20 characters: "${btn.title}"`);
    }
  });

  const interactivePayload: any = {
    type: "button",
    body: {
      text: bodyText,
    },
    action: {
      buttons: buttons.map((btn) => ({
        type: "reply",
        reply: {
          id: btn.id,
          title: btn.title,
        },
      })),
    },
  };

  // Add optional header
  if (headerText) {
    interactivePayload.header = {
      type: "text",
      text: headerText,
    };
  }

  // Add optional footer
  if (footerText) {
    interactivePayload.footer = {
      text: footerText,
    };
  }

  const url = `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: recipientPhoneNumberE164,
      type: "interactive",
      interactive: interactivePayload,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`WhatsApp API error ${response.status}: ${errorBody}`);
  }

  return response.json();
}

/**
 * Sends an interactive list message to a WhatsApp user
 * @param recipientPhoneNumberE164 - Recipient's phone number in E.164 format
 * @param bodyText - Main message text
 * @param buttonText - Text for the button that opens the list
 * @param sections - Array of section configurations (max 10 sections, max 10 rows per section)
 * @param token - WhatsApp API access token
 * @param phoneNumberId - WhatsApp Phone Number ID
 * @param headerText - Optional header text
 * @param footerText - Optional footer text
 */
export async function sendInteractiveListMessage(
  recipientPhoneNumberE164: string,
  bodyText: string,
  buttonText: string,
  sections: ListSectionConfig[],
  token: string,
  phoneNumberId: string,
  headerText?: string,
  footerText?: string
) {
  // Validate sections
  if (sections.length === 0 || sections.length > 10) {
    throw new Error("Interactive list messages must have between 1 and 10 sections");
  }

  // Validate rows per section
  sections.forEach((section, sectionIdx) => {
    if (section.rows.length === 0 || section.rows.length > 10) {
      throw new Error(`Section ${sectionIdx + 1} must have between 1 and 10 rows`);
    }

    // Validate row titles and descriptions
    section.rows.forEach((row, rowIdx) => {
      if (row.title.length > 24) {
        throw new Error(
          `Section ${sectionIdx + 1}, Row ${rowIdx + 1} title exceeds 24 characters: "${row.title}"`
        );
      }
      if (row.description && row.description.length > 72) {
        throw new Error(
          `Section ${sectionIdx + 1}, Row ${rowIdx + 1} description exceeds 72 characters`
        );
      }
    });
  });

  const interactivePayload: any = {
    type: "list",
    body: {
      text: bodyText,
    },
    action: {
      button: buttonText,
      sections: sections.map((section) => ({
        title: section.title,
        rows: section.rows.map((row) => ({
          id: row.id,
          title: row.title,
          description: row.description,
        })),
      })),
    },
  };

  // Add optional header
  if (headerText) {
    interactivePayload.header = {
      type: "text",
      text: headerText,
    };
  }

  // Add optional footer
  if (footerText) {
    interactivePayload.footer = {
      text: footerText,
    };
  }

  const url = `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: recipientPhoneNumberE164,
      type: "interactive",
      interactive: interactivePayload,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`WhatsApp API error ${response.status}: ${errorBody}`);
  }

  return response.json();
}

