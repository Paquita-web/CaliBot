import React, { useState, useEffect, useRef } from "react";
import { 
  Calendar, 
  MessageSquare, 
  Send, 
  Clock, 
  Clipboard, 
  ClipboardCheck,
  Trash2, 
  ExternalLink, 
  Plus, 
  Sparkles, 
  Check, 
  AlertCircle, 
  Smartphone, 
  Settings, 
  Info,
  CalendarDays,
  Bookmark,
  CalendarPlus,
  RefreshCw,
  Search,
  CheckCircle,
  HelpCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

import { ParsedEvent, ChatMessage, CalendarEvent } from "./types";
import { 
  SYSTEM_INSTRUCTIONS_SPANISH, 
  QUICK_SUGGESTIONS, 
  INITIAL_CHAT_MESSAGES, 
  DEMO_PRESETS_AGENDA 
} from "./data";
import { 
  formatEventDate, 
  formatDuration, 
  getGoogleCalendarLink, 
  formatSystemDateToSpanish 
} from "./utils";

export default function App() {
  // Chat History
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem("cali_chat_messages");
    return saved ? JSON.parse(saved) : INITIAL_CHAT_MESSAGES;
  });

  // Saved Calendar Agenda
  const [agenda, setAgenda] = useState<CalendarEvent[]>(() => {
    const saved = localStorage.getItem("cali_saved_agenda");
    return saved ? JSON.parse(saved) : DEMO_PRESETS_AGENDA;
  });

  // Simulated Virtual System Time
  const [virtualTime, setVirtualTime] = useState<Date>(() => {
    // Initial reference date as of user metadata
    return new Date("2026-05-29T11:33:43");
  });

  // Webhook Traffic Logs (fetched periodically from backend)
  const [webhookLogs, setWebhookLogs] = useState<any[]>([]);

  // Input States
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [rawJsonView, setRawJsonView] = useState<Record<string, string>>({});
  
  // Tabs: "agenda" (calendar/simulated clocks), "whatsapp" (live connect / payload monitor), "prompt" (system prompt instruction code)
  const [rightTab, setRightTab] = useState<"agenda" | "whatsapp" | "prompt">("agenda");

  // Toast System State
  const [toasts, setToasts] = useState<{ id: string; message: string; type: "success" | "info" | "error" }[]>([]);

  // Ref for auto-scrolling Chat
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Synchronize dynamic storage
  useEffect(() => {
    localStorage.setItem("cali_chat_messages", JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem("cali_saved_agenda", JSON.stringify(agenda));
  }, [agenda]);

  // Periodic polling for real-time live WhatsApp Webhook traffic logger
  useEffect(() => {
    const fetchWebhookLogs = async () => {
      try {
        const res = await fetch("/api/webhook-logs");
        if (res.ok) {
          const data = await res.json();
          setWebhookLogs(data.logs || []);
        }
      } catch (err) {
        console.error("Error fetching live webhook logs:", err);
      }
    };

    // Initial fetch
    fetchWebhookLogs();

    // Poll every 3 seconds to keep UI live (e.g. when meta sends a request)
    const timer = setInterval(fetchWebhookLogs, 3000);
    return () => clearInterval(timer);
  }, []);

  // Compute live webhook URL
  const getWebhookEndpointUrl = (): string => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/api/webhook`;
    }
    return "https://tu-dominio-cloned/api/webhook";
  };

  // Clear live logs on the backend
  const clearWebhookLogsOnBackend = async () => {
    try {
      const res = await fetch("/api/webhook-logs/clear", { method: "POST" });
      if (res.ok) {
        setWebhookLogs([]);
        triggerToast("Registro de tráfico de Webhook vaciado", "info");
      }
    } catch (err) {
      triggerToast("No se pudo vaciar el registro", "error");
    }
  };

  // Scroll to bottom on updates
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Toast Helper
  const triggerToast = (message: string, type: "success" | "info" | "error" = "success") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Copy System Prompt Helper
  const copyToClipboard = () => {
    navigator.clipboard.writeText(SYSTEM_INSTRUCTIONS_SPANISH);
    setCopied(true);
    triggerToast("System Prompt copiado al portapapeles", "success");
    setTimeout(() => setCopied(false), 2000);
  };

  // Copy Webhook Url Helper
  const copyWebhookUrlToClipboard = () => {
    navigator.clipboard.writeText(getWebhookEndpointUrl());
    setCopiedWebhook(true);
    triggerToast("¡URL de Webhook copiado! Úsalo en Make o Meta Console", "success");
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  // Quick Preset Additions to Date
  const adjustVirtualTime = (amount: "1-day" | "1-week" | "reset") => {
    const current = new Date(virtualTime);
    if (amount === "1-day") {
      current.setDate(current.getDate() + 1);
    } else if (amount === "1-week") {
      current.setDate(current.getDate() + 7);
    } else {
      // Reset to default
      current.setTime(new Date("2026-05-29T11:33:43").getTime());
    }
    setVirtualTime(current);
    triggerToast(`Fecha virtual cambiada: ${formatSystemDateToSpanish(current)}`, "info");
  };

  // Submit Message to Backend Engine
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text) return;

    if (!textToSend) {
      setInputValue("");
    }

    // Add User Message
    const userMsgId = Math.random().toString(36).substring(2, 9);
    const userMessage: ChatMessage = {
      id: userMsgId,
      sender: "user",
      text: text,
      timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      // Format reference time
      const systemTimeStr = formatSystemDateToSpanish(virtualTime);

      const response = await fetch("/api/parse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: text,
          systemTime: systemTimeStr,
        }),
      });

      if (!response.ok) {
        throw new Error("El servidor devolvió un error de comunicación.");
      }

      const data = await response.json();
      const rawText = data.rawText;
      const parsed: ParsedEvent = data.parsed;

      // Add Bot Response Message
      const botMsgId = Math.random().toString(36).substring(2, 9);
      let botText = "Disculpa, ha ocurrido un error al procesar el JSON.";
      let isError = false;

      if (parsed.error) {
        botText = `❌ Error: ${parsed.error}`;
        isError = true;
      } else if (parsed.titulo) {
        botText = `✨ He analizado tu mensaje y he estructurado este evento para tu Google Calendar.`;
      }

      const botMessage: ChatMessage = {
        id: botMsgId,
        sender: "bot",
        text: botText,
        timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
        parsedEvent: parsed,
        rawJson: rawText,
        isError: isError,
      };

      setMessages(prev => [...prev, botMessage]);

      if (parsed.error) {
        triggerToast("No se pudo interpretar una intención de evento válida", "error");
      } else if (parsed.titulo) {
        triggerToast(`Evento interpretado: "${parsed.titulo}"`, "success");
      }

    } catch (error: any) {
      console.error(error);
      const errorMsgId = Math.random().toString(36).substring(2, 9);
      setMessages(prev => [
        ...prev,
        {
          id: errorMsgId,
          sender: "bot",
          text: `😞 No pude comunicarme con mi motor de inteligencia artificial. Asegúrate de configurar la clave GEMINI_API_KEY en tu sección de Secrets en Google AI Studio.`,
          timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
          isError: true,
        },
      ]);
      triggerToast("Error de comunicación de la API", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // Add parsed event to localized client calendar state
  const addEventToAgenda = (event: ParsedEvent) => {
    if (!event.titulo || !event.fecha_inicio) return;

    // Check duplicates
    const isDuplicate = agenda.some(
      item => item.titulo === event.titulo && item.fecha_inicio === event.fecha_inicio
    );

    if (isDuplicate) {
      triggerToast("Este evento ya se encuentra registrado en tu agenda local", "info");
      return;
    }

    const newEvent: CalendarEvent = {
      id: Math.random().toString(36).substring(2, 9),
      titulo: event.titulo,
      fecha_inicio: event.fecha_inicio,
      duracion_minutos: event.duracion_minutos || 60,
      addedAt: new Date().toISOString(),
    };

    setAgenda(prev => [newEvent, ...prev].sort((a,b) => new Date(a.fecha_inicio).getTime() - new Date(b.fecha_inicio).getTime()));
    triggerToast(`"${event.titulo}" añadido a tu agenda local`, "success");
  };

  // Clean local agenda item
  const removeEventFromAgenda = (id: string, name: string) => {
    setAgenda(prev => prev.filter(event => event.id !== id));
    triggerToast(`Evento "${name}" eliminado`, "info");
  };

  // Delete Chat conversation
  const clearChatHistory = () => {
    if (confirm("¿Estás seguro de que deseas limpiar todo el historial de chat del simulador?")) {
      setMessages(INITIAL_CHAT_MESSAGES);
      triggerToast("Conversación restablecida", "info");
    }
  };

  // Toggle JSON debugging view per message
  const toggleRawJson = (msgId: string) => {
    setRawJsonView(prev => ({
      ...prev,
      [msgId]: !prev[msgId]
    }));
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-white">
      {/* Toast Alert Container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={`p-4 rounded-xl shadow-2xl flex items-center gap-3 border text-xs font-medium w-80 pointer-events-auto backdrop-blur-md ${
                toast.type === "success" 
                  ? "bg-emerald-950/90 text-emerald-300 border-emerald-500/30" 
                  : toast.type === "error" 
                    ? "bg-red-950/90 text-red-300 border-red-500/30" 
                    : "bg-cyan-950/90 text-cyan-300 border-cyan-500/30"
              }`}
            >
              {toast.type === "success" && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
              {toast.type === "error" && <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
              {toast.type === "info" && <Clock className="w-4 h-4 text-cyan-400 shrink-0" />}
              <span className="flex-1">{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Header and Branding Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-center shadow-inner">
              <Sparkles className="w-5 h-5 text-emerald-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-sm tracking-wide text-slate-50">@cali Playground</h1>
                <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-400/25 font-bold">
                  Simulador NLP
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">Parser Inteligente de Eventos para Google Calendar</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Quick Virtual System Clock Display */}
            <div className="hidden md:flex items-center gap-2 bg-slate-800/80 border border-slate-700/50 px-3 py-1.5 rounded-lg text-xs">
              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-slate-300 font-medium">Fecha Virtual:</span>
              <span className="text-slate-100 font-mono text-[11px]">
                {formatSystemDateToSpanish(virtualTime)}
              </span>
            </div>

            <button
              onClick={() => adjustVirtualTime("reset")}
              title="Restaurar Fecha Original"
              className="p-2 hover:bg-slate-800 hover:text-slate-100 rounded-lg text-slate-400 transition-all border border-transparent hover:border-slate-700"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Intro */}
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-8 border-b border-slate-800">
        <div className="max-w-4xl mx-auto text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/5 border border-emerald-500/10 text-emerald-400 text-xs rounded-full">
            <Sparkles className="w-3 h-3" />
            Extracción Semántica con Gemini 3.5 Flash & Inteligencia Artificial
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Prueba cómo razona <span className="text-emerald-400">@cali</span> en grupos de WhatsApp
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Escribe un mensaje indicando un plan o reunión como lo harías en un grupo de amigos. 
            El bot analizará la fecha del sistema configurada a la derecha y extraerá un objeto JSON estructurado listo para enviarse a Google Calendar.
          </p>
        </div>
      </section>

      {/* Main Workspace Grid Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left column - WhatsApp Frame simulator (Col span 7) */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          
          {/* Quick templates wrapper */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 shadow-md">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase text-slate-300 tracking-wider flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                Plantillas de Mensaje Relativo (Pruebas rápidas)
              </h3>
              <span className="text-[10px] text-slate-500 italic">Haz click para enviar</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {QUICK_SUGGESTIONS.map((suggestion, index) => (
                <button
                  key={index}
                  onClick={() => {
                    setInputValue(suggestion.text);
                    handleSendMessage(suggestion.text);
                  }}
                  className="p-3 text-left bg-slate-800/40 hover:bg-slate-800 border border-slate-800 hover:border-slate-700/80 rounded-xl transition-all duration-200 group flex flex-col gap-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200 group-hover:text-emerald-400 transition-colors">
                      {suggestion.label}
                    </span>
                  </div>
                  <p className="text-slate-400 italic font-mono text-[11px] line-clamp-1">
                    "{suggestion.text}"
                  </p>
                  <span className="text-[10px] text-slate-500 block">
                    {suggestion.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* WhatsApp UI Simulated Card Container */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-[550px] relative">
            
            {/* Header of Simulated Phone */}
            <div className="bg-slate-900 border-b border-slate-800 p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 bg-gradient-to-tr from-slate-800 to-slate-700 rounded-full flex items-center justify-center border border-slate-700 text-slate-100 font-bold text-sm shadow-md">
                    📅
                  </div>
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border border-slate-950 rounded-full" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-bold text-slate-100 text-xs">@cali</h4>
                    <span className="px-1.5 py-0.2 text-[9px] font-bold bg-slate-800 text-emerald-400 rounded border border-emerald-400/10">BOT</span>
                  </div>
                  <p className="text-[10px] text-emerald-400 flex items-center gap-1">
                    <span className="inline-block w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                    En línea
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={clearChatHistory}
                  className="text-[10px] text-slate-400 py-1 px-2.5 rounded-md hover:bg-slate-800 hover:text-slate-200 hover:border-slate-700 transition duration-155 border border-slate-800/40"
                  title="Resetea la conversación"
                >
                  Restablecer Chat
                </button>
              </div>
            </div>

            {/* Virtual Ref Time Banner inside simulator */}
            <div className="bg-slate-900/60 text-slate-300 py-1.5 px-3 text-center border-b border-slate-800/50 flex items-center justify-center gap-1 text-[10px] font-mono">
              <Smartphone className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>Contexto temporal actual: </span>
              <strong className="text-emerald-400">{formatSystemDateToSpanish(virtualTime)}</strong>
            </div>

            {/* Scrollable Message Thread area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950 shadow-inner custom-scrollbar">
              
              <AnimatePresence initial={false}>
                {messages.map((msg) => {
                  if (msg.sender === "system") {
                    return (
                      <div key={msg.id} className="flex justify-center my-2">
                        <span className="bg-slate-900 text-slate-400 text-[10px] font-medium py-1 px-3.5 rounded-full border border-slate-800/50 shadow-sm max-w-sm text-center">
                          {msg.text}
                        </span>
                      </div>
                    );
                  }

                  const isUser = msg.sender === "user";

                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${isUser ? "justify-end" : "justify-start"} items-start gap-2.5`}
                    >
                      {/* Avatar for robot */}
                      {!isUser && (
                        <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-xs text-emerald-400 select-none">
                          🤖
                        </div>
                      )}

                      {/* Msg bubble container */}
                      <div className="max-w-[85%] sm:max-w-[70%]">
                        <div
                          className={`p-3.5 rounded-2xl shadow-md ${
                            isUser
                              ? "bg-emerald-600 font-sans text-slate-50 rounded-tr-none"
                              : msg.isError 
                                ? "bg-red-950/40 text-red-100 border border-red-900/40 rounded-tl-none" 
                                : "bg-slate-900 text-slate-100 border border-slate-800 rounded-tl-none"
                          }`}
                        >
                          <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.text}</p>

                          {/* Trigger for Parsed content elements (Bot side vouchers) */}
                          {msg.parsedEvent && !msg.isError && (
                            <div className="mt-3.5 pt-3 border-t border-slate-800/80 space-y-3.5 text-slate-200">
                              
                              {/* Event summary voucher ticket */}
                              <div className="bg-slate-950 rounded-xl p-3 border border-slate-800 flex flex-col gap-2 relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-1.5 bg-emerald-500/10 rounded-bl-lg text-[9px] font-bold text-emerald-400 border-l border-b border-slate-800">
                                  ✓ EVENTO EXTRAÍDO
                                </div>

                                <div className="space-y-1 pr-16">
                                  <div className="text-[10px] uppercase text-slate-500 font-bold tracking-wider">Título del Evento</div>
                                  <div className="font-semibold text-xs text-white line-clamp-2">
                                    {msg.parsedEvent.titulo || "Reunión indeterminada"}
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/50">
                                  <div className="space-y-0.5">
                                    <span className="text-[9px] uppercase text-slate-500 font-bold tracking-wider flex items-center gap-1">
                                      <Calendar className="w-2.5 h-2.5" /> Fecha y Hora
                                    </span>
                                    <div className="text-[11px] font-medium text-slate-300 font-mono">
                                      {msg.parsedEvent.fecha_inicio ? formatEventDate(msg.parsedEvent.fecha_inicio) : "Sin fecha"}
                                    </div>
                                  </div>
                                  <div className="space-y-0.5">
                                    <span className="text-[9px] uppercase text-slate-500 font-bold tracking-wider flex items-center gap-1">
                                      <Clock className="w-2.5 h-2.5" /> Duración
                                    </span>
                                    <div className="text-[11px] font-medium text-slate-300 font-mono">
                                      {msg.parsedEvent.duracion_minutos ? formatDuration(msg.parsedEvent.duracion_minutos) : "60 min"}
                                    </div>
                                  </div>
                                </div>

                                {/* Dynamic Action triggers */}
                                <div className="pt-2 flex flex-col xs:flex-row gap-2 mt-1">
                                  <button
                                    onClick={() => addEventToAgenda(msg.parsedEvent!)}
                                    className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-1.5 px-3 rounded-lg text-[10px] transition duration-150 flex items-center justify-center gap-1"
                                  >
                                    <Bookmark className="w-3.5 h-3.5" />
                                    Registrar en Agenda Local
                                  </button>
                                  
                                  <a
                                    href={getGoogleCalendarLink({
                                      titulo: msg.parsedEvent.titulo || "Evento de @cali",
                                      fecha_inicio: msg.parsedEvent.fecha_inicio || "",
                                      duracion_minutos: msg.parsedEvent.duracion_minutos || 60
                                    })}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold py-1.5 px-3 rounded-lg text-[10px] transition duration-150 border border-slate-700 flex items-center justify-center gap-1 text-center"
                                  >
                                    <CalendarPlus className="w-3.5 h-3.5 text-emerald-400" />
                                    Google Calendar link ↗
                                  </a>
                                </div>
                              </div>

                              {/* Collapsible raw JSON block */}
                              <div className="space-y-1.5">
                                <button
                                  onClick={() => toggleRawJson(msg.id)}
                                  className="text-[10px] text-slate-400 hover:text-slate-200 transition underline flex items-center gap-1 font-mono"
                                >
                                  {rawJsonView[msg.id] ? "Ocultar" : "Mostrar"} respuesta JSON de la IA
                                </button>

                                {rawJsonView[msg.id] && msg.rawJson && (
                                  <motion.pre
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    className="bg-slate-950 rounded-lg p-2.5 font-mono text-[10px] text-emerald-400 overflow-x-auto border border-emerald-500/20 max-h-40"
                                  >
                                    {msg.rawJson}
                                  </motion.pre>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Timestamp bubble */}
                        <div className={`text-[10.1px] text-slate-500 mt-1 uppercase tracking-wider font-mono ${isUser ? "text-right mr-1" : "text-left ml-1"}`}>
                          {msg.timestamp}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}

                {/* Simulated Loading message dot loader */}
                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1 }}
                    className="flex justify-start items-center gap-2"
                  >
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-xs text-emerald-400">
                      🤖
                    </div>
                    <div className="bg-slate-900 border border-slate-800 text-slate-300 p-3.5 rounded-2xl rounded-tl-none flex items-center gap-1.5 shadow">
                      <span className="text-xs italic text-slate-400">@cali está interpretando tu mensaje...</span>
                      <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce delay-75" />
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce delay-150" />
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce delay-300" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div ref={chatEndRef} />
            </div>

            {/* Simulated Keyboard / Form input box */}
            <div className="bg-slate-900 p-3 border-t border-slate-800">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Escribe plan, Ej: Mañana a las 11 reunión..."
                    disabled={isLoading}
                    className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-emerald-500 focus:outline-none p-2.5 rounded-xl text-xs text-slate-100 placeholder-slate-500 pr-10 transition font-sans"
                  />
                  <div className="absolute right-3 top-2.5 text-[10px] text-slate-500 font-mono">
                    {inputValue.length}c
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!inputValue.trim() || isLoading}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-slate-100 rounded-xl p-2.5 transition shrink-0 hover:scale-[1.03] active:scale-[0.98]"
                  title="Enviar mensaje"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Right column - Interactive Hub (Col span 5) */}
        <div className="lg:col-span-5 space-y-5">
          
          {/* Right column Tabs selection toggles */}
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 shadow-md">
            <button
              onClick={() => setRightTab("agenda")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 py-2.5 cursor-pointer ${
                rightTab === "agenda" 
                  ? "bg-emerald-600 text-slate-50 font-bold shadow" 
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
              Simulador
            </button>
            <button
              onClick={() => setRightTab("whatsapp")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 py-2.5 cursor-pointer relative ${
                rightTab === "whatsapp" 
                  ? "bg-emerald-600 text-slate-50 font-bold shadow" 
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              Lanzar Webhook WhatsApp
              {webhookLogs.length > 0 && (
                <span className="absolute -top-1 right-2 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-extrabold text-white animate-pulse">
                  {webhookLogs.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setRightTab("prompt")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 py-2.5 cursor-pointer ${
                rightTab === "prompt" 
                  ? "bg-emerald-600 text-slate-50 font-bold shadow" 
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Settings className="w-3.5 h-3.5 text-emerald-400" />
              System Prompt
            </button>
          </div>

          <AnimatePresence mode="wait">
            {rightTab === "agenda" && (
              <motion.div
                key="agenda-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                {/* Virtual Time Clock Settings */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-md">
                  <h3 className="text-xs font-semibold uppercase text-slate-200 tracking-wider flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-400" />
                    Configurar Reloj Virtual de Simulación
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Cambia la hora ficticia del sistema para probar cómo la IA interpreta temporalidades relativas (cómo "mañana" cambia según qué día sea "hoy").
                  </p>

                  <div className="space-y-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        Fecha y Hora Base (Simulada):
                      </label>
                      <input
                        type="datetime-local"
                        value={virtualTime.toISOString().slice(0, 16)}
                        onChange={(e) => {
                          if (e.target.value) {
                            setVirtualTime(new Date(e.target.value));
                          }
                        }}
                        className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 p-2 rounded-lg text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    {/* Offset fast controls */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        onClick={() => adjustVirtualTime("1-day")}
                        className="py-1 px-2.5 bg-slate-800 hover:bg-slate-750 border border-slate-700/50 rounded-lg text-[10.5px] font-medium text-slate-300 transition"
                      >
                        +1 Día
                      </button>
                      <button
                        onClick={() => adjustVirtualTime("1-week")}
                        className="py-1 px-2.5 bg-slate-800 hover:bg-slate-750 border border-slate-700/50 rounded-lg text-[10.5px] font-medium text-slate-300 transition"
                      >
                        +1 Semana
                      </button>
                      <button
                        onClick={() => adjustVirtualTime("reset")}
                        className="py-1 px-2.5 bg-slate-800 hover:bg-slate-750 hover:border-emerald-500/30 border border-slate-700/50 rounded-lg text-[10.5px] font-medium text-emerald-400 transition"
                      >
                        Restaurar
                      </button>
                    </div>
                  </div>
                </div>

                {/* Agenda Local (Saved list from Cali interactions) */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4 shadow-md">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase text-slate-200 tracking-wider flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-emerald-400" />
                      Mi Calendario Simulado ({agenda.length})
                    </h3>
                    {agenda.length > 0 && (
                      <button
                        onClick={() => {
                          setAgenda([]);
                          triggerToast("Agenda simulada vaciada", "info");
                        }}
                        className="text-[9px] uppercase tracking-wider text-red-400 hover:text-red-300 transition cursor-pointer"
                      >
                        Vaciar
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar pr-1">
                    <AnimatePresence initial={false}>
                      {agenda.length === 0 ? (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="py-8 text-center bg-slate-950/40 rounded-xl border border-dashed border-slate-800 text-slate-500 px-4 space-y-1"
                        >
                          <Calendar className="w-6 h-6 mx-auto opacity-30 text-slate-400" />
                          <p className="text-xs font-medium text-slate-400">Sin eventos en la agenda local</p>
                          <p className="text-[10px] text-slate-500 leading-relaxed">
                            Agrega eventos desde un recibo de chat parseado por @cali.
                          </p>
                        </motion.div>
                      ) : (
                        agenda.map((item) => (
                          <motion.div
                            key={item.id}
                            initial={{ opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -10 }}
                            className="p-3 bg-slate-950/80 rounded-xl border border-slate-800/80 hover:border-slate-800 transition flex items-center justify-between gap-2.5 group"
                          >
                            <div className="space-y-1 flex-1 min-w-0">
                              <h4 className="font-semibold text-slate-200 text-xs truncate group-hover:text-emerald-400 transition-colors">
                                {item.titulo}
                              </h4>
                              <div className="flex flex-col gap-0.5 text-[10px] text-slate-400 font-mono">
                                <span>{formatEventDate(item.fecha_inicio)}</span>
                                <span className="text-[9.5px] text-slate-500">Duración: {formatDuration(item.duracion_minutos)}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={getGoogleCalendarLink(item)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir plantilla en Google Calendar"
                                className="p-1 px-2 bg-slate-900 border border-slate-800 hover:border-emerald-500/20 text-slate-400 hover:text-emerald-400 rounded transition flex items-center gap-1 text-[9.5px]"
                              >
                                GCal ↗
                              </a>
                              <button
                                onClick={() => removeEventFromAgenda(item.id, item.titulo)}
                                className="p-1 bg-slate-900 border border-slate-800 hover:bg-red-950 border-slate-800 hover:border-red-500/20 text-slate-500 hover:text-red-400 rounded transition cursor-pointer"
                                title="Eliminar de mi agenda"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </motion.div>
                        ))
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            )}

            {rightTab === "whatsapp" && (
              <motion.div
                key="whatsapp-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                {/* Real WhatsApp Webhook Address Link Widget */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="text-[9.5px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Tu Webhook en Vivo para WhatsApp / Make
                    </span>
                    <span className="text-[9px] bg-emerald-500/10 text-emerald-400 px-2 py-0.2 rounded border border-emerald-400/20 font-bold font-mono">
                      Listo
                    </span>
                  </div>

                  <h3 className="font-bold text-white text-xs">Punto de enlace Webhook de @cali</h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Copia esta URL y configúrala como destinatario webhook en tu bot de WhatsApp, Twilio, o tu automatizador de No-Code favorito (como <strong>Make.com</strong> o <strong>Zapier</strong>).
                  </p>

                  <div className="flex items-center gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-850">
                    <input
                      type="text"
                      readOnly
                      value={getWebhookEndpointUrl()}
                      className="bg-transparent text-[10.5px] font-mono text-emerald-400 truncate flex-1 focus:outline-none select-all"
                    />
                    <button
                      onClick={copyWebhookUrlToClipboard}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition border border-slate-700/60"
                    >
                      {copiedWebhook ? <Check className="w-3 h-3 text-emerald-400" /> : <Clipboard className="w-3 h-3" />}
                      <span>{copiedWebhook ? "Copiado" : "Copiar"}</span>
                    </button>
                  </div>

                  {/* Step by step guides */}
                  <div className="bg-slate-950 rounded-xl p-3 border border-slate-850 text-[11px] space-y-2.5 text-slate-400">
                    <div className="font-semibold text-slate-200 text-xs flex items-center gap-1.5 border-b border-slate-800/60 pb-1.5">
                      <HelpCircle className="w-4 h-4 text-emerald-400" /> ¿Cómo conectar con WhatsApp real?
                    </div>

                    <div className="space-y-2">
                      <p>
                        <strong>Opción A: Automatizador Make (Recomendado)</strong><br />
                        1. Crea un escenario en <span className="text-slate-300">Make.com</span> triggered por WhatsApp (Meta, Twilio, Baileys o Evolution API).<br />
                        2. Añade un módulo <strong>HTTP (Make an API Call)</strong>.<br />
                        3. Pon URL: <code>{getWebhookEndpointUrl()}</code>, Method: <code>POST</code>.<br />
                        4. Envía un JSON con el mensaje en el body: <code>{"{\"message\": \"el mensaje de whatsapp\", \"sender\": \"Juan\"}"}</code>.<br />
                        5. Agrega un módulo para añadirlo directo a tu Google Calendar gracias al JSON procesado por Gemini que te regresará el webhook! 🚀
                      </p>

                      <p>
                        <strong>Opción B: Webhook directo de Meta (WhatsApp Cloud API)</strong><br />
                        1. En la Meta Developer Console, añade tu Webhook URL: <code>{getWebhookEndpointUrl()}</code>.<br />
                        2. Define cualquier Token de verificación (nuestro servidor lo acepta autoverificando).<br />
                        3. Suscríbete al campo del webhook de <code>messages</code>. ¡Recibirás los mensajes directamente!
                      </p>
                    </div>
                  </div>
                </div>

                {/* HTTP Request traffic monitor real-time list */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 shadow-md">
                  <div className="flex items-center justify-between border-b border-slate-800 fb-2 pb-2">
                    <div className="flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-xs font-semibold uppercase text-slate-200 tracking-wider">
                        Tráfico en Vivo del Webhook
                      </h3>
                    </div>
                    {webhookLogs.length > 0 && (
                      <button
                        onClick={clearWebhookLogsOnBackend}
                        className="text-[9.5px] uppercase tracking-wider text-rose-400 hover:text-rose-300 transition cursor-pointer"
                      >
                        Limpiar monitor
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Aquí aparecerán en tiempo real los mensajes que envíes desde tu teléfono de WhatsApp real o tus pruebas HTTP.
                  </p>

                  <div className="space-y-2.5 max-h-[250px] overflow-y-auto custom-scrollbar pr-1">
                    <AnimatePresence initial={false}>
                      {webhookLogs.length === 0 ? (
                        <div className="py-8 text-center bg-slate-950/40 rounded-xl border border-dashed border-slate-800 text-slate-500 px-4 space-y-1.5">
                          <div className="animate-pulse flex flex-col items-center">
                            <span className="inline-block w-2.5 h-2.5 bg-emerald-500 rounded-full mb-1" />
                            <span className="text-xs font-medium text-slate-400">Escuchando tráfico de WhatsApp</span>
                          </div>
                          <p className="text-[10px] text-slate-500 leading-relaxed max-w-xs mx-auto">
                            Usa la URL de arriba para enviarnos tus requests. Los datos procesados se verán aquí de inmediato.
                          </p>
                        </div>
                      ) : (
                        webhookLogs.map((log) => (
                          <motion.div
                            key={log.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="bg-slate-950/80 rounded-xl p-3 border border-slate-850 space-y-2 relative"
                          >
                            <div className="flex items-center justify-between text-[10px] text-slate-500">
                              <span className="font-bold text-slate-400 font-mono flex items-center gap-1">
                                <Plus className="w-3 h-3 text-emerald-500" /> POST
                              </span>
                              <span>{log.timestamp}</span>
                            </div>

                            <div className="text-[11.5px] leading-snug">
                              <span className="text-emerald-400 font-semibold">{log.sender}</span>
                              <p className="text-xs italic text-slate-300 font-mono mt-1 bg-slate-900/60 p-1.5 rounded">
                                "{log.incomingText}"
                              </p>
                            </div>

                            {/* Output parser preview */}
                            <div className="bg-slate-900 rounded-lg p-2 border border-slate-800 space-y-1.5 text-[10.5px]">
                              {log.parsedEvent?.error ? (
                                <div className="text-red-400">
                                  <strong>⚠️ Error:</strong> {log.parsedEvent.error}
                                </div>
                              ) : (
                                <>
                                  <div className="text-emerald-400 font-bold truncate">✓ {log.parsedEvent?.titulo}</div>
                                  <div className="text-slate-400 font-mono text-[9px] flex items-center justify-between">
                                    <span>{log.parsedEvent?.fecha_inicio ? formatEventDate(log.parsedEvent.fecha_inicio) : "Sin fecha"}</span>
                                    <span className="text-slate-500">({log.parsedEvent?.duracion_minutos || 60}m)</span>
                                  </div>
                                  
                                  <button
                                    onClick={() => addEventToAgenda(log.parsedEvent)}
                                    className="w-full mt-1.5 bg-emerald-500/10 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/25 transition py-1 text-[9.5px] font-bold text-emerald-300 rounded flex items-center justify-center gap-1 cursor-pointer"
                                  >
                                    <Bookmark className="w-3 h-3" />
                                    Importar a mi Agenda Simulada
                                  </button>
                                </>
                              )}
                            </div>
                          </motion.div>
                        ))
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            )}

            {rightTab === "prompt" && (
              <motion.div
                key="prompt-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                {/* System instructions reference display box */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-md">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase text-slate-200 tracking-wider flex items-center gap-2">
                      <Settings className="w-4 h-4 text-emerald-400" />
                      Instrucciones del Sistema para la IA
                    </h3>
                    <button
                      onClick={copyToClipboard}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-slate-200 transition border border-slate-700/60 cursor-pointer"
                      title="Copiar prompt completo para Google AI Studio"
                    >
                      {copied ? <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" /> : <Clipboard className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Este bloque contiene exactamente el prompt del sistema que cargamos en nuestro backend Express y que debes pegar en el panel de **System Instructions** dentro de Google AI Studio:
                  </p>

                  <div className="relative">
                    <textarea
                      readOnly
                      value={SYSTEM_INSTRUCTIONS_SPANISH}
                      className="w-full h-40 bg-slate-950 border border-slate-800 p-2.5 rounded-lg text-[10px] font-mono text-slate-400 focus:outline-none select-all custom-scrollbar shrink-0"
                    />
                    <span className="absolute bottom-2.5 right-2 text-[9px] bg-slate-900 py-0.5 px-2 rounded border border-slate-800 font-sans text-slate-500">
                      Solo lectura
                    </span>
                  </div>

                  <div className="bg-slate-950 flex p-3 rounded-lg border border-slate-800 gap-2.5 items-start">
                    <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="text-[9.5px] text-slate-400 leading-relaxed">
                      <strong>Configuración Óptima en AI Studio:</strong><br />
                      • Modelo: <code className="text-emerald-400 font-mono">Gemini 1.5/3.5 Flash</code><br />
                      • Temperatura: <code className="text-emerald-400 font-mono">0.1</code> o <code className="text-emerald-400 font-mono">0</code><br />
                      • Tipo de Salida: <code className="text-emerald-400 font-mono">JSON</code>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      </main>

      {/* Footer copyright */}
      <footer className="border-t border-slate-800 bg-slate-950/60 py-5 text-center text-xs text-slate-500 mt-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            @cali Playground & Simulador — Desarrollado con 💚 y Gemini en Google AI Studio.
          </p>
          <div className="flex gap-4">
            <span className="text-slate-600">Simulador Local</span>
            <span className="text-emerald-500 font-mono">2026-05-29</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
