import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { AppDataSource } from "../config/data-source";
import { env } from "../config/env";
import { User } from "../entities/User";
import { requireAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/AppError";

const router = Router();
const users = () => AppDataSource.getRepository(User);
const limiter = () => rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
const withPassword = { id: true, name: true, email: true, password: true } as const;

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const accountSchema = z.object({
  email: z.string().trim().email(),
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(72).optional(),
});

router.post("/login", limiter(), async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await users().findOne({ where: { email: email.toLowerCase() }, select: withPassword });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AppError(401, "Email or password is wrong");
  }

  const token = jwt.sign({ id: user.id }, env.JWT_SECRET, { expiresIn: "7d" });
  res.json({ success: true, token, user: { name: user.name, email: user.email } });
});

router.get("/me", requireAdmin, async (_req, res) => {
  const user = await users().findOneBy({ id: res.locals.admin.id });
  if (!user) throw new AppError(404, "Admin not found");
  res.json({ success: true, admin: { name: user.name, email: user.email } });
});

router.put("/account", limiter(), requireAdmin, async (req, res) => {
  const body = accountSchema.parse(req.body);
  const email = body.email.toLowerCase();

  const user = await users().findOne({ where: { id: res.locals.admin.id }, select: withPassword });
  if (!user) throw new AppError(404, "Admin not found");

  // 401 dile frontend logout kore dey, tai 400
  if (!(await bcrypt.compare(body.currentPassword, user.password))) {
    throw new AppError(400, "বর্তমান password ভুল");
  }

  const other = await users().findOneBy({ email });
  if (other && other.id !== user.id) throw new AppError(400, "এই email আগে থেকেই আছে");

  user.email = email;
  if (body.newPassword) user.password = await bcrypt.hash(body.newPassword, 10);
  await users().save(user);

  res.json({ success: true });
});

export default router;