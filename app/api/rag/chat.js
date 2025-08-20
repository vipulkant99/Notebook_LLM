import { OpenAIEmbeddings } from "@langchain/openai";
import { QdrantVectorStore } from "@langchain/qdrant";

async function chat() {
  const userquery = "";

  const embeddings = new OpenAIEmbeddings({
    model: "text-embedding-3-large",
  });

  const vectorStore = await QdrantVectorStore.fromExistingCollection(
    embeddings,
    {
      url: "http://localhost:6333",
      collectionName: "rag-assignment",
    }
  );

  const vectorSearcher = vectorStore.asRetriever({
    k: 3,
  });

  const relevantChunk = await vectorSearcher.invoke(userquery);

  const SYSTEM_PROMPT = `
  You are and AI assistant who helps in resolving user query based on the context available to you from a pdf file with the content and page number.
  
  only answer based on the available context from file only.

  Context:
  ${JSON.stringify(relevantChunk)}
  `;
}
