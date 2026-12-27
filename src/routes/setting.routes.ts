import { Router } from "express";
import { z } from "zod";
import { AppDataSource } from "../config/data-source";
import { Setting } from "../entities/Setting";
import { requireAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/AppError";

const router = Router();
const repo = () => AppDataSource.getRepository(Setting);
const schema = z.object({
  deliveryInsideDhaka: z.number().int().min(0),
  deliveryOutsideDhaka: z.number().int().min(0),
  phone: z.string().trim().nullable().default(null),
});

async function current() {
  const [setting] = await repo().find({ take: 1 });
  if (!setting) throw new AppError(404, "Run npm run seed first");
  return setting;
}

router.get("/", async (_req, res) => {
  res.json({ success: true, data: await current() });
});

router.put("/", requireAdmin, async (req, res) => {
  const body = schema.parse(req.body);
  res.json({ success: true, data: await repo().save({ ...(await current()), ...body }) });
});

export default router;