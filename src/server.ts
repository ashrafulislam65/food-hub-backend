import "reflect-metadata";
import app from "./app";
import { AppDataSource } from "./config/data-source";
import { env } from "./config/env";

async function start() {
  try {
    await AppDataSource.initialize();
    console.log("Database connected");
    app.listen(env.PORT, () => console.log(`Server: http://localhost:${env.PORT}`));
  } catch (error) {
    console.error("Startup failed:", error);
    process.exit(1);
  }
}

start();