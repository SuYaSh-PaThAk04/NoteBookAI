import crypto from "crypto";
import { QdrantClient } from "@qdrant/js-client-rest";
import Chunk from "../models/chunk.model.js";
import { embedDocuments, embedQuery, getEmbeddingProvider } from "./embeddings.js";

const COLLECTION = "noteai-collection";
const VECTOR_SIZE = 1536;

let mode = "mongo";
let qdrant = null;

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom ? dot / denom : 0;
}

async function ensureQdrantCollection() {
  const collections = await qdrant.getCollections();
  const exists = collections.collections.some((item) => item.name === COLLECTION);
  if (!exists) {
    await qdrant.createCollection(COLLECTION, {
      vectors: { size: VECTOR_SIZE, distance: "Cosine" },
    });
  }

  const indexes = [
    { field_name: "metadata.userId", field_schema: "keyword" },
    { field_name: "metadata.fileId", field_schema: "keyword" },
    { field_name: "metadata.webId", field_schema: "keyword" },
    { field_name: "metadata.videoId", field_schema: "keyword" },
    { field_name: "metadata.sourceId", field_schema: "keyword" },
    { field_name: "metadata.type", field_schema: "keyword" },
  ];

  for (const index of indexes) {
    try {
      await qdrant.createPayloadIndex(COLLECTION, index);
    } catch (error) {
      const message = error?.data?.status?.error || error?.message || "";
      if (!String(message).toLowerCase().includes("already exists")) {
        console.warn("Qdrant payload index warning:", message);
      }
    }
  }
}

export async function initVectorStore() {
  if (
    getEmbeddingProvider() === "openai" &&
    process.env.QDRANT_URL &&
    process.env.QDRANT_API_KEY
  ) {
    try {
      qdrant = new QdrantClient({
        url: process.env.QDRANT_URL,
        apiKey: process.env.QDRANT_API_KEY,
        checkCompatibility: false,
      });
      await qdrant.getCollections();
      await ensureQdrantCollection();
      mode = "qdrant";
      console.log("Vector store: Qdrant");
      return mode;
    } catch (error) {
      console.warn(
        "Qdrant unavailable, using MongoDB vector fallback:",
        error?.message || error
      );
    }
  }

  mode = "mongo";
  qdrant = null;
  console.log("Vector store: MongoDB fallback");
  return mode;
}

export function getVectorStoreMode() {
  return mode;
}

export async function upsertChunks(userId, chunks) {
  if (!chunks.length) return;

  const vectors = await embedDocuments(chunks.map((chunk) => chunk.pageContent));

  if (mode === "qdrant") {
    await qdrant.upsert(COLLECTION, {
      wait: true,
      points: chunks.map((chunk, index) => ({
        id: crypto.randomUUID(),
        vector: vectors[index],
        payload: {
          pageContent: chunk.pageContent,
          metadata: {
            ...(chunk.metadata || {}),
            userId,
          },
        },
      })),
    });
    return;
  }

  await Chunk.insertMany(
    chunks.map((chunk, index) => ({
      userId,
      sourceId: chunk.metadata?.sourceId,
      type: chunk.metadata?.type,
      pageContent: chunk.pageContent,
      metadata: { ...(chunk.metadata || {}), userId },
      embedding: vectors[index],
    }))
  );
}

export async function searchChunks(userId, query, k = 5) {
  const queryVector = await embedQuery(query);

  if (mode === "qdrant") {
    const result = await qdrant.search(COLLECTION, {
      vector: queryVector,
      limit: k,
      with_payload: true,
      filter: {
        must: [{ key: "metadata.userId", match: { value: userId } }],
      },
    });

    return result.map((point) => ({
      pageContent: point.payload?.pageContent || "",
      metadata: point.payload?.metadata || {},
      score: point.score,
    }));
  }

  const chunks = await Chunk.find({ userId }).lean();
  return chunks
    .map((chunk) => ({
      pageContent: chunk.pageContent,
      metadata: chunk.metadata || {},
      score: cosineSimilarity(queryVector, chunk.embedding || []),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

export async function listSources(userId) {
  const unique = new Map();

  const addSource = (item) => {
    const id = item.sourceId || item.fileId || item.webId || item.videoId || item.id;
    if (!id || unique.has(id)) return;
    unique.set(id, {
      id,
      type: item.type === "note" ? "text" : item.type,
      name: item.name || item.fileName || item.title || item.webUrl || item.url || "Untitled",
      fileName: item.fileName,
      title: item.title,
      url: item.url || item.webUrl,
      webUrl: item.webUrl || item.url,
      pageCount: item.pageCount,
      text: item.text,
    });
  };

  if (mode === "qdrant") {
    let offset = undefined;
    do {
      const page = await qdrant.scroll(COLLECTION, {
        limit: 256,
        offset,
        with_payload: true,
        filter: {
          must: [{ key: "metadata.userId", match: { value: userId } }],
        },
      });
      for (const point of page.points) {
        addSource(point.payload?.metadata || {});
      }
      offset = page.next_page_offset;
    } while (offset);
    return Array.from(unique.values());
  }

  const chunks = await Chunk.find({ userId }).lean();
  for (const chunk of chunks) {
    addSource(chunk.metadata || {});
  }
  return Array.from(unique.values());
}

export async function deleteSource(userId, type, id) {
  if (!id) {
    throw new Error("Source id is required");
  }

  const normalizedType = type === "note" ? "text" : type;

  if (mode === "qdrant") {
    const must = [{ key: "metadata.userId", match: { value: userId } }];

    if (normalizedType === "file") {
      must.push({ key: "metadata.fileId", match: { value: id } });
    } else if (normalizedType === "youtube") {
      must.push({ key: "metadata.videoId", match: { value: id } });
    } else if (normalizedType === "web") {
      must.push({ key: "metadata.webId", match: { value: id } });
    } else {
      must.push({ key: "metadata.sourceId", match: { value: id } });
    }

    return qdrant.delete(COLLECTION, { wait: true, filter: { must } });
  }

  return Chunk.deleteMany({ userId, sourceId: id });
}

export async function getSourceTexts(userId, limit = 12) {
  if (mode === "qdrant") {
    const page = await qdrant.scroll(COLLECTION, {
      limit,
      with_payload: true,
      filter: {
        must: [{ key: "metadata.userId", match: { value: userId } }],
      },
    });
    return page.points.map((point) => ({
      pageContent: point.payload?.pageContent || "",
      metadata: point.payload?.metadata || {},
    }));
  }

  const chunks = await Chunk.find({ userId }).limit(limit).lean();
  return chunks.map((chunk) => ({
    pageContent: chunk.pageContent,
    metadata: chunk.metadata || {},
  }));
}
