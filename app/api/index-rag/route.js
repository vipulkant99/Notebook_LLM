import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { OpenAIEmbeddings } from "@langchain/openai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { Document } from "@langchain/core/documents";
import { SitemapLoader } from "@langchain/community/document_loaders/web/sitemap";
import { CheerioWebBaseLoader } from "@langchain/community/document_loaders/web/cheerio";

export async function POST(req) {
  const formData = await req.formData();
  const content = formData.get("content");
  const collectionName = formData.get("collectionName");
  const from = formData.get("from");
  let docs;

  try {
    if (from === "file") {
      const loader = new PDFLoader(content, {
        splitPages: true, // ensures each page is a doc
      });
      docs = await loader.load();

      docs = docs.map((doc, idx) => {
        return new Document({
          pageContent: doc.pageContent,
          metadata: {
            source: content.name || "uploaded_file", // filename if available
            type: "pdf",
            pageNumber: doc.metadata?.loc?.pageNumber || idx + 1,
          },
        });
      });
    } else if (from === "url") {
      const loader = new CheerioWebBaseLoader(content);
      docs = await loader.load();

      docs = docs.map(
        (doc) =>
          new Document({
            pageContent: doc.pageContent,
            metadata: {
              source: content,
              type: "website",
              dateIndexed: new Date().toISOString(),
            },
          })
      );
    } else {
      docs = [
        new Document({
          pageContent: content,
          metadata: {
            source: "manual_input",
            type: "text",
            createdAt: new Date().toISOString(),
          },
        }),
      ];
    }

    const embeddings = new OpenAIEmbeddings({
      model: "text-embedding-3-large",
    });

    await QdrantVectorStore.fromDocuments(docs, embeddings, {
      url: process.env.QDRANT_URL,
      apiKey: process.env.QDRANT_API_KEY,
      collectionName: "rag-assignment",
    });

    console.log("Indexing of documents done");
    return Response.json({ success: true });
  } catch (error) {
    console.log(error);
    return Response.json({ success: false, error: error.message });
  }
}
