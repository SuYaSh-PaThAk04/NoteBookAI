import axios from "axios";
import { load } from "cheerio";
import crypto from "crypto";
import sendResponse from "../utils/sendResponse.js";
import HTTP_STATUS from "../utils/constants.js";
import { splitText } from "../utils/chunking.js";
import { upsertChunks } from "../services/vectorStore.js";

function normalizeUrl(baseUrl, href) {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return null;
  }
}

export const indexWeb = async (req, res) => {
  const { webUrl } = req.body;

  if (!webUrl) {
    return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Web URL required");
  }

  let startUrl;
  try {
    startUrl = new URL(webUrl).toString();
  } catch {
    return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Invalid website URL");
  }

  try {
    const userId = String(req.user._id);
    const webId = crypto.randomUUID();
    const visitedUrls = new Set();
    const urlQueue = [startUrl];
    const maxPages = 10;
    let title = startUrl;
    const allChunks = [];

    while (urlQueue.length > 0 && visitedUrls.size < maxPages) {
      const currentUrl = urlQueue.shift();
      if (!currentUrl || visitedUrls.has(currentUrl)) continue;
      visitedUrls.add(currentUrl);

      try {
        const { data: html } = await axios.get(currentUrl, {
          timeout: 15000,
          headers: { "User-Agent": "KnowtifyBot/1.0" },
        });
        const $ = load(html);
        const pageTitle = $("title").first().text().trim();
        if (pageTitle && title === startUrl) title = pageTitle;

        const textContent = $("body").text().replace(/\s+/g, " ").trim();
        if (textContent) {
          const chunks = await splitText(textContent, {
            webId,
            sourceId: webId,
            url: currentUrl,
            webUrl: startUrl,
            title,
            name: title,
            type: "web",
            userId,
          });
          allChunks.push(...chunks);
        }

        $("a[href]").each((_, el) => {
          const href = $(el).attr("href");
          const fullLink = href ? normalizeUrl(currentUrl, href) : null;
          if (
            fullLink &&
            fullLink.startsWith(startUrl) &&
            !visitedUrls.has(fullLink) &&
            !urlQueue.includes(fullLink)
          ) {
            urlQueue.push(fullLink);
          }
        });
      } catch (err) {
        console.error(`Failed to process ${currentUrl}: ${err.message}`);
      }
    }

    if (!allChunks.length) {
      return sendResponse(
        res,
        HTTP_STATUS.BAD_REQUEST,
        false,
        "Could not extract text from that website"
      );
    }

    await upsertChunks(userId, allChunks);

    return sendResponse(res, HTTP_STATUS.OK, true, "Website indexed successfully", {
      id: webId,
      webId,
      webUrl: startUrl,
      url: startUrl,
      title,
      name: title,
      type: "web",
      indexedPages: visitedUrls.size,
    });
  } catch (error) {
    console.error("Indexing failed:", error);
    return sendResponse(res, HTTP_STATUS.INTERNAL_SERVER_ERROR, false, "Indexing failed");
  }
};
