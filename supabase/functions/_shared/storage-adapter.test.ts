import type {
  EncryptedStorageAdapter,
  StorageCapabilities,
  StorageConnectionResult,
  StorageListPage,
  StorageObjectStat
} from "./storage-adapter.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

class FakeEncryptedAdapter implements EncryptedStorageAdapter {
  readonly provider = "sftp" as const;
  readonly protocol = "sftp" as const;
  readonly capabilities: StorageCapabilities = {
    read: true, write: true, delete: true, list: true,
    checksum: true, serverSideVersioning: false
  };
  lastPut: Uint8Array | null = null;
  closed = false;

  async testConnection(): Promise<StorageConnectionResult> {
    return {
      ok: true, protocol: this.protocol, checkedAt: new Date(0).toISOString(),
      latencyMs: 1, capabilities: this.capabilities
    };
  }
  async putEncryptedObject(key: string, ciphertext: Uint8Array): Promise<StorageObjectStat> {
    this.lastPut = ciphertext.slice();
    return { key, sizeBytes: ciphertext.byteLength };
  }
  async getEncryptedObject(_key: string): Promise<Uint8Array> { return this.lastPut?.slice() ?? new Uint8Array(); }
  async statObject(key: string): Promise<StorageObjectStat> {
    return { key, sizeBytes: this.lastPut?.byteLength ?? 0 };
  }
  async listObjects(_prefix: string, _cursor?: string | null): Promise<StorageListPage> {
    return { objects: [], nextCursor: null };
  }
  async deleteObject(_key: string): Promise<void> { this.lastPut = null; }
  async close(): Promise<void> { this.closed = true; }
}

Deno.test("storage adapter contract exposes protocol and explicit capabilities", async () => {
  const adapter = new FakeEncryptedAdapter();
  const result = await adapter.testConnection();
  assert(result.ok, "fake transport should pass its contract test");
  assert(result.protocol === "sftp", "protocol must be explicit");
  assert(result.capabilities.serverSideVersioning === false, "unsupported capability must stay false");
  await adapter.close();
  assert(adapter.closed, "adapter close must release transport resources");
});

Deno.test("storage adapter passes ciphertext bytes without transforming them", async () => {
  const adapter = new FakeEncryptedAdapter();
  const ciphertext = new Uint8Array([0x43, 0x5a, 0x45, 0x4e, 0x43, 0x31, 1, 2, 3]);
  await adapter.putEncryptedObject("owner/test/object.bin", ciphertext);
  const returned = await adapter.getEncryptedObject("owner/test/object.bin");
  assert(adapter.lastPut !== ciphertext, "adapter should not retain caller-owned mutable buffer");
  assert(returned.length === ciphertext.length, "ciphertext length must be preserved");
  assert(returned.every((value, index) => value === ciphertext[index]), "ciphertext bytes must be preserved");
});

Deno.test("storage adapter reports pagination without inventing a next cursor", async () => {
  const adapter = new FakeEncryptedAdapter();
  const page = await adapter.listObjects("owner/test/");
  assert(Array.isArray(page.objects), "list result must contain objects");
  assert(page.nextCursor === null, "empty fake page must not invent a cursor");
});
