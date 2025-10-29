/**
 * User Entity
 * Barrel export for user-related types and services
 */

// Export types
export type { ChatbotUser } from "./user.types";

// Export services
export { 
  getOrCreateUser, 
  updateUserName, 
  updateUserLastInteraction 
} from "./user.service";

