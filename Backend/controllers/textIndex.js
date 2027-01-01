import crypto from "crypto";
import sendResponse from "../utils/sendResponse.js";
import HTTP_STATUS from "../utils/constants.js";
import { splitText } from "../utils/chunking.js";
import { deleteSource, upsertChunks } from "../services/vectorStore.js";

export const indexText = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Text required");
    }

    const userId = String(req.user._id);
    const id = crypto.randomUUID();
    const preview = text.trim().slice(0, 80);
    const chunks = await splitText(text.trim(), {
      id,
      sourceId: id,
      type: "text",
      name: preview,
      text: preview,
      userId,
    });

    await upsertChunks(userId, chunks);

    return sendResponse(res, HTTP_STATUS.CREATED, true, "Text indexed", {
      id,
      type: "text",
      name: preview,
      text: preview,
    });
  } catch (error) {
    console.error("Error indexing text:", error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      false,
      "Failed to index text"
    );
  }
};

export const deleteText = async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Text id required");
    }

    const result = await deleteSource(String(req.user._id), "text", id);
    return sendResponse(res, HTTP_STATUS.OK, true, "Deleted successfully", result);
  } catch (error) {
    return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Deletion Failed");
  }
};
