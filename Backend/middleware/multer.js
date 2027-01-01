import multer from "multer";
import fs from "fs";
import os from "os";
import path from "path";

const uploadDir = process.env.VERCEL
  ? path.join(os.tmpdir(), "knowtify-uploads")
  : "uploads";

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename: (_, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

export const uploadPDF = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
}).single("pdf");
