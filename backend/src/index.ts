import "dotenv/config";
import { app } from "./app";
import { ensureSchema, pool } from "./db/client";
import { seedAll } from "./db/seed";
import { retentionPolicy } from "./services/retention";
import { startWeeklyScheduler } from "./services/weekly-jobs";

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters");
  if (process.env.NODE_ENV === "production" && process.env.SEED_DEMO === "true") throw new Error("SEED_DEMO=true нельзя использовать в production: пароли демо-аккаунтов общеизвестны");
  retentionPolicy(); // Fail on a wrong value now, not during the nightly cleanup.
  await ensureSchema();
  if (process.env.SEED_DEMO === "true") await seedAll();
  const stopScheduler = startWeeklyScheduler();
  const server = app.listen(Number(process.env.PORT ?? 4000), "127.0.0.1", () => console.log(`Backend ready: http://localhost:${process.env.PORT ?? 4000}`));
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await new Promise<void>(resolve => server.close(() => resolve()));
    await stopScheduler();
    await pool.end();
  };
  process.once("SIGINT", () => { void stop(); });
  process.once("SIGTERM", () => { void stop(); });
}
start().catch(async error => { console.error("Startup failed:", error.code === "53300" ? "53300 — у PostgreSQL закончились подключения. Закройте лишние клиенты (например, pgAdmin) и повторите запуск." : error.code ?? error.message); await pool.end(); process.exitCode = 1; });
