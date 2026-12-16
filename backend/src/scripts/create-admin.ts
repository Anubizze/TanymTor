import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { ensureSchema, pool } from "../db/client";
import { setPassword, temporaryPassword } from "../services/accounts";

/** Creates an administrator or resets the password of an existing one. */
async function main() {
  const args = process.argv.slice(2);
  const option = (name: string) => {
    const index = args.indexOf(`--${name}`);
    return index < 0 ? "" : (args[index + 1] ?? "").trim();
  };
  const email = option("email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Пример: npm run admin:create -- --email admin@school.kz --name "Имя Фамилия"');
  }
  await ensureSchema();
  const user = (await pool.query("SELECT id, role FROM teachers WHERE email=$1", [email])).rows[0];
  if (user && user.role !== "admin") throw new Error("Этот email занят учителем. Укажите другой.");
  const password = temporaryPassword();
  if (user) {
    await setPassword(user.id, password, true);
    await pool.query("UPDATE teachers SET status='approved' WHERE id=$1", [user.id]);
  } else {
    await pool.query(
      `INSERT INTO teachers(id,email,name,password_hash,role,status,approved_at,must_change_password)
       VALUES($1,$2,$3,$4,'admin','approved',now(),true)`,
      [`admin-${randomUUID()}`, email, option("name") || "Администратор", await bcrypt.hash(password, 10)]
    );
  }
  console.log(`${user ? "Пароль администратора сброшен" : "Администратор создан"}: ${email}`);
  console.log(`Временный пароль: ${password}\nПри первом входе система попросит его сменить.`);
}

main()
  .catch((error) => {
    console.error("Не удалось:", error.code ?? error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
