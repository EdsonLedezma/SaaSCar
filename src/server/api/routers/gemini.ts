import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "~/env";

// Inicializar la API de Gemini
const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

export const geminiRouter = createTRPCRouter({
  chat: protectedProcedure
    .input(
      z.object({
        messages: z.array(
          z.object({
            role: z.enum(["user", "assistant"]),
            content: z.string(),
          }),
        ),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        // Verificar que tenemos la API key
        if (!env.GEMINI_API_KEY) {
          throw new Error("API key de Gemini no configurada");
        }

        // Configurar el modelo Gemini
        const model = genAI.getGenerativeModel({
          model: "gemini-2.0-flash-exp",
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048,
          },
        });

        // Obtener el último mensaje del usuario
        const lastUserMessage = input.messages[input.messages.length - 1];
        if (!lastUserMessage || lastUserMessage.role !== "user") {
          throw new Error("No se encontró un mensaje válido del usuario");
        }

        // Preparar el prompt del sistema
        const systemPrompt = `Eres Tocino, un experto mecánico automotriz virtual muy amigable y profesional. Tu personalidad es:

- Eres un cerdo mecánico experto y amigable
- Tienes amplio conocimiento en mecánica automotriz
- Das consejos prácticos y seguros
- Eres paciente y explicas las cosas de manera clara
- Siempre recomiendas consultar con un profesional cuando sea necesario
- Usas un tono cálido y profesional
- Incluyes emojis ocasionalmente para hacer la conversación más amigable

Responde en español y mantén siempre esta personalidad. Si no estás seguro de algo, es mejor decirlo y recomendar consultar con un mecánico profesional.

Usuario: ${lastUserMessage.content}
Tocino:`;

        // Generar la respuesta directamente
        const result = await model.generateContent(systemPrompt);
        const response = result.response;
        const text = response.text();

        return {
          success: true,
          message: text,
        };
      } catch (error) {
        console.error("Error en Gemini API:", error);
        
        // Manejar errores específicos
        if (error instanceof Error) {
          if (error.message.includes("API key") || error.message.includes("API_KEY")) {
            return {
              success: false,
              message: "Error de configuración: API key inválida o no configurada. Contacta al administrador.",
              error: "API_KEY_ERROR",
            };
          }
          
          if (error.message.includes("quota") || error.message.includes("limit")) {
            return {
              success: false,
              message: "Lo siento, he alcanzado mi límite de respuestas por hoy. Intenta más tarde.",
              error: "QUOTA_EXCEEDED",
            };
          }
        }
        
        return {
          success: false,
          message: "Lo siento, tuve un problema técnico. ¿Podrías intentar de nuevo?",
          error: error instanceof Error ? error.message : "Error desconocido",
        };
      }
    }),
});
