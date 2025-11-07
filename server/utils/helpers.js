export const safeInt = (value) => (value !== null && value !== undefined ? parseInt(value) : false);
export const safeFloat = (value) => (value !== null && value !== undefined ? parseFloat(value) : 0.0);

export function generateSessionToken() {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

