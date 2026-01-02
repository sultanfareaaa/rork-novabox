/**
 * Password Hashing Utility for Share Links
 * 
 * SECURITY: Share passwords are stored as hashes in Supabase, never in plain text.
 * This provides protection against database breaches and unauthorized access.
 * 
 * Uses bcryptjs with 10 rounds (industry standard for mobile/web apps).
 * Works in React Native, Expo, and web environments.
 * 
 * NOTE: The external HTML/PHP share page must be updated separately if it needs
 * to validate passwords. This module only handles password logic on the mobile side.
 */

import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

/**
 * Hashes a plain text password using bcrypt.
 * 
 * @param plain - The plain text password to hash
 * @returns The hashed password string (bcrypt format)
 * 
 * @example
 * const hash = await hashPassword("abc123");
 * // Returns: "$2a$10$..."
 */
export async function hashPassword(plain: string): Promise<string> {
  try {
    if (!plain || typeof plain !== "string") {
      throw new Error("Password must be a non-empty string");
    }

    const hash = await bcrypt.hash(plain, SALT_ROUNDS);
    console.log("[PasswordHash] Password hashed successfully (length:", hash.length, ")");
    return hash;
  } catch (error) {
    console.error("[PasswordHash] Error hashing password:", error);
    throw new Error("Failed to hash password");
  }
}

/**
 * Verifies a plain text password against a stored hash.
 * 
 * @param plain - The plain text password to verify
 * @param hash - The stored bcrypt hash to compare against
 * @returns true if the password matches, false otherwise
 * 
 * @example
 * const isValid = await verifyPassword("abc123", storedHash);
 * if (isValid) {
 *   // Password correct
 * }
 */
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    if (!plain || typeof plain !== "string") {
      console.warn("[PasswordHash] Invalid plain password provided");
      return false;
    }

    if (!hash || typeof hash !== "string") {
      console.warn("[PasswordHash] Invalid hash provided");
      return false;
    }

    const isValid = await bcrypt.compare(plain, hash);
    console.log("[PasswordHash] Password verification:", isValid ? "SUCCESS" : "FAILED");
    return isValid;
  } catch (error) {
    console.error("[PasswordHash] Error verifying password:", error);
    return false;
  }
}
