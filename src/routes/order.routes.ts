import ExcelJS from "exceljs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { And, EntityManager, FindOperator, LessThanOrEqual, MoreThanOrEqual } from "typeorm";
import { z } from "zod";
import { AppDataSource } from "../config/data-source";
import { Order, OrderStatus } from "../entities/Order";
import { OrderItem } from "../entities/OrderItem";
import { ProductVariant } from "../entities/ProductVariant";
import { Setting } from "../entities/Setting";
import { requireAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/AppError";

const router = Router();
const repo = () => AppDataSource.getRepository(Order);
const orderLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 100 });

const createSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^01[3-9]\d{8}$/, "Sothik mobile number din"),
  address: z.string().trim().min(5).max(500),
  note: z.string().trim().max(500).optional(),
  deliveryArea: z.enum(["inside_dhaka", "outside_dhaka"]),
  source: z.enum(["website", "facebook"]).default("website"),
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(20),
});

const filterSchema = z.object({
  status: z.enum(OrderStatus).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  page: z.coerce.number().int().min(1).default(1),
});

function buildWhere({ status, from, to }: z.infer<typeof filterSchema>) {
  const dates: FindOperator<Date>[] = [];
  if (from) dates.push(MoreThanOrEqual(new Date(`${from}T00:00:00+06:00`)));
  if (to) dates.push(LessThanOrEqual(new Date(`${to}T23:59:59.999+06:00`)));

  return {
    ...(status && { status }),
    ...(dates.length && { createdAt: And(...dates) }),
  };
}

async function takeStock(manager: EntityManager, variantId: number, quantity: number) {
  const result = await manager
    .createQueryBuilder()
    .update(ProductVariant)
    .set({ stock: () => "stock - :quantity" })
    .where("id = :variantId AND stock >= :quantity", { variantId, quantity })
    .execute();

  if (!result.affected) throw new AppError(400, "Stock shesh, ba porjapto nei");
}

// customer order (public)
router.post("/", orderLimiter, async (req, res) => {
  const body = createSchema.parse(req.body);

  const order = await AppDataSource.transaction(async (manager) => {
    const items: OrderItem[] = [];

    for (const { variantId, quantity } of body.items) {
      const variant = await manager.findOne(ProductVariant, {
        where: { id: variantId },
        relations: { product: true },
      });
      if (!variant || !variant.product.isActive) throw new AppError(400, "Product pawa jacche na");

      await takeStock(manager, variantId, quantity);

      items.push(
        manager.create(OrderItem, {
          variant: { id: variantId },
          productName: variant.product.name,
          variantName: variant.name,
          price: variant.price, // dam sob somoy database theke
          quantity,
        }),
      );
    }

    const [setting] = await manager.find(Setting, { take: 1 });
    if (!setting) throw new AppError(500, "Settings missing");

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const deliveryCharge =
      body.deliveryArea === "inside_dhaka"
        ? setting.deliveryInsideDhaka
        : setting.deliveryOutsideDhaka;

    const { items: _items, deliveryArea: _area, ...customer } = body;

    return manager.save(
      manager.create(Order, {
        ...customer,
        subtotal,
        deliveryCharge,
        total: subtotal + deliveryCharge,
        items,
      }),
    );
  });

  res.status(201).json({ success: true, orderId: order.id, total: order.total });
});

// admin: order list
router.get("/", requireAdmin, async (req, res) => {
  const filters = filterSchema.parse(req.query);
  const limit = 20;

  const [data, total] = await repo().findAndCount({
    where: buildWhere(filters),
    relations: { items: true },
    order: { createdAt: "DESC" },
    skip: (filters.page - 1) * limit,
    take: limit,
  });

  res.json({ success: true, data, total, totalPages: Math.ceil(total / limit) });
});

// admin: dashboard cards ar chart
router.get("/stats", requireAdmin, async (_req, res) => {
  const byStatus: { status: OrderStatus; count: number; revenue: number }[] =
    await AppDataSource.query(`
      SELECT status, COUNT(*)::int AS count, COALESCE(SUM(total), 0)::int AS revenue
      FROM orders GROUP BY status
    `);

  const daily: { date: string; orders: number; revenue: number }[] =
    await AppDataSource.query(`
      SELECT to_char(d, 'YYYY-MM-DD') AS date,
             COUNT(o.id)::int AS orders,
             COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0)::int AS revenue
      FROM generate_series(
             (now() AT TIME ZONE 'Asia/Dhaka')::date - 6,
             (now() AT TIME ZONE 'Asia/Dhaka')::date,
             interval '1 day'
           ) AS d
      LEFT JOIN orders o ON (o."createdAt" AT TIME ZONE 'Asia/Dhaka')::date = d::date
      GROUP BY d ORDER BY d
    `);

  const statusCounts = Object.fromEntries(
    Object.values(OrderStatus).map((s) => [s, byStatus.find((r) => r.status === s)?.count ?? 0]),
  );

  let running = 0;

  res.json({
    success: true,
    data: {
      totalOrders: byStatus.reduce((sum, r) => sum + r.count, 0),
      totalRevenue: byStatus
        .filter((r) => r.status !== OrderStatus.CANCELLED)
        .reduce((sum, r) => sum + r.revenue, 0),
      statusCounts,
      daily: daily.map((day) => ({ ...day, cumulativeRevenue: (running += day.revenue) })),
    },
  });
});

// admin: Excel export
router.get("/export", requireAdmin, async (req, res) => {
  const orders = await repo().find({
    where: buildWhere(filterSchema.parse(req.query)),
    relations: { items: true },
    order: { createdAt: "DESC" },
  });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Orders");
  sheet.columns = [
    { header: "Date", key: "date", width: 22 },
    { header: "Customer", key: "customerName", width: 22 },
    { header: "Phone", key: "phone", width: 16 },
    { header: "Address", key: "address", width: 40 },
    { header: "Products", key: "products", width: 45 },
    { header: "Total", key: "total", width: 10 },
    { header: "Source", key: "source", width: 12 },
    { header: "Status", key: "status", width: 14 },
  ];

  orders.forEach((order) =>
    sheet.addRow({
      ...order,
      date: order.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" }),
      products: order.items
        .map((i) => `${i.productName} (${i.variantName}) x ${i.quantity}`)
        .join(", "),
    }),
  );

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader("Content-Disposition", 'attachment; filename="orders.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
});

// admin: status change (cancel korle stock ferot jabe)
router.patch("/:id/status", requireAdmin, async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { status } = z.object({ status: z.enum(OrderStatus) }).parse(req.body);

  await AppDataSource.transaction(async (manager) => {
    const order = await manager.findOne(Order, {
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
    if (!order) throw new AppError(404, "Order not found");

    const wasCancelled = order.status === OrderStatus.CANCELLED;
    const willCancel = status === OrderStatus.CANCELLED;

    if (wasCancelled !== willCancel) {
      const items = await manager.find(OrderItem, {
        where: { order: { id } },
        relations: { variant: true },
      });

      for (const item of items) {
        if (!item.variant) continue;
        if (willCancel) {
          await manager.increment(ProductVariant, { id: item.variant.id }, "stock", item.quantity);
        } else {
          await takeStock(manager, item.variant.id, item.quantity);
        }
      }
    }

    await manager.update(Order, id, { status });
  });

  res.json({ success: true });
});

export default router;