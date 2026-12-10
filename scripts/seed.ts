import fs from "node:fs";
import path from "node:path";
import { DEMO_USERS } from "../lib/constants";
import { resetAndSeedDemoData } from "../lib/seed-data";

function loadEnvFile(filename: string) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadEnvFile(".env.local");
  loadEnvFile(".env");

  console.log("Seeding ReFind demo database...");
  const result = await resetAndSeedDemoData();
  console.log("Seed complete:", result);
  console.log("\nDemo credentials:");
  console.log(`  Owner : ${DEMO_USERS.owner.email} / ${DEMO_USERS.owner.password}`);
  console.log(`  Finder: ${DEMO_USERS.finder.email} / ${DEMO_USERS.finder.password}`);
  console.log(`  Admin : ${DEMO_USERS.admin.email} / ${DEMO_USERS.admin.password}`);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

