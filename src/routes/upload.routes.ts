import { v2 as cloudinary } from "cloudinary";
import { Router } from "express";
import multer from "multer";
import { env } from "../config/env";
import { requireAdmin } from "../middlewares/auth.middleware";
import { AppError } from "../utils/AppError";

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) cb(null, true);
    else cb(new AppError(400, "Only jpg, png or webp allowed"));
  },
});

const router = Router();

router.post("/", requireAdmin, upload.single("image"), async (req, res) => {
  const file = req.file;
  if (!file) throw new AppError(400, "Image is required");

  const url = await new Promise<string>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: "shop" }, (error, result) => {
        if (error || !result) reject(error);
        else resolve(result.secure_url);
      })
      .end(file.buffer);
  });

  res.status(201).json({ success: true, url });
});

export default router;