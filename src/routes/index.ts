import { Router } from "express";
import authRoutes from "./auth.routes";
import bannerRoutes from "./banner.routes";
import categoryRoutes from "./category.routes";
import productRoutes from "./product.routes";
import uploadRoutes from "./upload.routes";
import orderRoutes from "./order.routes";
import settingRoutes from "./setting.routes";
const router = Router();

router.get("/health", (_req, res) => {
  res.json({ success: true, message: "API is running" });
});
router.use("/auth", authRoutes);
router.use("/banners", bannerRoutes);
router.use("/categories", categoryRoutes);
router.use("/products", productRoutes);
router.use("/upload", uploadRoutes);
router.use("/orders", orderRoutes);
router.use("/settings", settingRoutes);
export default router;