"use client";
import { useRef, useState } from "react";
import { LoaderOne } from "./loader";
import toast from "react-hot-toast";

export default function Home() {
  const [chat, setChat] = useState([]);
  const [darkMode, setDarkMode] = useState(true);
  const [message, setMessage] = useState("");
  const aiMessageBufferRef = useRef("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState(null);
  const [textContent, setTextContent] = useState("");
  const [loadingButton, setLoadingButton] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);

  const handleSend = async () => {
    setLoadingChat((val) => !val);
    if (!message.trim()) return;

    setChat((prev) => [
      ...prev,
      { user: "User", text: message },
      { user: "AI", text: "" }, // placeholder
    ]);
    aiMessageBufferRef.current = "";

    try {
      const res = await fetch("/api/chat-rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: message }), // message = user’s input
      });

      //const data = await res.json();
      // console.log("Chat response:", data);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = JSON.parse(line.slice(6));
            console.log("stream data is:", data.content);
            aiMessageBufferRef.current += data.content;

            setChat((prev) => {
              const updated = [...prev];
              // Find last AI message (or create one if it's the first AI response)
              if (
                updated.length > 0 &&
                updated[updated.length - 1].user === "AI"
              ) {
                updated[updated.length - 1].text = aiMessageBufferRef.current;
              } else {
                updated.push({ user: "AI", text: aiMessageBufferRef.current });
              }
              return updated;
            });
          }
        }
      }

      // setChat((prevChat) => [
      //   ...prevChat,
      //   { user: "User", text: message },
      //   { user: "AI", text: streamResponse },
      // ]);
      setMessage("");
      setLoadingChat((val) => !val);
    } catch (error) {
      toast.error(`Something went wrong error: ${error}`);
    }
  };

  const handleIndexing = async () => {
    setLoadingButton(true);
    let body = new FormData();
    if (file) {
      body.append("content", file);
      body.append("collectionName", "file-rag");
      body.append("from", "file");
    } else if (url) {
      body.append("content", url);
      body.append("collectionName", "text-rag");
      body.append("from", "url");
    } else {
      body.append("content", textContent);
      body.append("collectionName", "text-rag");
      body.append("from", "text");
    }
    const res = await fetch("api/index-rag", {
      method: "POST",
      body: body,
    });
    const data = await res.json();
    console.log(`res is ${typeof data.success}`);
    if (data.success) {
      toast.success("Indexing done Successfully");
    } else {
      toast.error(`Indexing failed error: ${data.error}`);
    }

    setLoadingButton(false);
  };

  return (
    <div
      className={`${
        darkMode ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-900"
      } h-screen p-4 overflow-hidden`}
    >
      <div className="flex justify-between items-center mb-4">
        <a
          href="https://www.imvkc.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-4xl font-bold cursor-pointer hover:bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 hover:bg-clip-text hover:text-transparent hover:underline tracking-wide"
        >
          imvkc.in
        </a>
        <button
          onClick={() => setDarkMode(!darkMode)}
          className="px-4 py-2 rounded-lg shadow bg-blue-500 text-white"
        >
          Toggle {darkMode ? "Light" : "Dark"} Mode
        </button>
      </div>

      <div className="flex flex-row gap-x-4 gap-y-0 h-[calc(100vh-theme(spacing.24))]">
        {/* Left Column */}
        <div className="flex w-1/3 flex-col space-y-4 p-4 rounded-2xl shadow bg-white dark:bg-gray-800">
          <textarea
            className="p-3 h-2/3 border rounded-lg dark:bg-gray-700 dark:text-white"
            placeholder="Write something long..."
            value={textContent}
            onChange={(e) => setTextContent(e.target.value)}
            rows={10}
          />

          <div className="border p-4 rounded-lg dark:border-gray-600 flex flex-col items-center justify-center">
            <p className="mb-2 font-semibold text-neutral-200">Upload PDF:</p>
            <label className="cursor-pointer px-4 py-2 rounded-lg shadow bg-purple-500 text-white inline-block">
              Upload PDF
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files[0])}
                className="hidden"
              />
            </label>
            {file && (
              <p className="mt-2 text-sm text-neutral-200">
                Selected: {file.name}
              </p>
            )}
          </div>
          <input
            type="text"
            className="p-2 border rounded-lg dark:bg-gray-700 dark:text-white"
            placeholder="Paste your url here..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
          />
          <button
            className="px-4 py-2 rounded-lg shadow bg-green-500 text-white cursor-pointer"
            onClick={handleIndexing}
            disabled={loadingButton}
          >
            {loadingButton ? (
              <div className="px-4 py-2 flex items-center justify-center">
                <LoaderOne />
              </div>
            ) : (
              "Let's Index"
            )}
          </button>
        </div>

        {/* Right Column - Chat */}
        <div className="flex flex-col flex-1 rounded-2xl shadow bg-white dark:bg-gray-800">
          <div className="flex-1 overflow-y-auto min-h-0 space-y-2 p-4 mb-4">
            {chat.map((msg, idx) => (
              <div
                key={idx}
                className={`p-2 rounded-lg w-1/2 ${
                  msg.user === "User"
                    ? "bg-blue-500 text-white self-end ml-auto"
                    : "bg-gray-300 dark:bg-gray-600 text-black dark:text-white self-start mr-auto"
                }`}
              >
                {msg.text !== "" ? (
                  msg.text
                ) : (
                  <div className="py-2 flex gap-1 text-lg font-mono">
                    Typing <LoaderOne />
                  </div>
                )}
              </div>
            ))}
            {/* {loadingChat && } */}
          </div>

          <div className="flex gap-2 p-4 shrink-0">
            <input
              type="text"
              className="flex-1 p-2 border rounded-lg dark:bg-gray-700 dark:text-white"
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
            />
            <button
              onClick={handleSend}
              disabled={loadingChat}
              className="px-4 py-2 rounded-lg shadow bg-blue-500 text-white cursor-pointer"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
