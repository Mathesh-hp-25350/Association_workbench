// Prints the Zoho refresh token(s) that auto sync currently stores (decrypted), so you can put ONE of them in .env as
// CREATOR_REFRESH_TOKEN. Run it on the machine that runs the service:  npm.cmd run print-sync-token --prefix server
// The output is a secret: copy it straight into .env and never paste it in chat, tickets or git.
import pg from "pg";
import { env } from "../config/env.js";
import { openToken } from "../creator/tokenVault.js";

const pool = new pg.Pool({ connectionString: env.databaseUrl, max: 1 });
try {
  const { rows } = await pool.query("SELECT value FROM app_settings WHERE key = 'auto_sync'");
  const teams = rows[0]?.value?.teams || {};
  let found = 0;
  for (const [team, cfg] of Object.entries(teams)) {
    if (!cfg?.tokenEnc) continue;
    const token = openToken(cfg.tokenEnc);
    console.log(`\n[${team}] saved by: ${cfg.configuredBy || "unknown"}`);
    console.log(token ? `CREATOR_REFRESH_TOKEN=${token}` : "  (could not decrypt - SESSION_SECRET must be the same as when it was saved)");
    if (token) found += 1;
  }
  if (!found) console.log("No saved auto-sync token found. Enable Auto sync once as the owner of the Zoho client, then run this again.");
} finally {
  await pool.end();
}
