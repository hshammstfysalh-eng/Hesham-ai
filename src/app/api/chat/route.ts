
import { AI_MODEL, SYSTEM_PROMPT } from "../../lib/ai-config";
type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export async function POST(request: Request) {
  try {
    const { messages } = await request.json() as {
      messages: ChatMessage[];
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response("Messages are required", { status: 400 });
    }

    const ollamaResponse = await fetch(
      "http://127.0.0.1:11434/api/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages: [
            {
              role: "system",
              content: SYSTEM_PROMPT,
            },
            ...messages,
          ],
          stream: true,
        }),
      }
    );

    if (!ollamaResponse.ok || !ollamaResponse.body) {
      return new Response("Ollama connection failed", {
        status: 500,
      });
    }

    const reader = ollamaResponse.body.getReader();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
      async start(controller) {
        let buffer = "";

        try {
          while (true) {
            const { done, value } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const line of lines) {
              if (!line.trim()) continue;

              const data = JSON.parse(line);

              if (data.message?.content) {
                controller.enqueue(
                  new TextEncoder().encode(data.message.content)
                );
              }
            }
          }

          buffer += decoder.decode();

          if (buffer.trim()) {
            const data = JSON.parse(buffer);

            if (data.message?.content) {
              controller.enqueue(
                new TextEncoder().encode(data.message.content)
              );
            }
          }

          controller.close();
        } catch (error) {
          console.error("Streaming error:", error);
          controller.error(error);
        } finally {
          reader.releaseLock();
        }
      },

      cancel() {
        reader.cancel();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    console.error("Chat API Error:", error);

    return new Response("Failed to get AI response", {
      status: 500,
    });
  }
}
