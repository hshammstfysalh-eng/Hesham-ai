
"use client";

import { useEffect, useRef, useState } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};
 
type Conversation = {
  id: string;
  title: string;
  messages: Message[];
};
export default function Home() {

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
   const [sidebarOpen , setsidebarOpen] = useState(false);
   const [conversations , setConversations] = useState<Conversation[]>([]);
   const [ activeConversationId , setActiveConversationId] = useState<string | null>(null);
const [isLoaded, setIsLoaded] = useState(false);

const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  const [showScrollButton, setShowScrollButton] = useState(false);

const chatContainerRef = useRef<HTMLElement>(null);

const typingQueueRef = useRef("");
const typingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

function startTypingAnimation() {
  if (typingTimerRef.current) return;

  typingTimerRef.current = setInterval(() => {
    if (typingQueueRef.current.length === 0) {
      clearInterval(typingTimerRef.current!);
      typingTimerRef.current = null;
      return;
    }

    const nextText = typingQueueRef.current.slice(0, 3);

    typingQueueRef.current =
      typingQueueRef.current.slice(3);

    setMessages((previous) => {
      const updated = [...previous];
      const lastIndex = updated.length - 1;

      if (lastIndex < 0) return previous;

      updated[lastIndex] = {
        ...updated[lastIndex],
        content: updated[lastIndex].content + nextText,
      };

      return updated;
    });
  }, 25);
}

function flushTypingQueue() {
  if (typingTimerRef.current) {
    clearInterval(typingTimerRef.current);
    typingTimerRef.current = null;
  }

  const remainingText = typingQueueRef.current;
  typingQueueRef.current = "";

  if (!remainingText) return;

  setMessages((previous) => {
    const updated = [...previous];
    const lastIndex = updated.length - 1;

    if (lastIndex < 0) return previous;

    updated[lastIndex] = {
      ...updated[lastIndex],
      content: updated[lastIndex].content + remainingText,
    };

    return updated;
  });
}



const shouldAutoScroll = useRef(true);
 useEffect(() => {
  const savedConversations = localStorage.getItem("hesham-ai-chats");

  if (savedConversations) {
    try {
      const parsedConversations = JSON.parse(savedConversations);

      if (Array.isArray(parsedConversations)) {
        setConversations(parsedConversations);
      }
    } catch (error) {
      console.error("Failed to load conversations:", error);
    }
  }

  setIsLoaded(true);
}, []);
useEffect(() => {
  if (!isLoaded) return;

  localStorage.setItem(
    "hesham-ai-chats",
    JSON.stringify(conversations)
  );
}, [conversations, isLoaded]);

  useEffect(() => {
  if (!shouldAutoScroll.current) return;

  const container = chatContainerRef.current;
  if (!container) return;

  const frame = requestAnimationFrame(() => {
    container.scrollTop = container.scrollHeight;
  });

  return () => cancelAnimationFrame(frame);
}, [messages]);

  const [loading, setLoading] = useState(false);

  const abortController = useRef<AbortController | null>(null);

function saveConversation(
  id: string,
  conversationMessages: Message[]
) {
  setConversations((previous) => {
    const existing = previous.find((chat) => chat.id === id);

    const firstMessage = conversationMessages.find(
      (msg) => msg.role === "user"
    );

    const title = firstMessage
      ? firstMessage.content.slice(0, 30)
      : "New Chat";

    if (existing) {
      return previous.map((chat) =>
        chat.id === id
          ? {
              ...chat,
              title,
              messages: conversationMessages,
            }
          : chat
      );
    }

    return [
      {
        id,
        title,
        messages: conversationMessages,
      },
      ...previous,
    ];
  });
}


function renameConversation(id: string) {
  const newTitle = window.prompt("Enter new conversation name:");

  if (!newTitle || !newTitle.trim()) return;

  setConversations((previous) =>
    previous.map((chat) =>
      chat.id === id
        ? { ...chat, title: newTitle.trim() }
        : chat
    )
  );
}
  
  async function sendMessage() {
    if (!message.trim() || loading) return;

    const userText = message.trim();
   const conversationId =

  activeConversationId ??
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

if (!activeConversationId) {
  setActiveConversationId(conversationId);
}

    const updatedMessages: Message[] = [
      ...messages,
      { role: "user", content: userText },
      { role: "assistant", content: "" },
    ];

    setMessages(updatedMessages);
    saveConversation(conversationId, updatedMessages);
    setMessage("");
    setLoading(true);

    const controller = new AbortController();
    abortController.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            ...messages,
            { role: "user", content: userText },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error("Failed to connect to AI");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        if (!chunk) continue;

       typingQueueRef.current += chunk;
startTypingAnimation();
     
      }

      typingQueueRef.current += decoder.decode();
      flushTypingQueue();

    } catch (error) {
     
      if (error instanceof Error && error.name === "AbortError") {
  flushTypingQueue();
  console.log("Generation stopped by user");
} else {
        console.error(error);

        setMessages((previous) => {
          const updated = [...previous];
          const lastIndex = updated.length - 1;

          updated[lastIndex] = {
            ...updated[lastIndex],
            content: "Sorry, something went wrong. Please try again.",
          };

          return updated;
        });
      }
    } finally {
      abortController.current = null;
      setLoading(false);
    }
  }

  function stopGeneration() {
    abortController.current?.abort();
  }

function newChat() {
  if (loading) return;

const newId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  setConversations((prev) => [
    {
      id: newId,
      title: "New Chat",
      messages: [],
    },
    ...prev,
  ]);

  setActiveConversationId(newId);
  setMessages([]);
  setMessage("");
}

  return (
    <main className="min-h-screen bg-zinc-950 text-white flex">
      {sidebarOpen && (
  <aside className="w-64 shrink-0 bg-zinc-900 border-r border-zinc-800 p-4 flex flex-col">
    <h2 className="text-lg font-bold mb-6">
      Hesham AI
    </h2>

    <button
      onClick={newChat}
      className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 p-3 text-sm"
    >
      + New Chat
    </button>
    <button
  onClick={() => {
    if (loading || conversations.length === 0) return;

    if (!window.confirm("Delete all conversations?")) return;

    setConversations([]);
    setActiveConversationId(null);
    setMessages([]);
    setMessage("");
  }}
  className="mt-2 w-full rounded-xl border border-red-800 p-3 text-sm text-red-400 hover:bg-red-950"
>
  🗑️ Clear All Conversations
</button>

   <div className="mt-6 text-sm text-zinc-400">
  Your conversations
</div>

<div className="mt-3 flex flex-col gap-2">
 
{conversations.map((chat) => (
  <div key={chat.id} className="flex items-center gap-1">
    <button
      onClick={() => {
        if (loading) return;

        setActiveConversationId(chat.id);
        setMessages(chat.messages);
        setMessage("");
      }}
      className={`min-w-0 flex-1 truncate rounded-lg p-3 text-left text-sm transition ${
        activeConversationId === chat.id
          ? "bg-zinc-700 text-white"
          : "text-zinc-300 hover:bg-zinc-800"
      }`}
    >
      {chat.title}
    </button>

    <button
      type="button"
      title="Rename conversation"
      onClick={() => renameConversation(chat.id)}
      className="rounded-lg px-3 py-2 text-zinc-500 hover:bg-blue-900 hover:text-blue-300"
    >
      ✏️
    </button>

    <button
      type="button"
      title="Delete conversation"
      onClick={() => {
        if (loading) return;

        if (!window.confirm("Delete this conversation?")) return;

        setConversations((previous) =>
          previous.filter((item) => item.id !== chat.id)
        );

        if (activeConversationId === chat.id) {
          setActiveConversationId(null);
          setMessages([]);
          setMessage("");
        }
      }}
      className="rounded-lg px-3 py-2 text-zinc-500 hover:bg-red-900 hover:text-red-300"
    >
      🗑️
    </button>
  </div>
))}


  {conversations.length === 0 && (
    <p className="text-xs text-zinc-500">
      No conversations yet
    </p>
  )}
</div>
  </aside>
)}

<div className="flex-1 min-w-0 min-h-0 flex flex-col">
      <header className="border-b border-zinc-800 p-4">
        <button
  onClick={() => setsidebarOpen(!sidebarOpen)}
  className="mr-3 rounded-lg bg-zinc-800 px-3 py-2 hover:bg-zinc-700"
>
  ☰
</button>
        <h1 className="text-xl font-semibold">
          Hesham AI Assistant
        </h1>
        <p className="text-sm text-zinc-400">
          Powered by Qwen&Hesham
        </p>
      </header>

      <section
  ref={chatContainerRef}
  onScroll={() => {
  const container = chatContainerRef.current;

  if (!container) return;

  const distanceFromBottom =
    container.scrollHeight -
    container.scrollTop -
    container.clientHeight;

shouldAutoScroll.current = distanceFromBottom < 50;

setShowScrollButton(true);}}

className="flex-1 min-h-0 p-6 overflow-y-auto"
>
        <div className="max-w-3xl mx-auto space-y-5">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`p-4 rounded-2xl max-w-[85%] ${
                msg.role === "user"
                  ? "bg-blue-600 ml-auto"
                  : "bg-zinc-800 mr-auto"
              }`}
            >
              <p className="text-xs text-zinc-300 mb-2">
                {msg.role === "user" ? "You" : "AI Assistant"}
              </p>

              <p className="whitespace-pre-wrap">
              {msg.content}

{msg.role === "assistant" &&
  loading &&
  index === messages.length - 1 &&
  (msg.content ? (
    "▍"
  ) : (
    <span className="inline-flex gap-1 ml-1">
      <span className="animate-bounce">.</span>
      <span className="animate-bounce [animation-delay:150ms]">.</span>
      <span className="animate-bounce [animation-delay:300ms]">.</span>
    </span>
  ))}
              </p>
     {msg.role === "assistant" && msg.content && (
  <button
    onClick={async () => {
      await navigator.clipboard.writeText(msg.content);
      setCopiedIndex(index);

      setTimeout(() => {
        setCopiedIndex(null);
      }, 1500);
    }}
    className="mt-3 text-xs text-zinc-400 hover:text-white transition"
  >
    {copiedIndex === index ? "✓ Copied!" : "📋 Copy"}
  </button>
)}
            </div>
          ))}
          <div ref={bottomRef} />
     
        </div>
      </section>
{showScrollButton && (
  <button
    onClick={() => {
      bottomRef.current?.scrollIntoView({
        behavior: "auto",
      });
      shouldAutoScroll.current = true;
      setShowScrollButton(false);
    }}
    className="fixed bottom-28 right-6 z-[100] rounded-full bg-blue-600 px-4 py-3 text-white shadow-lg hover:bg-blue-700 transition"
  >
    ↓ Latest
  </button>
)}
      <footer className="p-6">
        <div className="max-w-3xl mx-auto flex gap-3">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") sendMessage();
            }}
            placeholder="Ask anything..."
            disabled={loading}
            className="flex-1 rounded-xl bg-zinc-800 border border-zinc-700 p-4 outline-none disabled:opacity-50"
          />

          {loading ? (
            <button
              onClick={stopGeneration}
              className="bg-red-600 hover:bg-red-700 px-6 rounded-xl"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={sendMessage}
              disabled={!message.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-6 rounded-xl"
            >
              Send
            </button>
          )}
        </div>
      </footer>
      </div>
    </main>
  );
}
