import express from "express";
import { indexYoutube } from "../controllers/IndexingYouTube.js";
import { deleteIndexedItem } from "../controllers/deleteItem.js";
import authMiddleware from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/youtubeindex", authMiddleware, indexYoutube);
router.post("/deleteItem", authMiddleware, deleteIndexedItem);

export default router;
