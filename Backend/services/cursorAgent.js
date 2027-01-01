import fs from "fs/promises";
import os from "os";
import path from "path";
import { Agent, Cursor, CursorAgentError } from "@cursor/sdk";

function formatDocs(docs) {
  if (!docs?.length) {
    return "No indexed source excerpts were retrieved.";
  }

  return docs
    .map((doc, index) => {
      const meta = doc.metadata || {};
      const label =
        meta.fileName || meta.title || meta.webUrl || meta.url || meta.name || meta.type || "source";
      const page = meta.loc?.pageNumber || meta.page || meta.pageNumber;
      return [
        `Excerpt ${index + 1}`,
        `Source: ${label}`,
        page ? `Page: ${page}` : null,
        doc.pageContent,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n---\n\n");
}

function formatHistory(history = []) {
  if (!history.length) return "No previous conversation.";
  return history
    .map((item) => `${item.role === "assistant" ? "Assistant" : "User"}: ${item.content}`)
    .join("\n");
}

async function writeWorkspace({ query, docs, history, task }) {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "notebookai-agent-"));
  await fs.writeFile(
    path.join(cwd, "CONTEXT.md"),
    `# Notebook context\n\n${formatDocs(docs)}\n`,
    "utf8"
  );
  await fs.writeFile(
    path.join(cwd, "TASK.md"),
    [
      "# Task",
      task,
      "",
      "## Conversation",
      formatHistory(history),
      "",
      "## Current user request",
      query,
    ].join("\n"),
    "utf8"
  );
  return cwd;
}

async function runCursorAgent(prompt, cwd) {
  const result = await Agent.prompt(prompt, {
    apiKey: process.env.CURSOR_API_KEY,
    model: { id: process.env.CURSOR_MODEL || "composer-2.5" },
    local: { cwd, settingSources: [] },
  });

  if (result.status === "error") {
    throw new Error(result.error?.message || "Cursor agent run failed");
  }

  const answer = (result.result || "").trim();
  if (!answer) {
    throw new Error("Cursor agent returned an empty answer");
  }
  return answer;
}

export async function getCursorAuthStatus() {
  try {
    if (process.env.CURSOR_API_KEY) {
      return { status: "logged-in", source: "env" };
    }
    return await Cursor.auth.status();
  } catch (error) {
    return { status: "logged-out", error: error.message };
  }
}

export async function generateNotebookAnswer({ query, docs, history = [], mode = "chat" }) {
  const task =
    mode === "summarize"
      ? "Summarize the notebook sources clearly with headings, key points, and important details."
      : "Answer the user's notebook question using the provided source excerpts.";

  const system = `You are Knowtify, a notebook assistant.
Use the provided source excerpts as the primary evidence.
If the excerpts do not contain the answer, say so clearly.
Mention source names and page numbers when they are available.
Keep the answer precise, readable, and well structured.`;

  const prompt = `${system}

Read CONTEXT.md and TASK.md in the workspace.
Do not modify files. Do not run shell commands. Do not browse the web.
Reply with the final answer only.

${task}

Conversation:
${formatHistory(history)}

User request:
${query}`;

  const auth = await getCursorAuthStatus();
  if (auth.status !== "logged-in") {
    throw new Error(
      "Cursor agents are not configured. Set CURSOR_API_KEY on the server, or run npm run cursor-login locally."
    );
  }

  const cwd = await writeWorkspace({ query, docs, history, task });

  try {
    const answer = await runCursorAgent(prompt, cwd);
    return { answer, provider: "cursor-agent" };
  } catch (error) {
    if (error instanceof CursorAgentError) {
      throw new Error(`Cursor agent failed to start: ${error.message}`);
    }
    throw error;
  } finally {
    await fs.rm(cwd, { recursive: true, force: true }).catch(() => {});
  }
}
