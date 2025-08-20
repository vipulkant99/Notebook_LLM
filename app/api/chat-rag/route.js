import { OpenAIEmbeddings, ChatOpenAI } from "@langchain/openai";
import { QdrantVectorStore } from "@langchain/qdrant";
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(req) {
  try {
    const { query } = await req.json();

    if (!query || query.trim() === "") {
      return Response.json({ error: "Query is required" }, { status: 400 });
    }

    // 1. Load embeddings
    const embeddings = new OpenAIEmbeddings({
      model: "text-embedding-3-large",
    });

    //2. Connect to existing Qdrant collection
    const vectorStore = await QdrantVectorStore.fromExistingCollection(
      embeddings,
      {
        url: process.env.QDRANT_URL,
        apiKey: process.env.QDRANT_API_KEY,
        collectionName: "rag-assignment",
      }
    );

    // 3. Setup retriever
    const retriever = vectorStore.asRetriever({ k: 3 });

    // 4. Fetch relevant chunks
    const relevantChunk = await retriever.invoke(query);

    // 5. Build system prompt
    const SYSTEM_PROMPT = `
  You are and AI assistant who helps in resolving user query based on the context available to you from a pdf file with the content and page number.
  
  only answer based on the available context from file only.

  Context:
  ${JSON.stringify(relevantChunk)}
  `;

    const stream = await client.chat.completions.create({
      model: "gpt-4.1",
      stream: true,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: query },
      ],
    });

    const encoder = new TextEncoder();

    const readable = new ReadableStream({
      async start(controller) {
        for await (const chunk of stream) {
          const content = chunk.choices[0]?.delta?.content || "";
          if (content) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ content })}\n\n`)
            );
          }
        }
        controller.close();
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });

    // return Response.json({
    //   answer: response.content,
    //   context: relevantChunk, // optional: send context back for debugging
    // });
  } catch (err) {
    console.error("Chat RAG Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
