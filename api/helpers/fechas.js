export const aMinutos = (hora) => {
  const [horas, minutos] = hora.split(":").map(Number);
  return horas * 60 + minutos;
};

export const aHora = (minutos) => {
  const horas = Math.floor(minutos / 60);
  const mins = minutos % 60;
  return `${horas.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
};

export const ahoraColombia = () => {
  const formato = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const partes = formato.formatToParts(new Date());

  const { year, month, day, hour, minute } = Object.fromEntries(
    partes.map(({ type, value }) => [type, value]),
  );

  return {
    fecha: `${year}-${month}-${day}`,
    minutos: Number(hour) * 60 + Number(minute),
  };
};

export const sePisan = (a, b) => a.inicio < b.fin && b.inicio < a.fin;
