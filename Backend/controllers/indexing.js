import fs from "fs";
import crypto from "crypto";

import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { CSVLoader } from "@langchain/community/document_loaders/fs/csv";
import { DocxLoader } from "@langchain/community/document_loaders/fs/docx";
import { TextLoader } from "langchain/document_loaders/fs/text";

import sendResponse from "../utils/sendResponse.js";
import HTTP_STATUS from "../utils/constants.js";
import { splitDocuments } from "../utils/chunking.js";
import { listSources, upsertChunks } from "../services/vectorStore.js";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "text/csv",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function cleanupFile(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

export const indexFile = async (req, res) => {
  const filePath = req.file?.path;

  try {
    if (!req.file) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "No file uploaded");
    }

    const file = req.file;
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cleanupFile(filePath);
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Unsupported file type");
    }

    const fileId = crypto.randomUUID();
    const userId = String(req.user._id);
    let loader;

    if (file.mimetype === "application/pdf") {
      loader = new PDFLoader(filePath, { splitPages: true });
    } else if (file.mimetype === "text/csv") {
      loader = new CSVLoader(filePath);
    } else if (file.mimetype === "text/plain") {
      loader = new TextLoader(filePath);
    } else {
      loader = new DocxLoader(filePath);
    }

    const docs = await loader.load();
    const chunks = await splitDocuments(docs, {
      fileId,
      sourceId: fileId,
      fileName: file.originalname,
      name: file.originalname,
      type: "file",
      pageCount: docs.length,
      userId,
    });

    await upsertChunks(userId, chunks);
    cleanupFile(filePath);

    return sendResponse(res, HTTP_STATUS.OK, true, "Indexing is done", {
      id: fileId,
      type: "file",
      fileId,
      fileName: file.originalname,
      name: file.originalname,
      pageCount: docs.length,
    });
  } catch (error) {
    cleanupFile(filePath);
    console.error(error);
    return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Indexing failed");
  }
};

export const getUploadedFiles = async (req, res) => {
  try {
    const files = await listSources(String(req.user._id));
    return sendResponse(res, HTTP_STATUS.OK, true, "fetched", files);
  } catch (error) {
    console.error(error);
    return sendResponse(
      res,
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      false,
      "Failed to fetch sources"
    );
  }
};
