import bcrypt from "bcryptjs";
import { AppDataSource } from "./config/data-source";
import { Setting } from "./entities/Setting";
import { User } from "./entities/User";

async function seed() {
  await AppDataSource.initialize();

  const users = AppDataSource.getRepository(User);

  // kono admin na thaklei shudhu banabe
  if ((await users.count()) === 0) {
    const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error("ADMIN_EMAIL / ADMIN_PASSWORD missing");

    await users.save({
      name: "Admin",
      email: ADMIN_EMAIL.toLowerCase(),
      password: await bcrypt.hash(ADMIN_PASSWORD, 10),
    });
    console.log("Admin created");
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