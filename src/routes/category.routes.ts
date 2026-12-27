import { Router } from "express";
import { z } from "zod";
import { AppDataSource } from "../config/data-source";
import { Category } from "../entities/Category";
import { Product } from "../entities/Product";
import { requireAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/AppError";
import { uniqueSlug } from "../utils/slug";

const router = Router();
const repo = () => AppDataSource.getRepository(Category);
const id = z.coerce.number().int().positive();
const schema = z.object({
  name: z.string().trim().min(1),
  slug: z.string().trim().optional(),
  showOnHome: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});

router.get("/", async (_req, res) => {
  const data = await repo().find({ order: { sortOrder: "ASC", id: "ASC" } });
  res.json({ success: true, data });
});

// home page: category wise latest 5 product
router.get("/home", async (_req, res) => {
  const categories = await repo().find({
    where: { showOnHome: true },
    order: { sortOrder: "ASC", id: "ASC" },
  });

  const data = await Promise.all(
    categories.map(async (category) => ({
      ...category,
      products: await AppDataSource.getRepository(Product).find({
        where: { isActive: true, category: { id: category.id } },
        relations: { variants: true },
        order: { createdAt: "DESC" },
        take: 12,
      }),
    })),
  );

  res.json({ success: true, data });
});

router.post("/", requireAdmin, async (req, res) => {
  const body = schema.parse(req.body);
  const slug = await uniqueSlug(repo(), body.slug || body.name);
  const data = await repo().save({ ...body, slug });
  res.status(201).json({ success: true, data });
});

router.put("/:id", requireAdmin, async (req, res) => {
  const body = schema.parse(req.body);
  const category = await repo().findOneBy({ id: id.parse(req.params.id) });
  if (!category) throw new AppError(404, "Category not found");

  const slug = body.slug ? await uniqueSlug(repo(), body.slug, category.id) : category.slug;
  const data = await repo().save({ ...category, ...body, slug });
  res.json({ success: true, data });
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const result = await repo().delete(id.parse(req.params.id));
  if (!result.affected) throw new AppError(404, "Category not found");
  res.json({ success: true });
});

export default router;