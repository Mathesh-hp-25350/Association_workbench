import crypto from "node:crypto";

const password = process.argv.slice(2).join(" ").trim();
if (!password) {
  console.error("Usage: npm run hash-password -- \"<your-strong-password>\"");
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString("hex");
const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
console.log(`${salt}:${derived.toString("hex")}`);
