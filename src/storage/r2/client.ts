import fs from "fs";
import path from "path";

const DEFAULT_BASE_PATH = path.resolve("./data/artifacts");

export class R2Client {
  private basePath: string;

  constructor(basePath?: string) {
    this.basePath = basePath ?? DEFAULT_BASE_PATH;
    fs.mkdirSync(this.basePath, { recursive: true });
  }

  private resolve(key: string): string {
    const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
    return path.join(this.basePath, normalized);
  }

  async get(key: string): Promise<{ text: () => Promise<string>; arrayBuffer: () => Promise<ArrayBuffer> } | null> {
    const filePath = this.resolve(key);
    try {
      const buffer = fs.readFileSync(filePath);
      return {
        text: async () => buffer.toString("utf-8"),
        arrayBuffer: async () => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
      };
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async getText(key: string): Promise<string | null> {
    const obj = await this.get(key);
    if (!obj) return null;
    return obj.text();
  }

  async getJson<T = unknown>(key: string): Promise<T | null> {
    const text = await this.getText(key);
    if (text === null) return null;
    return JSON.parse(text) as T;
  }

  async put(
    key: string,
    value: string | Buffer | ArrayBuffer
  ): Promise<{ key: string; size: number }> {
    const filePath = this.resolve(key);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const buf =
      typeof value === "string"
        ? Buffer.from(value, "utf-8")
        : Buffer.from(value as ArrayBuffer);
    fs.writeFileSync(filePath, buf);
    return { key, size: buf.length };
  }

  async putJson<T = unknown>(key: string, value: T): Promise<{ key: string; size: number }> {
    return this.put(key, JSON.stringify(value));
  }

  async putText(key: string, value: string): Promise<{ key: string; size: number }> {
    return this.put(key, value);
  }

  async putMarkdown(key: string, value: string): Promise<{ key: string; size: number }> {
    return this.put(key, value);
  }

  async delete(key: string): Promise<void> {
    try {
      fs.unlinkSync(this.resolve(key));
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  }

  async deleteMany(keys: string[]): Promise<void> {
    for (const key of keys) {
      await this.delete(key);
    }
  }

  async list(options?: { prefix?: string; limit?: number }): Promise<{ objects: Array<{ key: string }> }> {
    const keys = await this.listKeys(options?.prefix, options?.limit);
    return { objects: keys.map((key) => ({ key })) };
  }

  async listKeys(prefix?: string, limit?: number): Promise<string[]> {
    const results: string[] = [];

    const walk = (dir: string, relPath: string = ""): void => {
      try {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (limit && results.length >= limit) return;
          const name = relPath ? `${relPath}/${entry.name}` : entry.name;
          if (entry.isFile()) {
            if (!prefix || name.startsWith(prefix)) {
              results.push(name);
            }
          } else if (entry.isDirectory()) {
            walk(path.join(dir, entry.name), name);
          }
        }
      } catch {
        // directory doesn't exist
      }
    };

    walk(this.basePath);
    return results;
  }

  async exists(key: string): Promise<boolean> {
    return fs.existsSync(this.resolve(key));
  }

  async head(key: string): Promise<{ key: string; size: number } | null> {
    try {
      const stat = fs.statSync(this.resolve(key));
      return { key, size: stat.size };
    } catch {
      return null;
    }
  }
}

export function createR2Client(basePath?: string): R2Client {
  return new R2Client(basePath);
}
