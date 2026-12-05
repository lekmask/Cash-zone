const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;

export function normalizeProfileUsername(value) {
  const username = String(value ?? "").trim().toLowerCase();
  return USERNAME_PATTERN.test(username) ? username : null;
}
