// Sedes de prueba, cada una con sus canchas.
// emailAdmin NO es una columna: el seeder lo usa para buscar al dueño y poner su usuarioId.
// La clave "canchas" coincide con el nombre del modelo Cancha, así que sirve
// directamente con Sede.create(sede, { include: [Cancha] }).
// Las canchas sin "activa" quedan en true (valor por defecto del modelo).
const ADMIN = "admin@reservaya.test";
const ADMIN2 = "admin2@reservaya.test";

const sedes = [
  // ── Medellín ─────────────────────────────────────────────────────
  {
    nombre: "Complejo Deportivo El Poblado",
    direccion: "Calle 10 # 43D-25",
    ciudad: "Medellín",
    telefono: "6044441201",
    horaApertura: "06:00",
    horaCierre: "23:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Cancha 1", deporte: "futbol5", superficie: "Césped sintético", precioHora: 120000 },
      { nombre: "Cancha 2", deporte: "futbol5", superficie: "Césped sintético", precioHora: 120000 },
      { nombre: "Cancha 3", deporte: "futbol7", superficie: "Césped sintético", precioHora: 180000 },
      { nombre: "Pádel 1", deporte: "padel", superficie: "Césped sintético", precioHora: 90000 },
    ],
  },
  {
    nombre: "Laureles Fútbol Club",
    direccion: "Circular 4 # 73-40",
    ciudad: "Medellín",
    telefono: "3104562301",
    horaApertura: "07:00",
    horaCierre: "22:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "La Bombonera", deporte: "futbol5", superficie: "Césped sintético", precioHora: 95000 },
      { nombre: "El Campín", deporte: "futbol5", superficie: "Césped sintético", precioHora: 95000 },
    ],
  },
  {
    nombre: "Raqueta Envigado",
    direccion: "Carrera 43A # 38 Sur-15",
    ciudad: "Medellín",
    telefono: "6043320478",
    horaApertura: "06:00",
    horaCierre: "21:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Tenis Central", deporte: "tenis", superficie: "Arcilla", precioHora: 70000 },
      { nombre: "Tenis 2", deporte: "tenis", superficie: "Cemento", precioHora: 55000 },
      { nombre: "Pádel Cristal", deporte: "padel", superficie: "Césped sintético", precioHora: 85000 },
    ],
  },
  {
    nombre: "Coliseo Belén",
    direccion: "Carrera 76 # 30A-12",
    ciudad: "Medellín",
    telefono: "3017789045",
    horaApertura: "08:00",
    horaCierre: "22:00",
    emailAdmin: ADMIN,
    canchas: [{ nombre: "Coliseo", deporte: "baloncesto", superficie: "Madera", precioHora: 80000 }],
  },
  {
    // Sin canchas activas: el catálogo público NO debe mostrarla.
    nombre: "Cancha La 70 (en remodelación)",
    direccion: "Carrera 70 # 44-60",
    ciudad: "Medellín",
    telefono: "3205551287",
    horaApertura: "08:00",
    horaCierre: "20:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Cancha A", deporte: "futbol5", superficie: "Césped sintético", precioHora: 85000, activa: false },
      { nombre: "Cancha B", deporte: "futbol5", superficie: "Césped sintético", precioHora: 85000, activa: false },
    ],
  },

  // ── Bogotá ───────────────────────────────────────────────────────
  {
    nombre: "Sintéticas Usaquén",
    direccion: "Calle 119 # 7-45",
    ciudad: "Bogotá",
    telefono: "6016124580",
    horaApertura: "06:00",
    horaCierre: "23:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Cancha Norte", deporte: "futbol5", superficie: "Césped sintético", precioHora: 130000 },
      { nombre: "Cancha Sur", deporte: "futbol5", superficie: "Césped sintético", precioHora: 130000 },
      { nombre: "Cancha Grande", deporte: "futbol7", superficie: "Césped sintético", precioHora: 200000 },
    ],
  },
  {
    nombre: "Club de Tenis Chapinero",
    direccion: "Carrera 5 # 58-20",
    ciudad: "Bogotá",
    telefono: "6013457812",
    horaApertura: "06:00",
    horaCierre: "20:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Polvo de ladrillo 1", deporte: "tenis", superficie: "Arcilla", precioHora: 75000 },
      { nombre: "Polvo de ladrillo 2", deporte: "tenis", superficie: "Arcilla", precioHora: 75000 },
    ],
  },
  {
    // Sede de admin2: sirve para probar que admin no la ve ni la puede editar.
    nombre: "Pádel Zone Cedritos",
    direccion: "Calle 140 # 11-30",
    ciudad: "Bogotá",
    telefono: "3156643021",
    horaApertura: "07:00",
    horaCierre: "23:00",
    emailAdmin: ADMIN2,
    canchas: [
      { nombre: "Pista 1", deporte: "padel", superficie: "Césped sintético", precioHora: 100000 },
      { nombre: "Pista 2", deporte: "padel", superficie: "Césped sintético", precioHora: 100000 },
      { nombre: "Pista Panorámica", deporte: "padel", superficie: "Césped sintético", precioHora: 130000 },
    ],
  },
  {
    nombre: "Cancha Múltiple Kennedy",
    direccion: "Avenida Primero de Mayo # 72-10",
    ciudad: "Bogotá",
    telefono: null,
    horaApertura: "08:00",
    horaCierre: "21:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Microfútbol", deporte: "futbol5", superficie: "Cemento", precioHora: 60000 },
      { nombre: "Baloncesto", deporte: "baloncesto", superficie: "Cemento", precioHora: 50000 },
    ],
  },
  {
    nombre: "Arena Salitre",
    direccion: "Avenida Calle 26 # 68-50",
    ciudad: "Bogotá",
    telefono: "3009871456",
    horaApertura: "06:00",
    horaCierre: "22:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "F7 Principal", deporte: "futbol7", superficie: "Césped natural", precioHora: 220000 },
      { nombre: "F5 Lateral", deporte: "futbol5", superficie: "Césped sintético", precioHora: 110000 },
      { nombre: "Coliseo Salitre", deporte: "baloncesto", superficie: "Madera", precioHora: 90000 },
      { nombre: "Tenis Salitre", deporte: "tenis", superficie: "Cemento", precioHora: 60000 },
    ],
  },

  // ── Cali ─────────────────────────────────────────────────────────
  {
    nombre: "Granada Sport",
    direccion: "Avenida 9N # 15-30",
    ciudad: "Cali",
    telefono: "6026671204",
    horaApertura: "06:00",
    horaCierre: "23:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Cancha 1", deporte: "futbol5", superficie: "Césped sintético", precioHora: 90000 },
      { nombre: "Cancha 2", deporte: "futbol5", superficie: "Césped sintético", precioHora: 90000 },
      { nombre: "Pádel Granada", deporte: "padel", superficie: "Césped sintético", precioHora: 80000 },
    ],
  },
  {
    nombre: "Polideportivo Ciudad Jardín",
    direccion: "Carrera 105 # 15-80",
    ciudad: "Cali",
    telefono: "3182204567",
    horaApertura: "07:00",
    horaCierre: "21:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Tenis 1", deporte: "tenis", superficie: "Arcilla", precioHora: 65000 },
      { nombre: "Baloncesto Cubierta", deporte: "baloncesto", superficie: "Madera", precioHora: 70000 },
    ],
  },
  {
    nombre: "Fútbol 7 Valle del Lili",
    direccion: "Calle 25 # 98-120",
    ciudad: "Cali",
    telefono: "3125507712",
    horaApertura: "08:00",
    horaCierre: "23:00",
    emailAdmin: ADMIN,
    canchas: [
      { nombre: "Estadio", deporte: "futbol7", superficie: "Césped sintético", precioHora: 160000 },
      { nombre: "Estadio 2", deporte: "futbol7", superficie: "Césped sintético", precioHora: 160000, activa: false },
    ],
  },
  {
    nombre: "La Canchita de San Fernando",
    direccion: "Calle 5 # 34-18",
    ciudad: "Cali",
    telefono: null,
    horaApertura: "09:00",
    horaCierre: "22:00",
    emailAdmin: ADMIN,
    canchas: [{ nombre: "Única", deporte: "futbol5", superficie: "Cemento", precioHora: 55000 }],
  },
];

export default sedes;
