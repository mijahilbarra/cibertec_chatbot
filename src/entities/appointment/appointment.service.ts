/**
 * Appointment Service
 * Handles appointment scheduling and management operations in Firestore
 * 
 * Database Structure:
 * appointments/{appointmentId}/
 *   - userId: string
 *   - phone: string
 *   - userName: string
 *   - date: Timestamp
 *   - timeSlot: string
 *   - status: "pending" | "confirmed" | "completed" | "cancelled"
 *   - type: "walk-in" | "scheduled"
 *   - createdAt: Timestamp
 *   - updatedAt: Timestamp
 */

import { getFirestore, Timestamp } from "firebase-admin/firestore";
import type { 
  Appointment,
  AppointmentStatus,
  AppointmentType 
} from "./appointment.types";

/**
 * Create a new appointment in Firestore.
 * 
 * @param userId - Reference to chatbot_users/{userId}
 * @param phone - User's phone number
 * @param userName - User's name
 * @param date - Appointment date
 * @param timeSlot - Time slot (e.g., "10:00-11:00")
 * @param type - Appointment type ("walk-in" or "scheduled")
 * @returns The created appointment ID
 */
export async function createAppointment(
  userId: string,
  phone: string,
  userName: string,
  date: Timestamp,
  timeSlot: string,
  type: AppointmentType
): Promise<string> {
  const db = getFirestore();
  const now = Timestamp.now();

  const appointmentData: Appointment = {
    userId,
    phone,
    userName,
    date,
    timeSlot,
    status: "pending",
    type,
    createdAt: now,
    updatedAt: now,
  };

  const appointmentRef = await db.collection("appointments").add(appointmentData);
  return appointmentRef.id;
}

/**
 * Get available time slots for a specific date.
 * Returns slots that are not fully booked.
 * 
 * @param date - The date to check availability for
 * @param allTimeSlots - Array of all possible time slots for the day
 * @param maxPerSlot - Maximum appointments per time slot (default: 1)
 * @returns Array of available time slot strings
 */
export async function getAvailableSlots(
  date: Timestamp,
  allTimeSlots: string[],
  maxPerSlot: number = 1
): Promise<string[]> {
  const db = getFirestore();

  // Get start and end of day for the date
  const startOfDay = new Date(date.toDate());
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(date.toDate());
  endOfDay.setHours(23, 59, 59, 999);

  // Query appointments for this date that are not cancelled
  const appointmentsSnapshot = await db
    .collection("appointments")
    .where("date", ">=", Timestamp.fromDate(startOfDay))
    .where("date", "<=", Timestamp.fromDate(endOfDay))
    .where("status", "in", ["pending", "confirmed"])
    .get();

  // Count appointments per time slot
  const slotCounts = new Map<string, number>();
  appointmentsSnapshot.forEach(doc => {
    const appointment = doc.data() as Appointment;
    const count = slotCounts.get(appointment.timeSlot) || 0;
    slotCounts.set(appointment.timeSlot, count + 1);
  });

  // Filter out fully booked slots
  return allTimeSlots.filter(slot => {
    const count = slotCounts.get(slot) || 0;
    return count < maxPerSlot;
  });
}

/**
 * Get all appointments for a specific user by phone number.
 * Optionally filter by status.
 * 
 * @param phone - User's phone number
 * @param status - Optional status filter (e.g., "pending", "confirmed")
 * @param includeHistory - Whether to include past appointments (default: false)
 * @returns Array of appointments with their IDs
 */
export async function getUserAppointments(
  phone: string,
  status?: AppointmentStatus,
  includeHistory: boolean = false
): Promise<Array<{ id: string; appointment: Appointment }>> {
  const db = getFirestore();
  
  let query = db.collection("appointments").where("phone", "==", phone);

  // Filter by status if provided
  if (status) {
    query = query.where("status", "==", status) as any;
  }

  // Filter out past appointments if not including history
  // Look back 3 hours to include recent walk-in appointments
  if (!includeHistory) {
    const now = new Date();
    const threeHoursAgo = new Date(now.getTime() - (3 * 60 * 60 * 1000));
    const cutoffTime = Timestamp.fromDate(threeHoursAgo);
    query = query.where("date", ">=", cutoffTime) as any;
  }

  const snapshot = await query.orderBy("date", "asc").get();

  return snapshot.docs.map(doc => ({
    id: doc.id,
    appointment: doc.data() as Appointment,
  }));
}

/**
 * Get active appointments for a user (pending or confirmed).
 * Includes future scheduled appointments and recent walk-in appointments (within last 3 hours).
 * 
 * @param phone - User's phone number
 * @returns Array of active appointments with their IDs
 */
export async function getActiveAppointments(
  phone: string
): Promise<Array<{ id: string; appointment: Appointment }>> {
  const db = getFirestore();
  const now = new Date();
  
  // Look back 3 hours to catch recent walk-in appointments
  const threeHoursAgo = new Date(now.getTime() - (3 * 60 * 60 * 1000));
  const cutoffTime = Timestamp.fromDate(threeHoursAgo);

  const snapshot = await db
    .collection("appointments")
    .where("phone", "==", phone)
    .where("status", "in", ["pending", "confirmed"])
    .where("date", ">=", cutoffTime)
    .orderBy("date", "asc")
    .get();

  return snapshot.docs.map(doc => ({
    id: doc.id,
    appointment: doc.data() as Appointment,
  }));
}

/**
 * Cancel an appointment by ID.
 * Updates status to "cancelled" and sets updatedAt timestamp.
 * 
 * @param appointmentId - The appointment document ID
 * @returns True if successful, false if appointment not found
 */
export async function cancelAppointment(appointmentId: string): Promise<boolean> {
  const db = getFirestore();
  const appointmentRef = db.collection("appointments").doc(appointmentId);
  
  const doc = await appointmentRef.get();
  if (!doc.exists) {
    return false;
  }

  await appointmentRef.update({
    status: "cancelled",
    updatedAt: Timestamp.now(),
  });

  return true;
}

/**
 * Update appointment status.
 * 
 * @param appointmentId - The appointment document ID
 * @param status - New status
 * @returns True if successful, false if appointment not found
 */
export async function updateAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus
): Promise<boolean> {
  const db = getFirestore();
  const appointmentRef = db.collection("appointments").doc(appointmentId);
  
  const doc = await appointmentRef.get();
  if (!doc.exists) {
    return false;
  }

  await appointmentRef.update({
    status,
    updatedAt: Timestamp.now(),
  });

  return true;
}

/**
 * Get a specific appointment by ID.
 * 
 * @param appointmentId - The appointment document ID
 * @returns The appointment data or null if not found
 */
export async function getAppointmentById(
  appointmentId: string
): Promise<Appointment | null> {
  const db = getFirestore();
  const doc = await db.collection("appointments").doc(appointmentId).get();
  
  if (!doc.exists) {
    return null;
  }

  return doc.data() as Appointment;
}

/**
 * Check if a specific time slot is available on a given date.
 * 
 * @param date - The date to check
 * @param timeSlot - The time slot to check (e.g., "10:00-11:00")
 * @param maxPerSlot - Maximum appointments per slot (default: 1)
 * @returns True if the slot is available, false otherwise
 */
export async function isSlotAvailable(
  date: Timestamp,
  timeSlot: string,
  maxPerSlot: number = 1
): Promise<boolean> {
  const db = getFirestore();

  // Get start and end of day for the date
  const startOfDay = new Date(date.toDate());
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(date.toDate());
  endOfDay.setHours(23, 59, 59, 999);

  // Count appointments for this date and time slot
  const snapshot = await db
    .collection("appointments")
    .where("date", ">=", Timestamp.fromDate(startOfDay))
    .where("date", "<=", Timestamp.fromDate(endOfDay))
    .where("timeSlot", "==", timeSlot)
    .where("status", "in", ["pending", "confirmed"])
    .get();

  return snapshot.size < maxPerSlot;
}

