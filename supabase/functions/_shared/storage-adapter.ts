/**
 * Shared storage transport contract for CASH ZONE Memory Cloud.
 *
 * Adapters receive ciphertext only. Encryption, owner authorization, Vault secret
 * resolution, metadata indexing, routing and audit remain outside this interface.
 * No concrete SFTP/FTPS implementation is enabled by this contract.
 */
export type StorageProtocol = "s3" | "swift" | "sftp" | "ftps";
export type StorageProvider = "blomp_s3" | "blomp_swift" | "sftp" | "ftps";

export type StorageCapabilities = {
  read: boolean;
  write: boolean;
  delete: boolean;
  list: boolean;
  checksum: boolean;
  serverSideVersioning: boolean;
};

export type StorageObjectStat = {
  key: string;
  sizeBytes: number;
  checksumSha256?: string;
  version?: string;
  modifiedAt?: string;
};

export type StorageListPage = {
  objects: StorageObjectStat[];
  nextCursor: string | null;
};

export type StorageConnectionResult = {
  ok: boolean;
  protocol: StorageProtocol;
  checkedAt: string;
  latencyMs: number;
  capabilities: StorageCapabilities;
  errorCode?: string;
};

export interface EncryptedStorageAdapter {
  readonly provider: StorageProvider;
  readonly protocol: StorageProtocol;
  readonly capabilities: StorageCapabilities;

  testConnection(signal?: AbortSignal): Promise<StorageConnectionResult>;
  putEncryptedObject(
    key: string,
    ciphertext: Uint8Array,
    signal?: AbortSignal
  ): Promise<StorageObjectStat>;
  getEncryptedObject(key: string, signal?: AbortSignal): Promise<Uint8Array>;
  statObject(key: string, signal?: AbortSignal): Promise<StorageObjectStat>;
  listObjects(
    prefix: string,
    cursor?: string | null,
    signal?: AbortSignal
  ): Promise<StorageListPage>;
  deleteObject(key: string, signal?: AbortSignal): Promise<void>;
  close(): Promise<void>;
}
