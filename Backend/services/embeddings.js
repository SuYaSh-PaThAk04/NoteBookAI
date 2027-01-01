import os from "os";
import path from "path";
import { OpenAIEmbeddings } from "@langchain/openai";

let provider = null;
let extractorPromise = null;

const openaiEmbeddings = new OpenAIEmbeddings({
  model: "text-embedding-3-small",
  maxRetries: 0,
});

async function getLocalExtractor() {
  if (!extractorPromise) {
    const transformers = await import("@huggingface/transformers");
    transformers.env.cacheDir = path.join(os.tmpdir(), "transformers-cache");
    transformers.env.allowLocalModels = false;
    extractorPromise = transformers.pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2"
    );
  }
  return extractorPromise;
}

async function embedLocal(texts) {
  const extractor = await getLocalExtractor();
  const output = await extractor(texts, { pooling: "mean", normalize: true });
  const list = output.tolist();
  return Array.isArray(list[0]) ? list : [list];
}

export async function initEmbeddings() {
  if (process.env.EMBEDDING_PROVIDER === "local") {
    provider = "local";
    await getLocalExtractor();
    console.log("Embeddings: local MiniLM");
    return provider;
  }

  if (process.env.EMBEDDING_PROVIDER === "openai") {
    provider = "openai";
    console.log("Embeddings: OpenAI");
    return provider;
  }

  try {
    await openaiEmbeddings.embedQuery("notebook embedding probe");
    provider = "openai";
    console.log("Embeddings: OpenAI");
  } catch (error) {
    console.warn(
      "OpenAI embeddings unavailable, using local MiniLM:",
      error?.message || error
    );
    provider = "local";
    await getLocalExtractor();
    console.log("Embeddings: local MiniLM");
  }

  return provider;
}

export function getEmbeddingProvider() {
  return provider;
}

export async function embedDocuments(texts) {
  if (!provider) await initEmbeddings();
  if (provider === "openai") {
    return openaiEmbeddings.embedDocuments(texts);
  }
  return embedLocal(texts);
}

export async function embedQuery(text) {
  if (!provider) await initEmbeddings();
  if (provider === "openai") {
    return openaiEmbeddings.embedQuery(text);
  }
  const [vector] = await embedLocal([text]);
  return vector;
}
