import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 200,
});

export async function splitText(text, metadata = {}) {
  const docs = await splitter.createDocuments([text], [metadata]);
  return docs.map((doc) => ({
    pageContent: doc.pageContent,
    metadata: { ...(doc.metadata || {}), ...metadata },
  }));
}

export async function splitDocuments(docs, extraMetadata = {}) {
  const chunks = await splitter.splitDocuments(docs);
  return chunks.map((chunk) => ({
    pageContent: chunk.pageContent,
    metadata: { ...(chunk.metadata || {}), ...extraMetadata },
  }));
}
