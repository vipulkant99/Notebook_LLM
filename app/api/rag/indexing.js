import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { OpenAIEmbeddings } from "@langchain/openai";
import { QdrantVectorStore } from "@langchain/qdrant";

export async function init(content, collectionName, from) {
  let docs;
  if (from === "file") {
    const loader = PDFLoader(content);
    docs = loader.load();
  } else {
    docs = [new Document({ pageContent: content })];
  }

  const embeddings = new OpenAIEmbeddings({
    model: "text-embedding-3-large",
  });

  await QdrantVectorStore.fromDocuments(docs, embeddings, {
    url: "http://localhost:6333",
    collectionName: collectionName,
  });

  console.log("Indexing of documents done");
}
