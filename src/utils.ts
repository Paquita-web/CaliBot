export function formatEventDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    };
    // Format to Spanish as requested by prompt style
    return new Intl.DateTimeFormat('es-ES', options).format(d);
  } catch (e) {
    return dateStr;
  }
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) {
    return hrs === 1 ? '1 hora' : `${hrs} horas`;
  }
  return `${hrs} ${hrs === 1 ? 'hora' : 'horas'} y ${mins} min`;
}

export function getGoogleCalendarLink(event: { titulo: string; fecha_inicio: string; duracion_minutos: number }): string {
  try {
    const start = new Date(event.fecha_inicio);
    if (isNaN(start.getTime())) return "#";
    const end = new Date(start.getTime() + event.duracion_minutos * 60 * 1000);
    
    const formatGCalDate = (date: Date) => {
      // Formats to YYYYMMDDTHHmmssZ
      return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    };
    
    const dates = `${formatGCalDate(start)}/${formatGCalDate(end)}`;
    const text = encodeURIComponent(event.titulo);
    const details = encodeURIComponent(`Agendado automáticamente por @cali WhatsApp Bot Playroom.\nFecha de inicio original: ${event.fecha_inicio}`);
    
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${dates}&details=${details}`;
  } catch (e) {
    return "#";
  }
}

export function formatSystemDateToSpanish(date: Date): string {
  try {
    const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const months = [
      "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
      "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];
    
    const dayName = days[date.getDay()];
    const dayNum = date.getDate();
    const monthName = months[date.getMonth()];
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    return `${dayName} ${dayNum} de ${monthName.toLowerCase()} de ${year}, ${hours}:${minutes}`;
  } catch (e) {
    return date.toISOString();
  }
}
