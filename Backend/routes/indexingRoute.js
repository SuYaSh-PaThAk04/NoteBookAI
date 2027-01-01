import express from "express";
import { uploadPDF } from "../middleware/multer.js";
import { getUploadedFiles, indexFile } from "../controllers/indexing.js";
import { indexWeb } from "../controllers/webIndex.js";
import { deleteText, indexText } from "../controllers/textIndex.js";
import authMiddleware from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/upload", authMiddleware, uploadPDF, indexFile);
router.get("/getFiles", authMiddleware, getUploadedFiles);
router.post("/uploadWeb", authMiddleware, indexWeb);
router.post("/indexText", authMiddleware, indexText);
router.post("/deleteText", authMiddleware, deleteText);

export default router;
