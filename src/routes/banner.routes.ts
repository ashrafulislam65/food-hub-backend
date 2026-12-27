import { Router } from "express";
import { z } from "zod";
import { AppDataSource } from "../config/data-source";
import { Banner } from "../entities/Banner";
import { requireAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/AppError";

const router = Router();
const repo = () => AppDataSource.getRepository(Banner);
const id = z.coerce.number().int().positive();
const schema = z.object({
  image: z.string().url(),
  link: z.string().nullable().default(null),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
  position: z.enum(["main", "side"]).default("main"),
});

router.get("/", async (_req, res) => {
  const data = await repo().find({ where: { isActive: true }, order: { sortOrder: "ASC" } });
  res.json({ success: true, data });
});

router.get("/all", requireAdmin, async (_req, res) => {
  res.json({ success: true, data: await repo().find({ order: { sortOrder: "ASC" } }) });
});

router.post("/", requireAdmin, async (req, res) => {
  const data = await repo().save(schema.parse(req.body));
  res.status(201).json({ success: true, data });
});

router.put("/:id", requireAdmin, async (req, res) => {
  const body = schema.parse(req.body);
  const banner = await repo().findOneBy({ id: id.parse(req.params.id) });
  if (!banner) throw new AppError(404, "Banner not found");
  res.json({ success: true, data: await repo().save({ ...banner, ...body }) });
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const result = await repo().delete(id.parse(req.params.id));
  if (!result.affected) throw new AppError(404, "Banner not found");
  res.json({ success: true });
});

export default router;