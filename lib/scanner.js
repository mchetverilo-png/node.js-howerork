import { EventEmitter } from "events";
import fs from "fs/promises";
import path from "path";

export class Scanner extends EventEmitter {
  async scan(directory) {
    this.emit("scan-start", { directory });
    const files = await fs.readdir(directory, { recursive: true });
    let totalSize = 0;

    for (const file of files) {
      const filePath = path.join(directory, file);
      const stats = await fs.stat(filePath);
      totalSize += stats.size;
      this.emit("file-found", { path: filePath, size: stats.size });
    }

    this.emit("scan-complete", { totalFiles: files.length, totalSize });
  }
}
