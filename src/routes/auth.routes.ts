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
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });

router.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await AppDataSource.getRepository(User).findOne({
    where: { email: email.toLowerCase() },
    select: { id: true, name: true, email: true, password: true },
  });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AppError(401, "Email or password is wrong");
  }

  const token = jwt.sign({ id: user.id }, env.JWT_SECRET, { expiresIn: "7d" });
  res.json({ success: true, token, user: { name: user.name, email: user.email } });
});

router.get("/me", requireAdmin, (_req, res) => {
  res.json({ success: true, admin: res.locals.admin });
});

export default router;