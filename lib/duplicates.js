import { EventEmitter } from "events";
import fs from "fs";
import path from "path";
import crypto from "crypto";

export class DuplicatesFinder extends EventEmitter {
  async findDuplicates(directory) {
    this.emit("duplicates-start", { directory });

    const fileHashes = new Map();

    // Рекурсивне сканування для збирання хешів
    const scanDir = async (dirPath) => {
      const entries = await fs.promises.readdir(dirPath, {
        withFileTypes: true,
      });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          await scanDir(fullPath);
        } else if (entry.isFile()) {
          try {
            const hash = await this.calculateHash(fullPath);
            if (!fileHashes.has(hash)) fileHashes.set(hash, []);
            fileHashes.get(hash).push(fullPath);
            this.emit("file-hashed", { path: fullPath });
          } catch (err) {
            console.error(
              `❌ Помилка при обчисленні хешу для ${fullPath}: ${err.message}`,
            );
          }
        }
      }
    };

    await scanDir(directory);

    // Знайдені дублікати
    const duplicates = [];
    for (const [hash, paths] of fileHashes.entries()) {
      if (paths.length > 1) {
        duplicates.push({ hash, files: paths });
      }
    }

    this.emit("duplicates-complete", { duplicates });
  }

  // Обчислення SHA-256 хешу через потік
  calculateHash(filePath) {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash("sha256");
      const stream = fs.createReadStream(filePath);

      stream.on("data", (chunk) => hash.update(chunk));
      stream.on("end", () => resolve(hash.digest("hex")));
      stream.on("error", reject);
    });
  }
}
