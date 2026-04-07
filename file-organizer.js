import process from "process";
import path from "path";
import { Scanner } from "./lib/scanner.js";
import { DuplicatesFinder } from "./lib/duplicates.js";
import { Organizer } from "./lib/organizer.js";
import { Cleanup } from "./lib/cleanup.js";

// Аргументи з командного рядка
const args = process.argv.slice(2);
const command = args[0];
const directory = args[1];

if (!command || !directory) {
  console.log(`
❌ Використання:
  node file-organizer.js <command> <path_to_directory>

Доступні команди:
  scan         — перегляд статистики файлів
  duplicates   — пошук дублікатів
  organize     — сортування по категоріях
  cleanup      — видалення старих файлів
`);
  process.exit(1);
}

// === SCAN ===
if (command === "scan") {
  const scanner = new Scanner();

  scanner.on("scan-start", (data) =>
    console.log(`🔍 Сканування: ${data.directory}`),
  );
  scanner.on("file-found", () => process.stdout.write("."));
  scanner.on("scan-complete", (data) => {
    console.log(`\n✅ Сканування завершено!`);
    console.log(`Файлів: ${data.totalFiles}`);
    console.log(`Розмір: ${(data.totalSize / (1024 * 1024)).toFixed(2)} MB`);
  });

  await scanner.scan(directory);
}

// === DUPLICATES ===
if (command === "duplicates") {
  const finder = new DuplicatesFinder();
  finder.on("duplicates-start", (d) =>
    console.log(`🔎 Пошук дублікатів у: ${d.directory}`),
  );
  finder.on("file-hashed", () => process.stdout.write("."));
  finder.on("duplicates-complete", (data) => {
    console.log(`\n✅ Пошук завершено!`);
    if (data.duplicates.length === 0) console.log("Дублікатів немає 🎉");
    else {
      console.log(`Знайдено ${data.duplicates.length} груп дублікатів:`);
      data.duplicates.forEach((g, i) => {
        console.log(`\nГрупа ${i + 1}:`);
        console.log(`Хеш: ${g.hash.slice(0, 12)}...`);
        g.files.forEach((f) => console.log(`  - ${f}`));
      });
    }
  });

  await finder.findDuplicates(directory);
}

// === ORGANIZE ===
if (command === "organize") {
  const outputIndex = args.indexOf("--output");
  const targetDir =
    outputIndex !== -1
      ? args[outputIndex + 1]
      : path.join(directory, "Organized");

  const organizer = new Organizer();

  organizer.on("organize-start", (data) => {
    console.log(`🗂️ Сортування файлів з ${data.sourceDir}`);
    console.log(`➡️ Результат буде в ${data.targetDir}`);
  });

  organizer.on("file-copied", () => process.stdout.write("."));
  organizer.on("organize-complete", (d) =>
    console.log(`\n✅ Усього скопійовано файлів: ${d.totalFiles}`),
  );

  await organizer.organize(directory, targetDir);
}

// === CLEANUP ===
if (command === "cleanup") {
  const olderIndex = args.indexOf("--older-than");
  const confirm = args.includes("--confirm");

  if (olderIndex === -1 || !args[olderIndex + 1]) {
    console.error("❌ Вкажи параметр: --older-than <days>");
    process.exit(1);
  }

  const daysThreshold = Number(args[olderIndex + 1]);
  const cleaner = new Cleanup();

  cleaner.on("cleanup-start", (data) =>
    console.log(
      `🧹 Пошук файлів старших за ${data.daysThreshold} днів у ${data.directory}...`,
    ),
  );

  cleaner.on("file-deleted", (data) => process.stdout.write("."));
  cleaner.on("cleanup-complete", (data) =>
    console.log(`\n✅ Видалено ${data.deleted} старих файлів!`),
  );

  await cleaner.cleanup(directory, daysThreshold, confirm);
}
