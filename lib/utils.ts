export function formatFileSize(
  value?: number | string | null
): string {
  if (value === null || value === undefined || value === "") return "0 B";

  if (typeof value === "string") {
    const numeric = Number(value);
    if (Number.isNaN(numeric)) {
      return value;
    }
    value = numeric;
  }

  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let num = value;

  while (num >= 1024 && i < units.length - 1) {
    num /= 1024;
    i++;
  }

  return `${num.toFixed(1)} ${units[i]}`;
}

export type NovaBoxErrorCode =
  | "network"
  | "timeout"
  | "invalid_url"
  | "unsupported_domain"
  | "no_files_imported"
  | "file_too_large"
  | "not_authenticated"
  | "storage_error"
  | "database_error"
  | "share_expired"
  | "no_file_ids"
  | "unknown";

export function getFriendlyErrorMessage(code: NovaBoxErrorCode): string {
  switch (code) {
    case "network":
      return "Check your internet connection and try again.";
    case "timeout":
      return "The request took too long. Please try again.";
    case "invalid_url":
      return "This link doesn't look valid. Please check it and try again.";
    case "unsupported_domain":
      return "Only NovaBox share links are supported.";
    case "no_files_imported":
      return "No files could be imported. The files may have been removed.";
    case "file_too_large":
      return "This file is too large. Try a smaller file.";
    case "not_authenticated":
      return "Please sign in to continue.";
    case "storage_error":
      return "Upload failed. Please try again.";
    case "database_error":
      return "Something went wrong saving your file. Please try again.";
    case "share_expired":
      return "This share link is no longer available.";
    case "no_file_ids":
      return "This share link is missing file information.";
    case "unknown":
    default:
      return "Something went wrong. Please try again.";
  }
}

export function categorizeError(error: unknown): NovaBoxErrorCode {
  if (!error) return "unknown";
  
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  
  if (message.includes("network") || message.includes("connection")) {
    return "network";
  }
  if (message.includes("timeout") || message.includes("timed out")) {
    return "timeout";
  }
  if (message.includes("invalid url") || message.includes("malformed")) {
    return "invalid_url";
  }
  if (message.includes("novabox") || message.includes("domain")) {
    return "unsupported_domain";
  }
  if (message.includes("expired") || message.includes("not valid")) {
    return "share_expired";
  }
  if (message.includes("no file") || message.includes("file ids")) {
    return "no_file_ids";
  }
  if (message.includes("too large") || message.includes("size limit")) {
    return "file_too_large";
  }
  if (message.includes("sign in") || message.includes("not logged")) {
    return "not_authenticated";
  }
  if (message.includes("storage") || message.includes("upload")) {
    return "storage_error";
  }
  if (message.includes("database") || message.includes("insert")) {
    return "database_error";
  }
  
  return "unknown";
}
