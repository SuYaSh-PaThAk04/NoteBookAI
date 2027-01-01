import crypto from "crypto";
import { YoutubeLoader } from "@langchain/community/document_loaders/web/youtube";
import sendResponse from "../utils/sendResponse.js";
import HTTP_STATUS from "../utils/constants.js";
import { splitDocuments } from "../utils/chunking.js";
import { upsertChunks } from "../services/vectorStore.js";

export const indexYoutube = async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "No YouTube URL provided");
    }

    const userId = String(req.user._id);
    const videoId = crypto.randomUUID();
    const loader = YoutubeLoader.createFromUrl(url, {
      language: "en",
      addVideoInfo: true,
    });

    const docs = await loader.load();
    const title = docs[0]?.metadata?.title || "YouTube video";
    const chunks = await splitDocuments(docs, {
      videoId,
      sourceId: videoId,
      url,
      title,
      name: title,
      type: "youtube",
      userId,
    });

    await upsertChunks(userId, chunks);

    return sendResponse(res, HTTP_STATUS.CREATED, true, "YouTube video indexed successfully", {
      id: videoId,
      videoId,
      videoTitle: title,
      name: title,
      url,
      chunksCount: chunks.length,
      type: "youtube",
    });
  } catch (error) {
    console.error(error);
    return sendResponse(res, HTTP_STATUS.INTERNAL_SERVER_ERROR, false, "Indexing failed");
  }
};
