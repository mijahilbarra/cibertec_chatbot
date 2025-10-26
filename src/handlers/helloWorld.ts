import { onRequest } from "firebase-functions/v2/https";
import "../config/firebase-admin"; // Initialize Firebase Admin SDK

export const helloWorld = onRequest(async (_req, res) => {
  res.status(200).send({ message: "Hello from Firebase Functions TS scaffold!" });
});


