import { initializeApp } from "firebase-admin/app";

/**
 * Initialize Firebase Admin SDK once for the entire application.
 * This must only be called once - all handlers will share this instance.
 */
export const app = initializeApp();

