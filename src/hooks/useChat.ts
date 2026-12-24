import { useState, useCallback, useRef, useEffect } from "react";
import { api } from "~/trpc/react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface UseChatOptions {
  initialMessages?: Message[];
}

export function useChat(options: UseChatOptions = {}) {
  const [messages, setMessages] = useState<Message[]>(options.initialMessages ?? []);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Mutación para enviar mensajes a Gemini
  const sendMessage = api.gemini.chat.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        const newMessage: Message = {
          id: Date.now().toString(),
          role: "assistant",
          content: data.message,
        };
        setMessages((prev) => [...prev, newMessage]);
      } else {
        // Manejar error
        const errorMessage: Message = {
          id: Date.now().toString(),
          role: "assistant",
          content: data.message || "Lo siento, tuve un problema técnico. ¿Podrías intentar de nuevo?",
        };
        setMessages((prev) => [...prev, errorMessage]);
      }
      setIsLoading(false);
    },
    onError: (error) => {
      console.error("Error sending message:", error);
      const errorMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: "Lo siento, tuve un problema técnico. ¿Podrías intentar de nuevo?",
      };
      setMessages((prev) => [...prev, errorMessage]);
      setIsLoading(false);
    },
  });

  // Auto-scroll al final de los mensajes
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!input.trim() || isLoading) return;

      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        content: input.trim(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setIsLoading(true);

      // Preparar todos los mensajes para enviar al backend
      const allMessages = [...messages, userMessage];
      
      try {
        await sendMessage.mutateAsync({
          messages: allMessages,
        });
      } catch (error) {
        console.error("Error in handleSubmit:", error);
        setIsLoading(false);
      }
    },
    [input, isLoading, messages, sendMessage]
  );

  return {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    messagesEndRef,
  };
} 