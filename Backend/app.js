import "dotenv/config";

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import retrivalRoutes from "./routes/retrivalRoute.js";
import indexingRoutes from "./routes/indexingRoute.js";
import youtubeRoutes from "./routes/youtubeIndex.js";
import userRoutes from "./routes/user.js";
import connectDB from "./DB/db.js";
import { initVectorStore, getVectorStoreMode } from "./services/vectorStore.js";
import { getCursorAuthStatus } from "./services/cursorAgent.js";
import { initEmbeddings, getEmbeddingProvider } from "./services/embeddings.js";

const app = express();

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalized = origin.trim();
  const allowed = [
    process.env.FRONTEND_URL,
    "https://knowtify-plum.vercel.app",
    "http://localhost:5173",
    "http://localhost:4173",
  ].filter(Boolean);

  if (allowed.includes(normalized)) return true;
  return /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized);
}

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

let readyPromise = null;

async function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDB();
      await initEmbeddings();
      await initVectorStore();
    })().catch((error) => {
      readyPromise = null;
      throw error;
    });
  }
  return readyPromise;
}

app.use(async (req, res, next) => {
  try {
    await ensureReady();
    next();
  } catch (error) {
    console.error("Startup failed:", error);
    res.status(500).json({
      success: false,
      message: "Server failed to start",
    });
  }
});

app.use("/api", indexingRoutes);
app.use("/api", retrivalRoutes);
app.use("/api", youtubeRoutes);
app.use("/api", userRoutes);

app.get("/api/test", async (req, res) => {
  const cursor = await getCursorAuthStatus();
  res.json({
    ok: true,
    vectorStore: getVectorStoreMode(),
    embeddings: getEmbeddingProvider(),
    cursor: cursor.status,
  });
});

app.get("/", (req, res) => {
  res.json({ ok: true, service: "knowtify-api" });
});

if (!process.env.VERCEL) {
  const port = process.env.PORT || 8000;
  await ensureReady();
  app.listen(port, () => {
    console.log(`App is listening at port ${port}`);
  });
}

export default app;
