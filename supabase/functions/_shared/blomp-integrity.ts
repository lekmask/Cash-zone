export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifySha256(bytes: Uint8Array, expected: unknown): Promise<boolean> {
  if (typeof expected !== "string" || !/^[a-f0-9]{64}$/i.test(expected)) return false;
  return (await sha256Hex(bytes)).toLowerCase() === expected.toLowerCase();
}
