const primaryBlue = "#4C6FFF";
const secondaryBlue = "#6AE4FF";

const gray = {
  50: "#F9FAFB",
  100: "#F3F4F6",
  200: "#E5E7EB",
  300: "#D1D5DB",
  400: "#9CA3AF",
  500: "#6B7280",
  600: "#4B5563",
  700: "#374151",
  800: "#1F2937",
  900: "#1A1A1A",
};

const gradient = {
  start: primaryBlue,
  end: secondaryBlue,
};

const card = {
  background: "#FFFFFF",
  border: "#E5E7EB",
  shadow: "rgba(0, 0, 0, 0.08)",
};

const fileTypeColors = {
  video: {
    primary: "#EF4444",
    light: "#FEE2E2",
    gradient: ["#EF4444", "#F87171"],
  },
  image: {
    primary: "#10B981",
    light: "#D1FAE5",
    gradient: ["#10B981", "#34D399"],
  },
  document: {
    primary: "#8B5CF6",
    light: "#EDE9FE",
    gradient: ["#8B5CF6", "#A78BFA"],
  },
  audio: {
    primary: "#F59E0B",
    light: "#FEF3C7",
    gradient: ["#F59E0B", "#FBBF24"],
  },
  other: {
    primary: "#6B7280",
    light: "#F3F4F6",
    gradient: ["#6B7280", "#9CA3AF"],
  },
};

export default {
  primary: primaryBlue,
  secondary: secondaryBlue,
  gradient,
  fileTypeColors,
  light: {
    text: gray[900],
    background: "#F5F7FA",
    backgroundTint: "#FAFBFC",
    tint: primaryBlue,
    tabIconDefault: gray[400],
    tabIconSelected: primaryBlue,
    card,
  },
  gray,
  card,
};
