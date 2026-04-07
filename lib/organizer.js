import { EventEmitter } from "events";
import fs from "fs/promises";
import path from "path";
import { pipeline } from "stream/promises";
import fsSync from "fs";

// Категорії файлів за розширеннями
const categories = {
  Documents: [".pdf", ".docx", ".doc", ".txt", ".md", ".xlsx", ".pptx"],
  Images: [".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".bmp"],
  Archives: [".zip", ".rar", ".tar", ".gz", ".7z"],
  Code: [".js", ".py", ".java", ".cpp", ".html", ".css", ".json"],
  Videos: [".mp4", ".avi", ".mkv", ".mov", ".webm"],
  Other: [],
};

export class Organizer extends EventEmitter {
  async organize(sourceDir, targetDir) {
    this.emit("organize-start", { sourceDir, targetDir });

    // створюємо всі теки для категорій
    for (const category of Object.keys(categories)) {
      const targetPath = path.join(targetDir, category);
      await fs.mkdir(targetPath, { recursive: true });
    }

    const files = await fs.readdir(sourceDir, { recursive: true });

    let processed = 0;

    for (const file of files) {
      const filePath = path.join(sourceDir, file);
      const stats = await fs.stat(filePath);
      if (!stats.isFile()) continue;

      const ext = path.extname(file).toLowerCase();

      // визначаємо категорію
      let category = "Other";
      for (const [key, exts] of Object.entries(categories)) {
        if (exts.includes(ext)) {
          category = key;
          break;
        }
      }

      const destPath = path.join(targetDir, category, path.basename(file));
      processed++;

      // вибираємо метод копіювання залежно від розміру
      if (stats.size < 10 * 1024 * 1024) {
        // менше 10 МБ
        await fs.copyFile(filePath, destPath);
      } else {
        // великі файли >10MB
        await pipeline(
          fsSync.createReadStream(filePath),
          fsSync.createWriteStream(destPath),
        );
      }

      this.emit("file-copied", {
        file: filePath,
        dest: destPath,
        index: processed,
      });
    }

    this.emit("organize-complete", { totalFiles: processed });
  }
}
