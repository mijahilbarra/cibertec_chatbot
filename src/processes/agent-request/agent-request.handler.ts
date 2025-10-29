/**
 * Agent Request Process Handler
 * Handles user requests to speak with a human agent
 */

/**
 * Handle "Conversar con alguien" - Agent handoff request
 * TODO: Implement agent notification system
 */
export async function handleAgentRequest(phone: string): Promise<string> {
  return `__SEND_BUTTON_MENU__|Entendido, voy a conectarte con alguien del equipo. 🙋\n\n` +
    `Un momento por favor, estoy notificando a un agente para que te atienda.\n\n` +
    `_Nota: Esta funcionalidad está en desarrollo._|menu:Ver menú`;
}

