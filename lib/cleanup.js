import fs from "fs/promises";
import path from "path";
import { EventEmitter } from "events";

export class Cleanup extends EventEmitter {
  async cleanup(directory, daysThreshold, confirm = false) {
    this.emit("cleanup-start", { directory, daysThreshold });

    const filesToDelete = [];

    // Рекурсивний обхід директорії
    const walkDir = async (dirPath) => {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          await walkDir(fullPath);
        } else {
          const stats = await fs.stat(fullPath);
          const ageDays =
            (Date.now() - stats.mtime.getTime()) / (1000 * 60 * 60 * 24);
          if (ageDays > daysThreshold) {
            filesToDelete.push({
              path: fullPath,
              size: stats.size,
              modified: new Date(stats.mtime).toISOString().split("T")[0],
            });
          }
        }
      }
    };

    await walkDir(directory);

    // Якщо нічого не знайдено
    if (filesToDelete.length === 0) {
      console.log("✅ Старих файлів не знайдено.");
      return;
    }

    console.log(
      `\n🧹 Знайдено ${filesToDelete.length} старих файлів (> ${daysThreshold} днів):\n`,
    );
    filesToDelete.forEach((f) =>
      console.log(`- ${f.path} (змінено: ${f.modified})`),
    );

    if (!confirm) {
      console.log(
        "\n⚠️  Режим dry-run: файли не видалено. Для реального видалення додай --confirm",
      );
      return;
    }

    // Видалення файлів
    console.log("\n⏳ Видаляємо файли...");
    for (const file of filesToDelete) {
      await fs.unlink(file.path);
      this.emit("file-deleted", { path: file.path });
    }

    console.log(`\n✅ Видалено ${filesToDelete.length} файлів!`);
    this.emit("cleanup-complete", { deleted: filesToDelete.length });
  }
}
