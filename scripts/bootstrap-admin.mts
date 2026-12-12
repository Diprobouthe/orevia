import "dotenv/config";
import { ensureClassicAdminCredential } from "../server/classicAdmin";
import { closeDb } from "../server/db";
import { ENV } from "../server/_core/env";
try {
  if (ENV.adminInitialPassword.length < 12 || ENV.adminInitialPassword.startsWith("REPLACE_")) throw new Error("Set ADMIN_INITIAL_PASSWORD before bootstrap.");
  const credential = await ensureClassicAdminCredential();
  if (!credential) throw new Error("Database or admin credentials unavailable.");
  console.log("Initial administrator available.");
} finally { await closeDb(); }
