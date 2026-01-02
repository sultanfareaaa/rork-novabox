import { FileItem } from "@/types";

/**
 * Returns the display name for a file.
 * Falls back to extracting the name from the storage path if display_name is not set.
 * 
 * Note: The Supabase `files` table should include an optional `display_name` text column
 * for this feature to work properly.
 */
export function getFileDisplayName(file: FileItem): string {
  if (file.displayName && file.displayName.trim().length > 0) {
    return file.displayName.trim();
  }

  const pathPart = file.uri ?? "";
  const pieces = pathPart.split("/");
  const lastPart = pieces[pieces.length - 1] || "";

  if (lastPart) {
    try {
      return decodeURIComponent(lastPart);
    } catch {
      return lastPart;
    }
  }

  return file.name || "Untitled file";
}

/**
 * Validates a file name for rename operations.
 * Returns an error message string if invalid, or null if valid.
 */
export function validateFileName(name: string): string | null {
  const trimmed = name.trim();

  if (!trimmed) {
    return "Name cannot be empty";
  }

  if (trimmed.length > 255) {
    return "Name is too long (max 255 characters)";
  }

  if (/[\\/]/.test(trimmed)) {
    return "Name cannot contain / or \\";
  }

  return null;
}
