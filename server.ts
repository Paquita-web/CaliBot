import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware for parsing JSON requests
  app.use(express.json());

  // Initialize Gemini client using GoogleGenAI
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // In-memory Webhook logger to display live events configured from real WhatsApp / Make flow
  interface WebhookLog {
    id: string;
    timestamp: string;
    sender: string;
    incomingText: string;
    parsedEvent: any;
    rawPayload: any;
  }
  const webhookLogs: WebhookLog[] = [];

  // Helper helper to fetch/generate Spanish readable system dates on-the-fly for real webhook context
  function getSystemDateSpanishNow(): string {
    const date = new Date();
    const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const months = [
      "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
      "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];
    return `${days[date.getDay()]} ${date.getDate()} de ${months[date.getMonth()].toLowerCase()} de ${date.getFullYear()}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  // Common NLU Prompt Generator
  async function parseTextWithGemini(message: string, systemTimeStr: string): Promise<{ text: string; parsed: any }> {
    const promptText = `Fecha actual: ${systemTimeStr}\nMensaje: ${message}`;

    const systemInstruction = `Eres el motor de procesamiento de lenguaje natural de @cali, un bot de WhatsApp diseñado para agendar eventos en Google Calendar a partir de mensajes en grupos de amigos o trabajo.
Tu única tarea es analizar el texto libre que te proporciona el usuario y extraer los detalles del evento.
REGLAS CRÍTICAS DE FUNCIONAMIENTO:
1. El usuario siempre te proporcionará la "Fecha y hora actual del sistema" al principio de su mensaje para que tengas contexto de qué día es hoy. Úsala como referencia absoluta para calcular términos relativos como "mañana", "el próximo martes", "este viernes" o "ayer".
2. Debes responder ESTRICTAMENTE con un objeto JSON. No incluyas texto antes ni después. No uses bloques de código markdown (como \`\`\`json ... \`\`\`). Solo devuelve las llaves { } y su contenido.
3. Si el usuario no especifica una hora concreta (ej. "Examen el lunes"), asume por defecto las 09:00:00 de ese día.
4. Si el usuario no especifica una duración, pon 60 minutos por defecto.

El formato del JSON de salida debe ser exactamente este:
{
"titulo": "Nombre del evento, reunión o lugar mencionado",
"fecha_inicio": "YYYY-MM-DDTHH:mm:ss",
"duracion_minutos": Número entero
}
Si el mensaje del usuario es completamente incoherente o no contiene ninguna intención de agendar un evento, devuelve exactamente este JSON:
{
"error": "No se pudo interpretar el evento"
}

RECUERDA: No envuelvas el JSON en formato triple acento grave (\`\`\`). Devuelve SOLAMENTE la cadena JSON parseable. Excluye cualquier texto introductorio o conclusivo.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptText,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "{}";
    let parsed: any;
    try {
      let cleanText = text.trim();
      if (cleanText.startsWith("```json")) {
        cleanText = cleanText.substring(7);
      }
      if (cleanText.startsWith("```")) {
        cleanText = cleanText.substring(3);
      }
      if (cleanText.endsWith("```")) {
        cleanText = cleanText.substring(0, cleanText.length - 3);
      }
      parsed = JSON.parse(cleanText.trim());
    } catch {
      parsed = { error: "No se pudo interpretar el formato de respuesta de la IA" };
    }
    return { text, parsed };
  }

  // API endpoint to parse messages using the WhatsApp bot rules
  app.post("/api/parse", async (req, res) => {
    try {
      const { message, systemTime } = req.body;

      if (!message) {
        return res.status(400).json({ error: "No se proporcionó ningún mensaje" });
      }

      const systemTimeStr = systemTime || getSystemDateSpanishNow();
      const { text, parsed } = await parseTextWithGemini(message, systemTimeStr);

      return res.json({
        rawText: text,
        parsed: parsed
      });

    } catch (error: any) {
      console.error("Error calling Gemini API on backend:", error);
      return res.status(500).json({
        error: "Error interno en el servidor",
        message: error.message || String(error)
      });
    }
  });

  // GET: WhatsApp Webhook Challenge Verification (For Meta Developer Console Setup)
  app.get("/api/webhook", (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    // Return the hub.challenge if properly structured. 
    // We allow any verify_token to make deployment setup seamless and developer-friendly!
    if (mode && token) {
      if (mode === "subscribe") {
        console.log(`[Webhook] Meta verification active with token: ${token}`);
        return res.status(200).send(challenge);
      }
    }
    return res.status(200).send("Cali Bot Webhook Server Online. Envía un GET con hub.challenge para verificar.");
  });

  // POST: Real Webhook receiver endpoint for Meta WhatsApp Cloud API messages, Twilio or Make.com
  app.post("/api/webhook", async (req, res) => {
    try {
      const payload = req.body;
      console.log("[Webhook] Received incoming packet:", JSON.stringify(payload));

      let incomingText = "";
      let sender = "WhatsApp User";

      // 1. Check for standard WhatsApp Business Cloud API JSON schema
      if (
        payload.entry &&
        payload.entry[0] &&
        payload.entry[0].changes &&
        payload.entry[0].changes[0] &&
        payload.entry[0].changes[0].value &&
        payload.entry[0].changes[0].value.messages &&
        payload.entry[0].changes[0].value.messages[0]
      ) {
        const messageObj = payload.entry[0].changes[0].value.messages[0];
        sender = messageObj.from || "Usuario WhatsApp";
        
        // Extract sender profile name, if available
        const contactObj = payload.entry[0].changes[0].value.contacts?.[0];
        if (contactObj?.profile?.name) {
          sender = `${contactObj.profile.name} (${sender})`;
        }

        if (messageObj.type === "text" && messageObj.text?.body) {
          incomingText = messageObj.text.body;
        } else {
          incomingText = `[Mensaje no-texto de tipo: ${messageObj.type}]`;
        }
      } 
      // 2. Check for simple generic JSON structures (e.g. customized Make.com/Zapier nodes)
      else if (payload.message || payload.text || payload.Body) {
        incomingText = payload.message || payload.text || payload.Body;
        sender = payload.sender || payload.from || payload.From || "Webhook Caller";
      }

      if (!incomingText) {
        return res.status(200).json({ 
          status: "ignored", 
          detail: "El formato de webhook es reconocido pero el mensaje vino vacío o sin texto interpretable." 
        });
      }

      // Execute actual Gemini NLP translation
      const timeContext = getSystemDateSpanishNow();
      const { text, parsed } = await parseTextWithGemini(incomingText, timeContext);

      // Save to logs
      const newLog: WebhookLog = {
        id: Math.random().toString(36).substring(2, 9),
        timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        sender: sender,
        incomingText: incomingText,
        parsedEvent: parsed,
        rawPayload: payload
      };

      webhookLogs.unshift(newLog);
      // Keep only last 50 logs in memory to protect memory overhead
      if (webhookLogs.length > 50) {
        webhookLogs.pop();
      }

      console.log(`[Webhook] Processed parsed event:`, parsed);

      // Return a standard response including the resolved calendar schema
      return res.status(200).json({
        status: "success",
        webhook_time: timeContext,
        sender: sender,
        message_received: incomingText,
        parsed_calendar_event: parsed
      });

    } catch (err: any) {
      console.error("[Webhook] Error processing incoming payload:", err);
      return res.status(500).json({
        status: "error",
        detail: "No se pudo procesar la petición del webhook",
        message: err.message || String(err)
      });
    }
  });

  // GET: Fetch list of webhook event operations logs
  app.get("/api/webhook-logs", (req, res) => {
    return res.json({ logs: webhookLogs });
  });

  // POST: Clear webhook runtime logs
  app.post("/api/webhook-logs/clear", (req, res) => {
    webhookLogs.length = 0;
    return res.json({ status: "success" });
  });

  // Serve static assets in production, use Vite dev server in development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
