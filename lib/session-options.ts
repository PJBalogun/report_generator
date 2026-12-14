export const DEFAULT_SESSION = "2026/2027";

export const SESSION_OPTIONS = [
  DEFAULT_SESSION,
  "2025/2026",
  "2027/2028",
  "2028/2029",
  "2029/2030",
  "2030/2031",
];

export const preferredSession = (availableSessions: string[]) =>
  availableSessions.includes(DEFAULT_SESSION)
    ? DEFAULT_SESSION
    : SESSION_OPTIONS.find((session) => availableSessions.includes(session)) ?? DEFAULT_SESSION;
