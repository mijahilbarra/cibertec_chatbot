/**
 * Appointment Type Definitions
 * Types related to appointment scheduling and management
 */

import { Timestamp } from "firebase-admin/firestore";

/**
 * Appointment status types
 * Tracks the lifecycle of an appointment
 */
export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";

/**
 * Appointment type
 * Distinguishes between walk-in and scheduled appointments
 */
export type AppointmentType = "walk-in" | "scheduled";

/**
 * Appointment document structure in Firestore
 * Collection: appointments/{appointmentId}
 */
export interface Appointment {
  userId: string;              // Reference to chatbot_users/{userId}
  phone: string;               // User's phone number for quick lookups
  userName: string;            // User's name at time of appointment
  date: Timestamp;             // Appointment date and time
  timeSlot: string;            // Time slot (e.g., "10:00-11:00")
  status: AppointmentStatus;   // Current status
  type: AppointmentType;       // Type of appointment
  createdAt: Timestamp;        // When appointment was created
  updatedAt: Timestamp;        // Last update timestamp
}

