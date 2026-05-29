export const SYSTEM_INSTRUCTIONS_SPANISH = `Eres el motor de procesamiento de lenguaje natural de @cali, un bot de WhatsApp diseñado para agendar eventos en Google Calendar a partir de mensajes en grupos de amigos o trabajo.
Tu única tarea es analizar el texto libre que te proporciona el usuario y extraer los detalles del evento.
REGLAS CRÍTICAS DE FUNCIONAMIENTO:
1. El usuario siempre te proporcionará la "Fecha y hora actual del sistema" al principio de su mensaje para que tengas contexto de qué día es hoy. Úsala como referencia absoluta para calcular términos relativos como "mañana", "el próximo martes", "este viernes" o "ayer".
2. Debes responder ESTRICTAMENTE con un objeto JSON. No incluyas texto antes ni después. No uses bloques de código markdown (como \`\`\`json ... \`\`\$). Solo devuelve las llaves { } y su contenido.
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
}`;

export const QUICK_SUGGESTIONS = [
  {
    label: "📅 Evento estándar",
    text: "mañana a las 12 en sony",
    description: "Referencia relativa fácil de resolver."
  },
  {
    label: "📝 Examen de Redes",
    text: "examen de redes el próximo martes a las 4 de la tarde",
    description: "Calcula fechas relativas más complejas."
  },
  {
    label: "🍽️ Cena hoy",
    text: "cena con mi jefa hoy a las 8pm",
    description: "Compara con la hora del sistema actual."
  },
  {
    label: "👔 Reunión de 2 horas",
    text: "reunión con marketing este viernes a las 10:30 de la mañana de 2 horas",
    description: "Prueba duración extendida."
  },
  {
    label: "💬 Charla incoherente",
    text: "hola che, al final qué comemos hoy? me da paja cocinar",
    description: "Prueba manejo de errores y descarte de chats."
  }
];

export const INITIAL_CHAT_MESSAGES = [
  {
    id: "system-init-1",
    sender: "system" as const,
    text: "🤖 Bienvenido al simulador de @cali. Configura tu fecha virtual y envía un mensaje para probar la extracción inteligente de Google Calendar.",
    timestamp: "11:33"
  },
  {
    id: "bot-init-1",
    sender: "bot" as const,
    text: "¡Hola! Soy @cali 📅. Estoy listo en tu grupo de WhatsApp para agendar todo. Escribe cualquier mensaje para agendar (ej. 'reunión con Juan mañana a las 3 de la tarde') y extraeré el evento en formato JSON instantáneamente.",
    timestamp: "11:33"
  }
];

export const DEMO_PRESETS_AGENDA = [
  {
    id: "demo-1",
    titulo: "Reunión de Sincronización @cali",
    fecha_inicio: "2026-05-29T15:00:00",
    duracion_minutos: 45,
    addedAt: "2026-05-29T11:33:43Z"
  },
  {
    id: "demo-2",
    titulo: "Cena de Cumpleaños Lucas",
    fecha_inicio: "2026-05-31T21:30:00",
    duracion_minutos: 120,
    addedAt: "2026-05-29T11:33:43Z"
  }
];
