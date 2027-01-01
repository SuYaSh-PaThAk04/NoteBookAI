import { useState, useRef, useEffect } from "react";
import { BookOpen, OctagonX, Send } from "lucide-react";
import { getAnswer, reset, summarizeSources, getErrorMessage } from "../../api/api";
import { useTheme } from "../../context/ThemeContext";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import toast from "react-hot-toast";

function Chat() {
  const { darkMode } = useTheme();
  const [messages, setMessages] = useState(() => {
    const savedChat = localStorage.getItem("chatHistory");
    return savedChat ? JSON.parse(savedChat) : [];
  });

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const persist = (updated) => {
    localStorage.setItem("chatHistory", JSON.stringify(updated));
    return updated;
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleReset = async () => {
    try {
      await reset();
      toast.success("Cleared all messages.");
      setMessages([]);
      localStorage.removeItem("chatHistory");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not clear chat."));
    }
  };

  const appendAi = (content, sources) => {
    setMessages((prev) => persist([...prev, { role: "ai", content, sources }]));
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const question = input.trim();
    setMessages((prev) => persist([...prev, { role: "user", content: question }]));
    setInput("");
    setLoading(true);

    try {
      const data = await getAnswer(question);
      appendAi(data?.data?.answer || "Sorry, I couldn't find an answer.", data?.data?.sources);
    } catch (error) {
      appendAi(getErrorMessage(error, "Oops! Something went wrong."));
    } finally {
      setLoading(false);
    }
  };

  const handleSummarize = async () => {
    if (loading) return;
    setLoading(true);
    setMessages((prev) => persist([...prev, { role: "user", content: "Summarize my sources" }]));

    try {
      const data = await summarizeSources();
      appendAi(data?.data?.answer || "Sorry, I couldn't summarize those sources.");
    } catch (error) {
      appendAi(getErrorMessage(error, "Summarize failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`flex flex-col h-[600px] w-full shadow-lg rounded-xl overflow-hidden ${
        darkMode ? "bg-gray-800 text-white" : "bg-white text-gray-900"
      }`}
    >
      <div
        className={`p-4 border-b flex flex-col sm:flex-row justify-between items-center gap-3 ${
          darkMode ? "bg-gray-800 border-gray-700" : "bg-green-50 border-green-200"
        }`}
      >
        <div>
          <h2 className="text-xl font-semibold">Chat</h2>
          <p className="text-sm text-gray-500 dark:text-gray-300">
            Ask questions about your uploaded sources
          </p>
        </div>
        <button
          onClick={handleSummarize}
          disabled={loading}
          className="flex items-center gap-2 bg-green-700 text-white px-3 py-2 rounded-lg hover:bg-green-600 disabled:opacity-50"
        >
          <BookOpen size={16} />
          Summarize
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`px-4 py-2 rounded-lg max-w-md text-md break-words leading-loose shadow ${
                msg.role === "user"
                  ? "bg-green-600 text-white rounded-br-none"
                  : darkMode
                  ? "bg-gray-700 text-gray-200 rounded-bl-none"
                  : "bg-gray-200 text-gray-800 rounded-bl-none"
              }`}
            >
              {msg.role === "ai" ? (
                <>
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      code({ inline, className, children, ...props }) {
                        return !inline ? (
                          <pre
                            className={`overflow-x-auto rounded-md my-2 p-3 text-sm ${
                              darkMode ? "bg-gray-900 text-green-300" : "bg-gray-100 text-green-800"
                            }`}
                          >
                            <code {...props}>{children}</code>
                          </pre>
                        ) : (
                          <code
                            className={`px-1 rounded ${
                              darkMode ? "bg-gray-800 text-green-300" : "bg-gray-200 text-green-800"
                            }`}
                            {...props}
                          >
                            {children}
                          </code>
                        );
                      },
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                  {msg.sources?.length > 0 && (
                    <div className="mt-2 text-xs opacity-80">
                      Sources: {msg.sources.map((source) => source.name).join(", ")}
                    </div>
                  )}
                </>
              ) : (
                msg.content
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="text-gray-500 dark:text-gray-300 text-base text-left animate-pulse">
            AI is typing...
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div
        className={`p-3 border-t flex items-center gap-3 ${
          darkMode ? "bg-gray-700 border-gray-700" : "bg-green-100 border-green-200"
        }`}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your question..."
          className={`flex-1 bg-transparent outline-none px-3 py-2 rounded-lg ${
            darkMode ? "text-white placeholder-gray-400" : "text-gray-900 placeholder-gray-600"
          }`}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
        />

        <button
          onClick={handleReset}
          disabled={loading}
          className="p-2 rounded-lg bg-green-600 hover:bg-green-700 text-white disabled:opacity-50"
        >
          <OctagonX size={20} />
        </button>

        <button
          onClick={handleSend}
          disabled={loading}
          className="p-2 rounded-lg bg-green-600 hover:bg-green-700 text-white disabled:opacity-50"
        >
          <Send size={20} />
        </button>
      </div>
    </div>
  );
}

export default Chat;
