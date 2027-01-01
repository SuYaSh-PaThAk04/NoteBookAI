import sendResponse from "../utils/sendResponse.js";
import HTTP_STATUS from "../utils/constants.js";
import { generateNotebookAnswer } from "../services/cursorAgent.js";
import { getSourceTexts, searchChunks } from "../services/vectorStore.js";

const histories = new Map();

function getHistory(userId) {
  if (!histories.has(userId)) histories.set(userId, []);
  return histories.get(userId);
}

export const RetriveAnswer = async (req, res) => {
  try {
    const { query } = req.body;
    if (!query?.trim()) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Query is required");
    }

    const userId = String(req.user._id);
    const history = getHistory(userId);
    const relevantDocs = await searchChunks(userId, query.trim(), 5);
    const { answer, provider, warning } = await generateNotebookAnswer({
      query: query.trim(),
      docs: relevantDocs,
      history,
      mode: "chat",
    });

    history.push({ role: "user", content: query.trim() });
    history.push({ role: "assistant", content: answer });
    if (history.length > 20) history.splice(0, history.length - 20);

    return sendResponse(res, HTTP_STATUS.OK, true, "Answer generated successfully", {
      answer,
      provider,
      warning,
      sources: relevantDocs.map((doc) => ({
        name:
          doc.metadata?.fileName ||
          doc.metadata?.title ||
          doc.metadata?.name ||
          doc.metadata?.url ||
          "Source",
        type: doc.metadata?.type,
        excerpt: doc.pageContent?.slice(0, 180),
      })),
    });
  } catch (error) {
    console.error("Retrieval error:", error?.message || error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      false,
      error?.message || "Retrieval failed"
    );
  }
};

export const summarizeSources = async (req, res) => {
  try {
    const userId = String(req.user._id);
    const docs = await getSourceTexts(userId, 16);
    if (!docs.length) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        false,
        "Upload a source before summarizing"
      );
    }

    const { answer, provider, warning } = await generateNotebookAnswer({
      query: "Summarize all of my uploaded notebook sources.",
      docs,
      history: [],
      mode: "summarize",
    });

    return sendResponse(res, HTTP_STATUS.OK, true, "Summary generated successfully", {
      answer,
      provider,
      warning,
    });
  } catch (error) {
    console.error("Summarize error:", error?.message || error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      false,
      error?.message || "Summarize failed"
    );
  }
};

export const reset = async (req, res) => {
  histories.set(String(req.user._id), []);
  return sendResponse(res, HTTP_STATUS.OK, true, "Cleared History");
};
