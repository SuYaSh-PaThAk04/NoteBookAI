import express from "express";
import { reset, RetriveAnswer, summarizeSources } from "../controllers/Retrival.js";
import authMiddleware from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/retrieve", authMiddleware, RetriveAnswer);
router.post("/summarize", authMiddleware, summarizeSources);
router.post("/reset", authMiddleware, reset);

export default router;
