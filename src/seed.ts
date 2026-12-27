import bcrypt from "bcryptjs";
import { AppDataSource } from "./config/data-source";
import { Setting } from "./entities/Setting";
import { User } from "./entities/User";

async function seed() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error("ADMIN_EMAIL / ADMIN_PASSWORD missing");

  await AppDataSource.initialize();

  const users = AppDataSource.getRepository(User);
  const email = ADMIN_EMAIL.toLowerCase();
  if (!(await users.findOneBy({ email }))) {
    await users.save({ name: "Admin", email, password: await bcrypt.hash(ADMIN_PASSWORD, 10) });
  }

  const settings = AppDataSource.getRepository(Setting);
  if ((await settings.count()) === 0) await settings.save({});

  console.log("Seed done");
  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});