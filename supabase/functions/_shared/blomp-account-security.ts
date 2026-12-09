export const BLOMP_NATIVE_PROTOCOLS = ["S3", "OpenStack Swift"] as const;
export const BLOMP_OPTIONAL_TRANSFER_GATEWAY = {
  provider: "SFTPGo",
  protocols: ["FTP", "SFTP"]
} as const;

export const BLOMP_S3_ENDPOINT = "https://storage.blomp.com";
export const BLOMP_S3_REGION = "us-east-1";
export const BLOMP_NAMESPACES = [
  "IA_MEMORY",
  "BACKUP",
  "DEVELOPMENT",
  "AGENTS_IA",
  "OWNER",
  "DATA_ARCHIVES"
] as const;

export type BlompNamespace = typeof BLOMP_NAMESPACES[number];

export function isValidBlompLabel(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 2 && value.trim().length <= 100
    && !/[\u0000-\u001f]/.test(value);
}

export function isValidBlompBucket(value: unknown): value is string {
  return typeof value === "string"
    && value.length >= 3 && value.length <= 63
    && /^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(value)
    && !value.includes("..")
    && !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value);
}

export function isValidBlompCredentials(accessKeyId: unknown, secretAccessKey: unknown): boolean {
  return typeof accessKeyId === "string" && accessKeyId.trim().length >= 8 && accessKeyId.trim().length <= 128
    && typeof secretAccessKey === "string" && secretAccessKey.length >= 16 && secretAccessKey.length <= 256
    && !/[\r\n]/.test(accessKeyId + secretAccessKey);
}

export function isBlompNamespace(value: unknown): value is BlompNamespace {
  return typeof value === "string" && BLOMP_NAMESPACES.includes(value as BlompNamespace);
}
