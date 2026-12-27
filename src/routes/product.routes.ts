import { Router } from "express";
import { In } from "typeorm";
import { z } from "zod";
import { AppDataSource } from "../config/data-source";
import { Product } from "../entities/Product";
import { requireAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/AppError";
import { matches } from "../utils/search";
import { uniqueSlug } from "../utils/slug";

const router = Router();
const repo = () => AppDataSource.getRepository(Product);
const id = z.coerce.number().int().positive();
const relations = { variants: true, category: true };

const schema = z.object({
  name: z.string().trim().min(1),
  slug: z.string().trim().optional(),
  description: z.string().nullable().default(null),
  images: z.array(z.string().url()).default([]),
  isActive: z.boolean().default(true),
  categoryId: z.number().int().positive(),
  variants: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(1),
        price: z.number().int().positive(),
        oldPrice: z.number().int().positive().nullable().default(null),
        stock: z.number().int().min(0).default(0),
      }),
    )
    .min(1),
});

const query = z.object({
  category: z.string().optional(),
  search: z.string().trim().max(100).optional(),
  min: z.coerce.number().int().min(0).optional(),
  max: z.coerce.number().int().min(0).optional(),
  sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"),
  stock: z.literal("1").optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

type Row = {
  id: number;
  name: string;
  slug: string;
  categoryName: string;
  categorySlug: string;
};

async function list(input: unknown, onlyActive: boolean) {
  const { category, search, min, max, sort, stock, page, limit } = query.parse(input);

  const qb = repo()
    .createQueryBuilder("product")
    .innerJoin("product.category", "category")
    .innerJoin("product.variants", "v")
    .select("product.id", "id")
    .addSelect("product.name", "name")
    .addSelect("product.slug", "slug")
    .addSelect("category.name", "categoryName")
    .addSelect("category.slug", "categorySlug")
    .groupBy("product.id")
    .addGroupBy("category.id");

  if (onlyActive) qb.andWhere("product.isActive = true");
  if (category) qb.andWhere("category.slug = :category", { category });

  // card e shobcheye kom dam dekhay, tai filter o oi dam e
  if (min !== undefined) qb.andHaving("MIN(v.price) >= :min", { min });
  if (max !== undefined) qb.andHaving("MIN(v.price) <= :max", { max });
  if (stock) qb.andHaving("SUM(v.stock) > 0");

  if (sort === "newest") qb.orderBy("product.createdAt", "DESC");
  else qb.orderBy("MIN(v.price)", sort === "price_asc" ? "ASC" : "DESC");
  qb.addOrderBy("product.id", "DESC");

  let rows = await qb.getRawMany<Row>();

  // বাংলা, English ar Banglish search
  if (search) {
    rows = rows.filter((r) =>
      matches(search, `${r.name} ${r.slug} ${r.categoryName} ${r.categorySlug}`),
    );
  }

  const ids = rows.slice((page - 1) * limit, page * limit).map((r) => r.id);
  const products = ids.length ? await repo().find({ where: { id: In(ids) }, relations }) : [];
  const data = ids.map((id) => products.find((p) => p.id === id)!);

  return { success: true, data, total: rows.length, page, totalPages: Math.ceil(rows.length / limit) };
}

router.get("/", async (req, res) => {
  res.json(await list(req.query, true));
});

router.get("/admin/all", requireAdmin, async (req, res) => {
  res.json(await list(req.query, false));
});

router.get("/:slug", async (req, res) => {
  const data = await repo().findOne({
    where: { slug: String(req.params.slug), isActive: true },
    relations,
  });
  if (!data) throw new AppError(404, "Product not found");
  res.json({ success: true, data });
});

router.post("/", requireAdmin, async (req, res) => {
  const { categoryId, variants, ...body } = schema.parse(req.body);
  const slug = await uniqueSlug(repo(), body.slug || body.name);

  const data = await repo().save(
    repo().create({
      ...body,
      slug,
      category: { id: categoryId },
      variants: variants.map(({ id: _ignored, ...variant }) => variant),
    }),
  );
  res.status(201).json({ success: true, data });
});

router.put("/:id", requireAdmin, async (req, res) => {
  const { categoryId, variants, ...body } = schema.parse(req.body);
  const product = await repo().findOne({
    where: { id: id.parse(req.params.id) },
    relations,
  });
  if (!product) throw new AppError(404, "Product not found");

  const ownIds = new Set(product.variants.map((v) => v.id));
  if (variants.some((v) => v.id && !ownIds.has(v.id))) {
    throw new AppError(400, "Invalid variant id");
  }

  const slug = body.slug ? await uniqueSlug(repo(), body.slug, product.id) : product.slug;
  Object.assign(product, body, { slug, category: { id: categoryId }, variants });

  const data = await repo().save(product);
  res.json({ success: true, data });
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const result = await repo().delete(id.parse(req.params.id));
  if (!result.affected) throw new AppError(404, "Product not found");
  res.json({ success: true });
});

export default router;