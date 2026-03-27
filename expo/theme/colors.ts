export const NovaColors = {
  background: "#020617",
  backgroundAlt: "#020617",
  card: "#0f172a",
  cardBorder: "rgba(148,163,184,0.15)",
  textMain: "#e5e7eb",
  textMuted: "#9ca3af",
  accentBlue: "#3b82f6",
  accentGreen: "#22c55e",
  accentPurple: "#8b5cf6",
  accentRed: "#ef4444",
  accentOrange: "#f97316",
  divider: "rgba(31,41,55,0.8)",
  overlay: "rgba(0,0,0,0.6)",
} as const;

export const NovaGradients = {
  background: ["#020617", "#0a0f1e"],
  card: ["#0f172a", "#1e293b"],
  blue: ["#3b82f6", "#1d4ed8"],
  green: ["#22c55e", "#16a34a"],
  purple: ["#8b5cf6", "#7c3aed"],
  red: ["#ef4444", "#dc2626"],
  orange: ["#f97316", "#ea580c"],
} as const;

export const FileTypeColors = {
  video: {
    primary: "#ef4444",
    gradient: ["#ef4444", "#dc2626"] as [string, string],
  },
  image: {
    primary: "#22c55e",
    gradient: ["#22c55e", "#16a34a"] as [string, string],
  },
  document: {
    primary: "#8b5cf6",
    gradient: ["#8b5cf6", "#7c3aed"] as [string, string],
  },
  audio: {
    primary: "#f97316",
    gradient: ["#f97316", "#ea580c"] as [string, string],
  },
  other: {
    primary: "#6b7280",
    gradient: ["#6b7280", "#4b5563"] as [string, string],
  },
} as const;
