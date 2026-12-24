import 'expo-sqlite/localStorage/install';
import { useEffect, useState, useRef } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, Keyboard, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, useColorScheme, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurTargetView, BlurView } from 'expo-blur';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import MapView, { Marker } from 'react-native-maps';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../supabase';
import MiNegocio from '../../MiNegocio';
import PanelAdmin from '../../PanelAdmin';
import Registro from '../../Registro';
import Recuperar from '../../Recuperar';
import { Calificar, Dueno, Opiniones } from '../../Resenas';
import Galeria from '../../Galeria';
import Reportar from '../../Reportar';
import Reprogramar from '../../Reprogramar';
import DireccionCita from '../../DireccionCita';
import { programarRecordatorios } from '../../Recordatorios';
import { olvidarAvisos, registrarAvisos } from '../../Avisos';
import EliminarCuenta from '../../EliminarCuenta';
import Legal from '../../Legal';
import Accesos from '../../Accesos';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import SelectorUbicacion, { Punto } from '../../SelectorUbicacion';

const grupos = [
  { nombre: 'Salud', color: '#06b6d4', items: 'stethoscope Médicos|tooth-outline Dentistas|baby-face-outline Pediatras|human-pregnant Ginecólogos|heart-pulse Cardiólogos|face-man-outline Dermatólogos|bone Traumatólogos|brain Psicólogos|food-apple Nutriólogos|arm-flex Fisioterapeutas|eye-outline Oftalmólogos|glasses Ópticas|flask-outline Laboratorios|needle Enfermería|pill Farmacias|paw Veterinarios' },
  { nombre: 'Belleza y bienestar', color: '#ec4899', items: 'content-cut Barberías|hair-dryer Salones de belleza|hand-back-right-outline Uñas|spa-outline Estéticas|lipstick Maquillaje|eye Pestañas y cejas|spa Spa y masajes|draw Tatuajes|dumbbell Gimnasios|run Entrenadores|yoga Yoga' },
  { nombre: 'Hogar y reparación', color: '#f97316', items: 'water-pump Plomeros|flash Electricistas|hand-saw Carpinteros|format-paint Pintores|wall Albañiles|anvil Herreros|key-variant Cerrajeros|air-conditioner Aire acondicionado|window-closed-variant Vidrieros|sofa Tapiceros|umbrella Impermeabilización|flower Jardinería|bug Fumigación|broom Limpieza|washing-machine Lavandería|truck Mudanzas|pool Albercas|solar-power Paneles solares' },
  { nombre: 'Autos y motos', color: '#64748b', items: 'wrench Mecánicos|tire Talacheros|car Hojalatería y pintura|car-battery Autoeléctricos|car-wash Lavado de autos|tow-truck Grúas|motorbike Talleres de motos|bicycle Talleres de bicicletas' },
  { nombre: 'Tecnología', color: '#6366f1', items: 'cellphone Reparación de celulares|laptop Computadoras|television Electrodomésticos|cctv Cámaras de seguridad|wifi Internet y redes' },
  { nombre: 'Eventos y creativos', color: '#a855f7', items: 'camera Fotógrafos|video Video|music Música y DJ|silverware-fork-knife Banquetes|cake-variant Repostería|table-chair Renta de mobiliario|balloon Decoración|party-popper Animadores|flower-tulip Florerías|printer Imprentas|palette Diseño gráfico' },
  { nombre: 'Profesionales y más', color: '#0ea5e9', items: 'scale-balance Abogados|calculator Contadores|file-document-outline Gestores|ruler-square Arquitectos|account-hard-hat Ingenieros|home-city Inmobiliarias|book-open-variant Clases particulares|translate Idiomas|baby-bottle-outline Niñeras|human-cane Cuidado de adultos|tshirt-crew Costureras|shoe-formal Zapateros|dog Estética de mascotas' },
];

// Colores para modo claro y modo oscuro
const temas = {
  claro: { fondo: '#eef2f7', tarjeta: '#ffffff', borde: '#e2e8f0', texto: '#0f172a', suave: '#475569', verde: '#0071e3', aviso: '#fef3c7', avisoTexto: '#713f12', rojo: '#b91c1c' },
  oscuro: { fondo: '#0b1120', tarjeta: '#1e293b', borde: '#334155', texto: '#ffffff', suave: '#cbd5e1', verde: '#60a5fa', aviso: '#422006', avisoTexto: '#fef3c7', rojo: '#fca5a5' },
};

const ANTICIPO = 100;
const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaCorta = (d: Date) => `${dias[d.getDay()]} ${d.getDate()} ${meses[d.getMonth()]}`;
const faltanHoras = (d: Date) => (d.getTime() - Date.now()) / 3600000;
const duracionTexto = (min: number) => {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};
const horaTexto = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

const limpiar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const separar = (x: string) => {
  const i = x.indexOf(' ');
  return { icono: x.slice(0, i), nombre: x.slice(i + 1) };
};

// Promedio de estrellas de un negocio
function promedio(r: { estrellas: number }[]) {
  if (!r.length) return 'Nuevo';
  const media = r.reduce((suma, x) => suma + x.estrellas, 0) / r.length;
  return `Calificación ${media.toFixed(1)} de 5 (${r.length})`;
}

// Distancia en línea recta, en kilómetros
function distanciaKm(a: Punto, n: { lat: number | null; lng: number | null }) {
  if (n.lat === null || n.lng === null) return null;
  const rad = Math.PI / 180;
  const x = Math.sin((n.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(n.lat * rad) * Math.sin((n.lng - a.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
const distanciaTexto = (km: number) => (km < 1 ? `${Math.max(1, Math.round(km * 100)) * 10} m` : `${km.toFixed(1)} km`);

// Icono y color según la categoría del negocio
function aspecto(categoria: string) {
  for (const g of grupos) {
    const encontrado = g.items.split('|').map(separar).find(x => x.nombre === categoria);
    if (encontrado) return { icono: encontrado.icono, color: g.color };
  }
  return { icono: 'tools', color: '#475569' };
}

type Negocio = {
  tipo: 'local' | 'casa' | 'domicilio';
  id: number;
  nombre: string;
  categoria: string;
  direccion: string | null;
  foto: string | null;
  horas: number[];
  descansos: number[];
  fotos_negocio: { id: number; url: string }[];
  lat: number | null;
  lng: number | null;
  resenas: { estrellas: number }[];
  servicios: { id: number; nombre: string; precio: number; duracion_min: number }[];
};
type Cita = {
  id: number;
  fecha: string;
  fin: string | null;
  estado: string;
  anticipo: number;
  negocio_id: number;
  servicio_id: number;
  reembolso: number | null;
  negocios: { nombre: string; tipo: string; telefono?: string | null } | null;
  resenas: { estrellas: number; comentario: string | null; comentada_en: string | null; editada: boolean } | null;
  servicios: { nombre: string } | null;
};

// Una cita termina en su hora final; si no la tiene, se calcula una hora
const finDe = (cita: Cita) => (cita.fin ? new Date(cita.fin).getTime() : new Date(cita.fecha).getTime() + 3600000);
const esProxima = (cita: Cita) => cita.estado === 'confirmada' && finDe(cita) > Date.now();
const yaPaso = (cita: Cita) => cita.estado === 'confirmada' && finDe(cita) <= Date.now();

export default function Inicio() {
  const oscuro = useColorScheme() === 'dark';
  const c = oscuro ? temas.oscuro : temas.claro;
  const s = crearEstilos(c);

  const [pantalla, setPantalla] = useState<'inicio' | 'perfil' | 'citas' | 'negocio' | 'cuenta'>('inicio');
  const [sesion, setSesion] = useState<Session | null>(null);
  const [negocios, setNegocios] = useState<Negocio[]>([]);
  const [citas, setCitas] = useState<Cita[]>([]);
  // Evita borrar los recordatorios antes de que carguen las citas
  const [citasListas, setCitasListas] = useState(false);
  const [reportes, setReportes] = useState<{ cita_id: number; respuesta: string | null; visto: boolean }[]>([]);
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [verOpiniones, setVerOpiniones] = useState(false);

  const [ciudad, setCiudad] = useState('Detectando…');
  const [punto, setPunto] = useState<Punto | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [menu, setMenu] = useState(false);
  const [filtro, setFiltro] = useState('');
  const [orden, setOrden] = useState<'cerca' | 'precio' | 'calificacion'>('cerca');
  // Los favoritos se guardan en el teléfono
  const [favoritos, setFavoritos] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem('servi_favoritos') ?? '[]'); } catch { return []; }
  });

  const [soloFavoritos, setSoloFavoritos] = useState(false);

  function alternarFavorito(id: number) {
    const nuevos = favoritos.includes(id) ? favoritos.filter(x => x !== id) : [...favoritos, id];
    setFavoritos(nuevos);
    localStorage.setItem('servi_favoritos', JSON.stringify(nuevos));
  }

  const [negocio, setNegocio] = useState<Negocio | null>(null);
  const [servicio, setServicio] = useState(0);
  const [dia, setDia] = useState(0);
  const [hora, setHora] = useState<number | null>(null);
  const [acepto, setAcepto] = useState(false);
  const [miDireccion, setMiDireccion] = useState('');
  // Cada horario ocupado es [inicio, fin] en milisegundos
  const [ocupadas, setOcupadas] = useState<[number, number][]>([]);

  async function cargarOcupadas(id: number) {
    const { data, error } = await supabase.rpc('horarios_ocupados', { p_negocio: id });
    if (!error) {
      setOcupadas((data as { inicio: string; fin: string }[]).map(x => [new Date(x.inicio).getTime(), new Date(x.fin).getTime()]));
    }
  }

  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [volverA, setVolverA] = useState<'inicio' | 'perfil' | 'negocio'>('inicio');

  const [miNombre, setMiNombre] = useState('');
  const [miTelefono, setMiTelefono] = useState('');
  const [claveActual, setClaveActual] = useState('');
  const [claveNueva, setClaveNueva] = useState('');

  const usuario = sesion?.user.id;
  const margenes = useSafeAreaInsets();
  // Lo que se desenfoca detrás de la barra
  const detrasDeBarra = useRef<View | null>(null);

  // Al tocar un recordatorio se abre "Mis citas"
  const aviso = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (aviso?.notification.request.identifier.startsWith('cita-')) setPantalla('citas');
  }, [aviso]);
  const datosCompletos = !!sesion?.user.user_metadata?.nombre && !!sesion?.user.user_metadata?.telefono;

  const [miNegocioId, setMiNegocioId] = useState<number | null>(null);
  const tieneNegocio = miNegocioId !== null;
  const [porAtender, setPorAtender] = useState(0);
  const [vistaCitas, setVistaCitas] = useState<'proximas' | 'historial' | 'opiniones'>('proximas');
  const [recuperando, setRecuperando] = useState(false);
  // Bienvenida solo la primera vez que se abre la app
  const [bienvenida, setBienvenida] = useState(() => !localStorage.getItem('servi_bienvenida'));

  function cerrarBienvenida(destino: 'inicio' | 'cuenta') {
    localStorage.setItem('servi_bienvenida', '1');
    setPantalla(destino);
    setBienvenida(false);
  }

  // Quien eligió "Tengo un negocio" pasa a registrarlo al iniciar sesión
  useEffect(() => {
    if (usuario && !recuperando && localStorage.getItem('servi_tipo') === 'negocio') {
      localStorage.removeItem('servi_tipo');
      setPantalla('negocio');
    }
  }, [usuario]);

  const [registrando, setRegistrando] = useState(false);
  const [verClave, setVerClave] = useState(false);
  // Al iniciar sesión o crear la cuenta, regresa a donde estaba (por ejemplo, a su reserva)
  useEffect(() => {
    setRegistrando(false);
    if (usuario && !recuperando && volverA !== 'inicio') {
      setPantalla(volverA);
      setVolverA('inicio');
    }
  }, [usuario]);

  useEffect(() => {
    if (pantalla !== 'cuenta') setRecuperando(false);
  }, [pantalla]);

  const [seccion, setSeccion] = useState<'' | 'editar' | 'clave' | 'config'>('');

  // Al salir de Cuenta se cierran los formularios
  useEffect(() => {
    setSeccion('');
    setClaveActual('');
    setClaveNueva('');
  }, [pantalla, usuario]);

  useEffect(() => {
    if (!usuario) {
      setMiNegocioId(null);
      setPorAtender(0);
      return;
    }
    supabase.from('negocios').select('id').eq('dueno', usuario).is('eliminado_en', null).limit(1)
      .then(async ({ data, error }) => {
        if (error) return;
        const id = data[0]?.id ?? null;
        setMiNegocioId(id);
        if (id === null) return setPorAtender(0);
        // Citas que el negocio todavía tiene por atender
        const { count } = await supabase.from('citas').select('id', { count: 'exact', head: true })
          .eq('negocio_id', id).eq('estado', 'confirmada').gt('fin', new Date().toISOString());
        setPorAtender(count ?? 0);
      });
  }, [usuario, pantalla]);

  async function detectar() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setCiudad('Activa tu ubicación');
      const pos = await Location.getCurrentPositionAsync({});
      setPunto({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setCiudad(await nombreDe(pos.coords.latitude, pos.coords.longitude));
    } catch {
      setCiudad('Elegir ubicación');
    }
  }

  // Nombre corto del lugar: "Colonia, Ciudad"
  async function nombreDe(latitude: number, longitude: number) {
    try {
      const [lugar] = await Location.reverseGeocodeAsync({ latitude, longitude });
      const ciudadCorta = lugar?.city?.replace(' de Córdova y Ordóñez', '');
      return [lugar?.district, ciudadCorta].filter(Boolean).join(', ') || 'Ubicación elegida';
    } catch {
      return 'Ubicación elegida';
    }
  }

  async function elegirUbicacion(p: Punto) {
    setEligiendo(false);
    setPunto(p);
    const nombre = await nombreDe(p.lat, p.lng);
    setCiudad(nombre);
    // Se recuerda la ubicación elegida a mano
    localStorage.setItem('servi_ubicacion', JSON.stringify({ ...p, nombre }));
  }

  function cargarUbicacion() {
    try {
      const guardada = JSON.parse(localStorage.getItem('servi_ubicacion') ?? 'null');
      if (guardada) {
        setPunto({ lat: guardada.lat, lng: guardada.lng });
        setCiudad(guardada.nombre);
        return;
      }
    } catch {}
    detectar();
  }

  async function cargarNegocios() {
    setCargando(true);
    const { data, error } = await supabase
      .from('negocios')
      .select('id, nombre, tipo, categoria, direccion, foto, horas, descansos, lat, lng, fotos_negocio(id, url), resenas(estrellas), servicios(id, nombre, precio, duracion_min)')
      .eq('aprobado', true)
      .eq('pausado', false)
      .eq('suspendido', false)
      .is('eliminado_en', null)
      .order('nombre');
    setCargando(false);
    if (error) return setFallo(error.message);
    setFallo('');
    setNegocios(data as unknown as Negocio[]);
  }

  async function cargarReportes() {
    if (!usuario) return setReportes([]);
    const { data, error } = await supabase.rpc('mis_reportes');
    if (!error) setReportes(data ?? []);
  }

  async function avisoVisto(cita: number) {
    const { error } = await supabase.rpc('reporte_visto', { p_cita: cita });
    if (error) return Alert.alert('No se pudo guardar', error.message);
    cargarReportes();
  }

  async function cargarCitas() {
    if (!usuario) return setCitas([]);
    const { data, error } = await supabase
      .from('citas')
      .select('id, negocio_id, servicio_id, fecha, fin, estado, anticipo, reembolso, negocios(nombre, tipo, telefono), servicios(nombre), resenas(estrellas, comentario, comentada_en, editada)')
      .eq('cliente', usuario)
      .eq('manual', false)
      .order('fecha');
    if (error) return Alert.alert('No se pudieron cargar tus citas', error.message);
    setCitas(data as unknown as Cita[]);
    setCitasListas(true);
  }

  useEffect(() => {
    cargarUbicacion();
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((evento, nueva) => {
      setSesion(nueva);
      if (evento === 'SIGNED_OUT') {
        setCitasListas(false);
        programarRecordatorios([]);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Cada vez que se vuelve al inicio se traen los datos más recientes
  useEffect(() => {
    if (pantalla === 'inicio') cargarNegocios();
  }, [pantalla]);

  useEffect(() => {
    if (!usuario) setCitas([]);
    else cargarCitas();
    cargarReportes();
  }, [pantalla, usuario]);

  useEffect(() => {
    setMiNombre(sesion?.user.user_metadata?.nombre ?? '');
    setMiTelefono(sesion?.user.user_metadata?.telefono ?? '');
  }, [usuario]);

  // Recordatorios en el teléfono para las citas próximas
  useEffect(() => {
    if (!citasListas) return;
    // Las ya terminadas sin calificar se incluyen para no cancelar su aviso
    programarRecordatorios(citas.filter(x => esProxima(x) || (yaPaso(x) && !x.resenas))
      .map(x => ({ id: x.id, fecha: x.fecha, fin: x.fin, calificar: !x.resenas, negocio: x.negocios?.nombre ?? 'Tu cita en SERVI' })));
  }, [citas, citasListas]);

  // Registra el teléfono para recibir avisos
  useEffect(() => {
    if (usuario) registrarAvisos();
  }, [usuario]);

  // Botón "atrás" de Android
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (seccion) { setSeccion(''); return true; }
      if (pantalla !== 'inicio') { setPantalla('inicio'); return true; }
      if (menu) { setMenu(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [pantalla, menu, seccion]);

  async function cerrarSesion() {
    const salir = () => supabase.auth.signOut();
    if (await olvidarAvisos()) return salir();
    Alert.alert('Sin conexión con los avisos', 'Si sales ahora, este teléfono podría seguir recibiendo avisos de tu cuenta.', [
      { text: 'Volver', style: 'cancel' },
      { text: 'Salir de todos modos', onPress: salir },
    ]);
  }

  function cerrar(categoria: string) {
    setFiltro(categoria);
    setTexto('');
    setMenu(false);
    Keyboard.dismiss();
  }

  function abrir(n: Negocio) {
    setNegocio(n);
    setServicio(0);
    setDia(0);
    setHora(null);
    setAcepto(false);
    setOcupadas([]);
    cargarOcupadas(n.id);
    setPantalla('perfil');
  }

  // Abre el mismo negocio con el servicio de una cita anterior ya elegido
  function reservarDeNuevo(cita: Cita) {
    const n = negocios.find(x => x.id === cita.negocio_id);
    if (!n) return Alert.alert('No disponible', 'Este negocio no está recibiendo reservas.');
    abrir(n);
    const i = n.servicios.findIndex(x => x.id === cita.servicio_id);
    if (i >= 0) setServicio(i);
  }

  const proximos = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });

  const fechaElegida = () => {
    const d = new Date(proximos[dia]);
    d.setHours(hora ?? 0, 0, 0, 0);
    return d;
  };

  function irAEntrar(regresarA: 'inicio' | 'perfil' | 'negocio') {
    setVolverA(regresarA);
    setPantalla('cuenta');
  }

  async function reservar() {
    if (!usuario || !datosCompletos) return irAEntrar('perfil');
    if (!negocio || hora === null) return;
    if (negocio.tipo === 'domicilio' && miDireccion.trim().length < 10) {
      return Alert.alert('Falta tu dirección', 'Escribe calle, número, colonia y referencias.');
    }
    setOcupado(true);
    const { data: citaId, error } = await supabase.rpc('reservar', {
      p_servicio: negocio.servicios[servicio].id,
      p_fecha: fechaElegida().toISOString(),
    });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo reservar', error.message);
    if (negocio.tipo === 'domicilio') {
      const envio = await supabase.rpc('guardar_direccion', { p_cita: citaId, p_direccion: miDireccion.trim() });
      if (envio.error) Alert.alert('Falta tu dirección', 'Agrégala en Mis citas.');
    }
    setHora(null);
    setAcepto(false);
    cargarOcupadas(negocio.id);
    setVistaCitas('proximas');
    setPantalla('citas');
    Alert.alert('¡Cita apartada!', `${negocio.nombre}\n${fechaCorta(fechaElegida())} a las ${hora}:00`);
  }

  function cancelar(cita: Cita) {
    const aTiempo = faltanHoras(new Date(cita.fecha)) >= 24;
    Alert.alert('¿Cancelar cita?', aTiempo ? `Recibirás $${cita.anticipo * 0.9}.` : 'Faltan menos de 24 horas: no hay reembolso.', [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Cancelar cita', style: 'destructive',
        onPress: async () => {
          const { data, error } = await supabase.rpc('cancelar_cita', { p_cita: cita.id });
          if (error) return Alert.alert('No se pudo cancelar', error.message);
          Alert.alert('Cita cancelada', `Reembolso (simulado): $${Number(data)}`);
          cargarCitas();
        },
      },
    ]);
  }

  // Abre el menú del teléfono para enviar el negocio por WhatsApp u otra app
  function compartir(n: Negocio) {
    const lineas = [
      `${n.nombre} · ${n.categoria}`,
      n.servicios.length ? `Desde $${Math.min(...n.servicios.map(x => x.precio))} MXN` : '',
      n.tipo === 'domicilio' ? 'Va a tu domicilio' : n.direccion ?? '',
      'Búscalo en la app SERVI.',
    ];
    Share.share({ message: lineas.filter(Boolean).join('\n') }).catch(() => Alert.alert('No se pudo compartir'));
  }

  function comoLlegar(n: Negocio) {
    const destino = n.lat !== null && n.lng !== null ? `${n.lat},${n.lng}` : `${n.direccion}, ${n.nombre}`;
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destino)}`);
  }

  async function cambiarClave() {
    const email = sesion?.user.email;
    if (!email) return;
    if (!claveActual || claveNueva.length < 8) {
      return Alert.alert('Revisa', 'Escribe tu contraseña actual y una nueva de al menos 8 caracteres.');
    }
    setOcupado(true);
    const prueba = await supabase.auth.signInWithPassword({ email, password: claveActual });
    if (prueba.error) {
      setOcupado(false);
      return Alert.alert('No se pudo cambiar', 'La contraseña actual no es correcta.');
    }
    const { error } = await supabase.auth.updateUser({ password: claveNueva });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo cambiar', error.message);
    setClaveActual('');
    setClaveNueva('');
    Keyboard.dismiss();
    setSeccion('');
    Alert.alert('Listo', 'Tu contraseña se cambió.');
  }

  async function cambiarAvatar() {
    if (!usuario) return;
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (resultado.canceled) return;

    setOcupado(true);
    try {
      const imagen = resultado.assets[0];
      if (!imagen.base64) throw new Error('No se pudo leer la imagen.');
      const bytes = Uint8Array.from(atob(imagen.base64), x => x.charCodeAt(0));
      const tipo = imagen.mimeType ?? 'image/jpeg';
      const ruta = `${usuario}/perfil-${Date.now()}.${tipo.split('/')[1]}`;

      const subida = await supabase.storage.from('fotos').upload(ruta, bytes.buffer, { contentType: tipo });
      if (subida.error) throw subida.error;

      const avatar = supabase.storage.from('fotos').getPublicUrl(ruta).data.publicUrl;
      const { error } = await supabase.auth.updateUser({ data: { avatar } });
      if (error) throw error;
    } catch (e: any) {
      Alert.alert('No se pudo subir la foto', e.message);
    } finally {
      setOcupado(false);
    }
  }

  async function guardarDatos() {
    if (!miNombre.trim() || miTelefono.replace(/\D/g, '').length < 10) {
      return Alert.alert('Faltan datos', 'Escribe tu nombre y un teléfono de 10 dígitos.');
    }
    setOcupado(true);
    const { error } = await supabase.auth.updateUser({
      data: { nombre: miNombre.trim(), telefono: miTelefono.trim() },
    });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    Keyboard.dismiss();
    setSeccion('');
    if (volverA === 'perfil') {
      setPantalla('perfil');
      setVolverA('inicio');
    } else {
      Alert.alert('Listo', 'Tus datos se guardaron.');
    }
  }

  async function entrar(crearCuenta: boolean) {
    if (!correo.includes('@') || clave.length < 6) {
      return Alert.alert('Revisa tus datos', 'Escribe tu correo y una contraseña de al menos 6 caracteres.');
    }
    setOcupado(true);
    const datos = { email: correo.trim(), password: clave };
    const { data, error } = crearCuenta
      ? await supabase.auth.signUp(datos)
      : await supabase.auth.signInWithPassword(datos);
    setOcupado(false);
    if (error) {
      const mensaje = error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message;
      return Alert.alert('No se pudo continuar', mensaje);
    }
    if (!data.session) return Alert.alert('Revisa tu correo', 'Confirma tu cuenta y después inicia sesión.');
    setClave('');
    Keyboard.dismiss();
    setPantalla(volverA);
    setVolverA('inicio');
  }

  // Tarjeta de un negocio, igual en el inicio y en la búsqueda
  function tarjetaNegocio(n: Negocio, alTocar: () => void) {
    const a = aspecto(n.categoria);
    const km = punto ? distanciaKm(punto, n) : null;
    const promedio = n.resenas.length ? (n.resenas.reduce((suma, x) => suma + x.estrellas, 0) / n.resenas.length).toFixed(1) : null;
    const etiqueta = n.tipo === 'domicilio' ? 'A domicilio' : n.tipo === 'casa' ? 'Independiente' : !promedio ? 'Nuevo' : null;
    return (
      <Pressable key={n.id} style={({ pressed }) => [s.negocio, pressed && { transform: [{ scale: 0.97 }] }]} onPress={alTocar}>
        <View>
          {n.foto ? (
            <Image source={{ uri: n.foto }} style={s.portada2} />
          ) : (
            <View style={[s.portada2, { alignItems: 'center', justifyContent: 'center', backgroundColor: a.color }]}>
              <MaterialCommunityIcons name={a.icono as any} size={48} color="#fff" />
            </View>
          )}
          {!!etiqueta && (
            <View style={{ position: 'absolute', left: 0, top: 10, backgroundColor: '#0a84ff', paddingHorizontal: 9, paddingVertical: 4, borderTopRightRadius: 10, borderBottomRightRadius: 10 }}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{etiqueta}</Text>
            </View>
          )}
        </View>
        <View style={{ padding: 10, gap: 3 }}>
          <Text style={{ color: c.texto, fontSize: 15, fontWeight: '800' }} numberOfLines={1}>{n.nombre}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="star" size={13} color="#f59e0b" />
            <Text style={{ color: c.suave, fontSize: 12, flex: 1 }} numberOfLines={1}>
              {promedio ? `${promedio} (${n.resenas.length})` : 'Nuevo'}{km !== null && ` · ${distanciaTexto(km)}`}
            </Text>
          </View>
          {n.servicios.length > 0 && (() => {
            // El servicio más barato, con lo que dura
            const barato = [...n.servicios].sort((x, y) => x.precio - y.precio)[0];
            return (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <MaterialCommunityIcons name={a.icono as any} size={14} color={c.verde} />
                <Text style={{ color: c.verde, fontSize: 13, fontWeight: '800', flex: 1 }} numberOfLines={1}>
                  ${barato.precio} MXN<Text style={{ color: c.suave, fontWeight: '500' }}> · {duracionTexto(barato.duracion_min)}</Text>
                </Text>
              </View>
            );
          })()}
        </View>
      </Pressable>
    );
  }

  const proximas = citas.filter(esProxima);
  // Canceladas y atendidas, la más reciente primero
  const historial = citas.filter(x => !esProxima(x)).reverse();
  const atendidas = citas.filter(yaPaso).reverse();
  const porCalificar = atendidas.filter(x => !x.resenas);
  const calificadas = atendidas.filter(x => x.resenas);

  // Respuestas de SERVI que el cliente todavía no ha leído
  const avisos = reportes.filter(x => x.respuesta && !x.visto);

  function tarjetaCita(cita: Cita) {
    const fecha = new Date(cita.fecha);
    const proxima = esProxima(cita);
    const enCurso = proxima && faltanHoras(fecha) <= 0;
    return (
      <View key={cita.id} style={[s.tarjeta, s.info]}>
        <Text style={s.nombre}>{cita.negocios?.nombre ?? 'Negocio no disponible'}</Text>
        <Text style={s.gris}>{cita.servicios?.nombre} · {fechaCorta(fecha)}, {horaTexto(fecha)}</Text>
        <Text style={s.verde}>
          {cita.estado !== 'confirmada' ? `Cancelada. Reembolso: $${Number(cita.reembolso)}`
            : enCurso ? 'En curso'
            : proxima ? 'Confirmada (pago simulado)' : 'Terminada'}
        </Text>
        {proxima && !!cita.negocios?.telefono && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([['logo-whatsapp', 'WhatsApp', `https://wa.me/52${cita.negocios.telefono.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Hola, tengo una cita el ${fechaCorta(fecha)} a las ${horaTexto(fecha)}.`)}`],
              ['call-outline', 'Llamar', `tel:${cita.negocios.telefono.replace(/\D/g, '')}`]] as const).map(([icono, titulo, enlace]) => (
              <Pressable key={titulo} style={[s.chip, { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }]}
                onPress={() => Linking.openURL(enlace).catch(() => Alert.alert('No se pudo abrir', `Teléfono del negocio: ${cita.negocios?.telefono}`))}>
                <Ionicons name={icono} size={20} color={c.verde} />
                <Text style={s.verde}>{titulo}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {proxima && faltanHoras(fecha) >= 24 && !!cita.negocios && !!cita.fin && (
          <Reprogramar s={s} c={c} cita={cita.id} negocio={cita.negocio_id} fecha={cita.fecha} fin={cita.fin} onListo={cargarCitas} />
        )}
        {proxima && !enCurso && (
          <Pressable style={s.cancelar} onPress={() => cancelar(cita)}>
            <Text style={s.textoCancelar}>Cancelar cita</Text>
          </Pressable>
        )}
        {proxima && !!cita.negocios && cita.negocios.tipo !== 'local' && <DireccionCita s={s} cita={cita.id} tipo={cita.negocios.tipo} esCliente />}
        {!proxima && (
          <Pressable style={s.boton} onPress={() => reservarDeNuevo(cita)}>
            <Text style={s.textoBoton}>Reservar de nuevo</Text>
          </Pressable>
        )}
        <Reportar s={s} cita={cita.id} reporte={reportes.find(x => x.cita_id === cita.id)} onEnviado={cargarReportes} />
      </View>
    );
  }

  function tarjetaOpinion(cita: Cita) {
    return (
      <View key={cita.id} style={[s.tarjeta, s.info]}>
        <Text style={s.nombre}>{cita.negocios?.nombre ?? 'Negocio no disponible'}</Text>
        <Text style={s.gris}>{cita.servicios?.nombre} · {fechaCorta(new Date(cita.fecha))}</Text>
        <Calificar s={s} cita={cita.id} fecha={cita.fecha} actual={cita.resenas} onListo={() => { cargarCitas(); cargarNegocios(); }} />
      </View>
    );
  }

  // Los más cercanos primero; los que no tienen ubicación quedan al final, por nombre
  const porCercania = (a: Negocio, b: Negocio) => {
    if (!punto) return 0;
    const da = distanciaKm(punto, a) ?? Number.MAX_VALUE;
    const db = distanciaKm(punto, b) ?? Number.MAX_VALUE;
    return da - db;
  };
  const precioMin = (n: Negocio) => n.servicios.length ? Math.min(...n.servicios.map(x => x.precio)) : Number.MAX_VALUE;
  const media = (n: Negocio) => n.resenas.length ? n.resenas.reduce((t, x) => t + x.estrellas, 0) / n.resenas.length : 0;
  const lista = negocios
    .filter(n => !filtro || n.categoria === filtro)
    .filter(n => !soloFavoritos || favoritos.includes(n.id))
    .sort(orden === 'precio' ? (a, b) => precioMin(a) - precioMin(b)
      : orden === 'calificacion' ? (a, b) => media(b) - media(a)
      : porCercania)
    // Los favoritos salen primero
    .sort((a, b) => Number(favoritos.includes(b.id)) - Number(favoritos.includes(a.id)));
  // Duración del servicio elegido y horas de inicio donde cabe completo
  const minutos = negocio?.servicios[servicio]?.duracion_min ?? 60;
  const cabe = (h: number) =>
    Array.from({ length: Math.ceil(minutos / 60) }, (_, i) => h + i).every(x => negocio?.horas.includes(x));
  const pronto = hora !== null && faltanHoras(fechaElegida()) < 24;
  const puedePagar = !usuario || !datosCompletos || (hora !== null && acepto && !ocupado);

  if (bienvenida && !sesion) {
    const caminos = [
      { tipo: 'cliente', icono: 'search', color: '#0891b2', titulo: 'Busco un servicio', texto: 'Compara precios, fotos y reserva tu hora.' },
      { tipo: 'negocio', icono: 'storefront', color: '#c026d3', titulo: 'Tengo un negocio', texto: 'Publica tus servicios y recibe clientes.' },
    ] as const;
    return (
      <View style={{ flex: 1, backgroundColor: c.fondo, overflow: 'hidden' }}>
        <StatusBar style="auto" />
        <View style={{ position: 'absolute', top: -130, right: -90, width: 340, height: 340, borderRadius: 170, backgroundColor: '#0a84ff', opacity: 0.18 }} />
        <View style={{ position: 'absolute', bottom: -150, left: -110, width: 360, height: 360, borderRadius: 180, backgroundColor: '#0a84ff', opacity: 0.16 }} />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
          <View style={{ alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <View style={{ width: 88, height: 88, borderRadius: 28, backgroundColor: '#0a84ff', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] }}>
              <Ionicons name="calendar" size={44} color="#ffffff" />
            </View>
            <Text style={[s.titulo, { fontSize: 44, letterSpacing: 4 }]}>SERVI</Text>
            <Text style={[s.gris, { fontSize: 17, textAlign: 'center' }]}>Todo lo que necesitas en tu ciudad, a un toque.</Text>
          </View>

          {caminos.map(x => (
            <Pressable key={x.tipo}
              style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center', padding: 18, gap: 14 }]}
              onPress={() => {
                localStorage.setItem('servi_tipo', x.tipo);
                setRegistrando(x.tipo === 'negocio');
                cerrarBienvenida(x.tipo === 'negocio' ? 'cuenta' : 'inicio');
              }}>
              <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: x.color, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={x.icono} size={26} color="#fff" />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[s.blanco, { fontSize: 18, fontWeight: '700' }]}>{x.titulo}</Text>
                <Text style={s.gris}>{x.texto}</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={c.suave} />
            </Pressable>
          ))}

          <Pressable style={{ padding: 16, alignItems: 'center' }} onPress={() => cerrarBienvenida('cuenta')}>
            <Text style={s.verde}>Ya tengo cuenta, iniciar sesión</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <SafeAreaView style={s.fondo} edges={['top', 'left', 'right']}>
      <StatusBar style="auto" />
      <BlurTargetView ref={detrasDeBarra} style={s.fondo}>
      <ScrollView
        key={pantalla}
        contentContainerStyle={[s.contenido, pantalla === 'inicio' && { gap: 14 }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={pantalla === 'inicio' ? <RefreshControl refreshing={cargando} onRefresh={cargarNegocios} /> : undefined}
      >
        {pantalla === 'inicio' && (
          <>
            <View style={s.fila}>
              <Text style={s.logo}>SERVI</Text>
              <Pressable style={[s.ciudad, { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }]} onPress={() => setEligiendo(true)}>
                <Ionicons name="location-outline" size={18} color={c.verde} />
                <Text style={[s.blanco, { flexShrink: 1 }]} numberOfLines={1}>{ciudad}</Text>
                <Ionicons name="chevron-down" size={16} color={c.suave} />
              </Pressable>
            </View>
            {!menu && (
              <Accesos s={s} c={c} nombre={sesion?.user.user_metadata?.nombre}
                onServicios={() => setMenu(true)}
                onCitas={() => setPantalla('citas')}
                onFavoritos={() => { setSoloFavoritos(true); setFiltro(''); }}
                onCercanos={() => { setSoloFavoritos(false); setOrden('cerca'); }}
                onNegocio={() => setPantalla('negocio')} />
            )}
            <View style={[s.buscador, { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 0, paddingHorizontal: 16, borderRadius: 99 }]}>
              <Ionicons name="search" size={20} color="#64748b" />
              <TextInput style={{ flex: 1, color: '#0f172a', fontSize: 16, paddingVertical: 12 }} placeholder="¿Qué servicio necesitas?"
                placeholderTextColor="#64748b" value={texto}
                onChangeText={x => { setTexto(x); setMenu(true); }} onFocus={() => setMenu(true)} />
            </View>

            {menu ? (
              <>
                <Pressable onPress={() => cerrar('')}><Text style={s.verde}>Cerrar y ver todos</Text></Pressable>
                {!!texto.trim() && (() => {
                  const buscado = limpiar(texto.trim());
                  const encontrados = negocios.filter(n => [n.nombre, ...n.servicios.map(x => x.nombre)].some(x => limpiar(x).includes(buscado)));
                  const hayCategoria = grupos.some(g => g.items.split('|').map(separar).some(x => limpiar(x.nombre).includes(buscado)));
                  if (!encontrados.length) {
                    return hayCategoria ? null : <Text style={s.gris}>No encontramos resultados para "{texto.trim()}".</Text>;
                  }
                  return <View style={s.cuadricula}>{encontrados.sort(porCercania).map(n => tarjetaNegocio(n, () => { cerrar(''); abrir(n); }))}</View>;
                })()}
                {grupos.map(g => {
                  const items = g.items.split('|').map(separar)
                    .filter(cat => limpiar(cat.nombre).includes(limpiar(texto)));
                  if (!items.length) return null;
                  return (
                    <View key={g.nombre} style={{ gap: 10 }}>
                      <Text style={s.subtitulo}>{g.nombre}</Text>
                      <View style={s.rejilla}>
                        {items.map(cat => (
                          <Pressable key={cat.nombre} style={s.celda} onPress={() => cerrar(cat.nombre)}>
                            <View style={[s.circulo, { backgroundColor: g.color + '1F', borderWidth: 1, borderColor: g.color + '33' }]}>
                              <MaterialCommunityIcons name={cat.icono as any} size={30} color={g.color} />
                            </View>
                            <Text style={s.etiqueta}>{cat.nombre}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  );
                })}
              </>
            ) : (
              <>
                {negocios.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {['', ...Array.from(new Set(negocios.map(n => n.categoria)))].map(categoria => {
                      const activa = filtro === categoria;
                      return (
                        <Pressable key={categoria || 'todos'} onPress={() => cerrar(activa ? '' : categoria)}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1,
                            backgroundColor: activa ? '#0a84ff' : c.tarjeta, borderColor: activa ? '#0a84ff' : c.borde }}>
                          <MaterialCommunityIcons name={(categoria ? aspecto(categoria).icono : 'view-grid-outline') as any} size={18} color={activa ? '#fff' : c.verde} />
                          <Text style={[s.blanco, { fontSize: 14 }, activa && { color: '#fff', fontWeight: '700' }]}>{categoria || 'Todos'}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}
                <Text style={[s.subtitulo, { marginTop: 4 }]}>{soloFavoritos ? 'Mis favoritos' : filtro || (punto && orden === 'cerca' ? 'Cerca de ti' : 'Negocios disponibles')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  <Pressable style={[s.chip, { padding: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }, soloFavoritos && s.elegida]}
                    onPress={() => { setSoloFavoritos(!soloFavoritos); setFiltro(''); }}>
                    <Ionicons name={soloFavoritos ? 'heart' : 'heart-outline'} size={16} color={c.rojo} />
                    <Text style={s.blanco}>Favoritos</Text>
                  </Pressable>
                  {([['cerca', 'Cercanos'], ['precio', 'Más baratos'], ['calificacion', 'Mejor calificados']] as const).map(([id, titulo]) => (
                    <Pressable key={id} style={[s.chip, { padding: 8 }, orden === id && s.elegida]} onPress={() => setOrden(id)}>
                      <Text style={s.blanco}>{titulo}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                {!!fallo && <Text style={s.textoCancelar}>No se pudo conectar: {fallo}</Text>}
                {!fallo && !cargando && !lista.length && <Text style={s.gris}>{soloFavoritos ? 'No hay favoritos para mostrar.' : 'Aún no hay negocios aquí.'}</Text>}
                <View style={s.cuadricula}>{lista.map(n => tarjetaNegocio(n, () => abrir(n)))}</View>
              </>
            )}
          </>
        )}

        {pantalla === 'perfil' && negocio && (
          <>
            <Pressable onPress={() => setPantalla('inicio')}><Text style={s.verde}>Volver</Text></Pressable>
            {negocio.foto ? (
              <Image source={{ uri: negocio.foto }} style={[s.imagen, { borderRadius: 24 }]} />
            ) : (
              <View style={[s.foto, { backgroundColor: aspecto(negocio.categoria).color, borderRadius: 24 }]}>
                <MaterialCommunityIcons name={aspecto(negocio.categoria).icono as any} size={72} color="#fff" />
              </View>
            )}
            <View style={{ gap: 2 }}>
              <Text style={s.titulo}>{negocio.nombre}</Text>
              <Text style={s.gris}>{negocio.categoria}</Text>
            </View>
            <Pressable style={[s.chip, { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }]} onPress={() => alternarFavorito(negocio.id)}>
              <Ionicons name={favoritos.includes(negocio.id) ? 'heart' : 'heart-outline'} size={20} color={c.rojo} />
              <Text style={s.verde}>{favoritos.includes(negocio.id) ? 'En tus favoritos' : 'Guardar en favoritos'}</Text>
            </Pressable>
            <Pressable style={[s.chip, { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }]} onPress={() => compartir(negocio)}>
              <Ionicons name="share-social-outline" size={20} color={c.verde} />
              <Text style={s.verde}>Compartir negocio</Text>
            </Pressable>

            <View style={s.tarjeta}>
              <Pressable onPress={() => setVerOpiniones(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
                <View style={{ width: 44, alignItems: 'center' }}>
                  <Ionicons name="star" size={28} color="#f59e0b" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[s.blanco, { fontWeight: '700' }]}>
                    {negocio.resenas.length ? `${(negocio.resenas.reduce((t, x) => t + x.estrellas, 0) / negocio.resenas.length).toFixed(1)} de 5` : 'Nuevo'}
                  </Text>
                  <Text style={s.gris}>
                    {negocio.resenas.length === 0 ? 'Sin opiniones todavía' : negocio.resenas.length === 1 ? '1 opinión' : `${negocio.resenas.length} opiniones`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={c.suave} />
              </Pressable>
              <Dueno s={s} c={c} negocio={negocio.id} />
            </View>
            <Opiniones s={s} c={c} negocio={negocio.id} visible={verOpiniones} onCerrar={() => setVerOpiniones(false)} />
            {negocio.fotos_negocio.length > 0 && (
              <>
                <Text style={s.subtitulo}>Nuestros trabajos</Text>
                <Galeria key={negocio.id} fotos={negocio.fotos_negocio} />
              </>
            )}
            <View style={{ height: 1, backgroundColor: c.borde, marginTop: 8 }} />
            <Text style={s.subtitulo}>Ubicación</Text>
            {!!negocio.direccion && <Text style={s.gris}>{negocio.direccion}</Text>}
            {negocio.tipo === 'casa' && <Text style={s.gris}>Zona aproximada. Verás la dirección exacta en Mis citas al reservar.</Text>}
            {negocio.tipo === 'domicilio' && (
              <>
                <Text style={s.gris}>Va a tu domicilio.</Text>
                <TextInput style={s.buscador} placeholder="Tu dirección y referencias" placeholderTextColor="#64748b" value={miDireccion} onChangeText={setMiDireccion} multiline />
              </>
            )}
            {negocio.lat !== null && negocio.lng !== null && (
              <View style={s.mapa}>
                <MapView
                  key={negocio.id}
                  style={{ flex: 1 }}
                  initialRegion={{ latitude: negocio.lat, longitude: negocio.lng, latitudeDelta: 0.008, longitudeDelta: 0.008 }}
                  scrollEnabled={false}
                  rotateEnabled={false}
                  pitchEnabled={false}
                >
                  <Marker coordinate={{ latitude: negocio.lat, longitude: negocio.lng }} title={negocio.nombre} />
                </MapView>
              </View>
            )}
            {negocio.tipo === 'local' && (
              <Pressable style={s.chip} onPress={() => comoLlegar(negocio)}>
                <Text style={[s.verde, { textAlign: 'center' }]}>Cómo llegar</Text>
              </Pressable>
            )}

            {negocio.id === miNegocioId ? (
              <Text style={s.gris}>Este es tu negocio. No puedes reservar contigo mismo.</Text>
            ) : !negocio.servicios.length ? (
              <Text style={s.gris}>Este negocio todavía no publica sus servicios.</Text>
            ) : (
              <>
                <Text style={s.subtitulo}>1. Elige el servicio</Text>
                {negocio.servicios.map((x, i) => (
                  <Pressable key={x.id} style={[s.opcion, servicio === i && s.elegida]} onPress={() => { setServicio(i); setHora(null); }}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.blanco}>{x.nombre}</Text>
                      <Text style={s.gris}>{duracionTexto(x.duracion_min)}</Text>
                    </View>
                    <Text style={s.blanco}>${x.precio}</Text>
                  </Pressable>
                ))}

                <Text style={s.subtitulo}>2. Elige el día</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {proximos.map((d, i) => (
                    <Pressable key={i} disabled={negocio.descansos.includes(d.getDay())}
                      style={[s.chip, dia === i && s.elegida, negocio.descansos.includes(d.getDay()) && { opacity: 0.3 }]}
                      onPress={() => { setDia(i); setHora(null); }}>
                      <Text style={s.blanco}>{fechaCorta(d)}{negocio.descansos.includes(d.getDay()) ? ' · Cerrado' : ''}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <Text style={s.subtitulo}>3. Elige la hora de inicio</Text>
                <View style={s.horas}>
                  {negocio.horas.filter(cabe).map(h => {
                    const d = new Date(proximos[dia]);
                    d.setHours(h, 0, 0, 0);
                    const inicio = d.getTime();
                    const final = inicio + minutos * 60000;
                    const tomada = ocupadas.some(([i, f]) => inicio < f && final > i);
                    const bloqueada = tomada || faltanHoras(d) <= 0 || negocio.descansos.includes(d.getDay());
                    return (
                      <Pressable key={h} disabled={bloqueada} style={[s.chip, hora === h && s.elegida, bloqueada && { opacity: 0.3 }]} onPress={() => setHora(h)}>
                        <Text style={s.blanco}>{h}:00{tomada ? ' · Ocupado' : ''}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {!negocio.horas.filter(cabe).length && <Text style={s.gris}>Este servicio no alcanza en el horario del negocio.</Text>}
                {hora !== null && (
                  <Text style={s.gris}>
                    Tu cita dura {duracionTexto(minutos)} y termina a las {horaTexto(new Date(fechaElegida().getTime() + minutos * 60000))}.
                  </Text>
                )}

                <View style={s.aviso}>
                  <Text style={s.avisoTitulo}>Política de cancelación (anticipo ${ANTICIPO})</Text>
                  <Text style={s.avisoTexto}>• Con 24 horas o más: recibes ${ANTICIPO * 0.9} (se retienen ${ANTICIPO * 0.1} por costos de pago).</Text>
                  <Text style={s.avisoTexto}>• Con menos de 24 horas o si no asistes: pierdes todo el anticipo.</Text>
                  <Text style={s.avisoTexto}>• Si el negocio cancela: recibes el 100%.</Text>
                  {pronto && <Text style={s.avisoTitulo}>Atención: esta cita es en menos de 24 horas: si cancelas, no hay reembolso.</Text>}
                </View>

                <Pressable style={s.fila} onPress={() => setAcepto(!acepto)}>
                  <Ionicons name={acepto ? 'checkbox' : 'square-outline'} size={28} color={c.verde} />
                  <Text style={[s.blanco, { flex: 1 }]}>Acepto la política y confirmo que puedo asistir.</Text>
                </Pressable>

                <Text style={s.gris}>Al reservar, compartimos con este negocio tu nombre, teléfono, foto de perfil y tu historial de citas con él.</Text>

                <Pressable disabled={!puedePagar} style={[s.boton, !puedePagar && { opacity: 0.4 }]} onPress={reservar}>
                  <Text style={s.textoBoton}>{!usuario ? 'Inicia sesión para reservar' : !datosCompletos ? 'Completa tu nombre y teléfono' : `Pagar anticipo $${ANTICIPO} (simulado)`}</Text>
                </Pressable>
              </>
            )}
          </>
        )}

        {pantalla === 'citas' && (
          <>
            <Text style={s.titulo}>Mis citas</Text>
            {!usuario ? (
              <Pressable style={s.boton} onPress={() => irAEntrar('inicio')}>
                <Text style={s.textoBoton}>Inicia sesión para ver tus citas</Text>
              </Pressable>
            ) : (
              <>
                {avisos.map(aviso => (
                  <View key={aviso.cita_id} style={s.aviso}>
                    <Text style={s.avisoTitulo}>
                      SERVI revisó tu reporte de {citas.find(x => x.id === aviso.cita_id)?.negocios?.nombre ?? 'un negocio'}
                    </Text>
                    <Text style={s.avisoTexto}>{aviso.respuesta}</Text>
                    <Pressable onPress={() => avisoVisto(aviso.cita_id)} style={{ alignSelf: 'flex-end', padding: 6 }}>
                      <Text style={s.avisoTitulo}>Entendido</Text>
                    </Pressable>
                  </View>
                ))}
                <View style={{ flexDirection: 'row' }}>
                  {([['proximas', 'Próximas'], ['historial', 'Historial'], ['opiniones', 'Opiniones']] as const).map(([id, titulo]) => (
                    <Pressable key={id} onPress={() => setVistaCitas(id)}
                      style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderColor: vistaCitas === id ? c.texto : c.borde }}>
                      <Text style={vistaCitas === id ? s.blanco : s.gris}>
                        {titulo}{id === 'opiniones' && porCalificar.length > 0 ? ` (${porCalificar.length})` : ''}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {vistaCitas === 'proximas' && (
                  <>
                    {!proximas.length && <Text style={s.gris}>No tienes citas próximas.</Text>}
                    {proximas.map(tarjetaCita)}
                  </>
                )}
                {vistaCitas === 'historial' && (
                  <>
                    {!historial.length && <Text style={s.gris}>Todavía no hay citas pasadas.</Text>}
                    {historial.map(tarjetaCita)}
                  </>
                )}
                {vistaCitas === 'opiniones' && (
                  <>
                    {!atendidas.length && <Text style={s.gris}>Podrás calificar cuando termine tu primera cita.</Text>}
                    {porCalificar.length > 0 && <Text style={s.subtitulo}>Por calificar</Text>}
                    {porCalificar.map(tarjetaOpinion)}
                    {calificadas.length > 0 && <Text style={s.subtitulo}>Publicadas</Text>}
                    {calificadas.map(tarjetaOpinion)}
                  </>
                )}
              </>
            )}
          </>
        )}

        {pantalla === 'negocio' && (
          <MiNegocio
            usuario={usuario}
            categorias={grupos.flatMap(g => g.items.split('|').map(separar))}
            s={s}
            c={c}
            onEntrar={() => irAEntrar('negocio')}
            onEliminado={() => setPantalla('cuenta')}
          />
        )}

        {pantalla === 'cuenta' && (
          <>
            {!!sesion && !recuperando && <Text style={s.titulo}>{seccion === 'config' ? 'Configuración' : seccion === 'clave' ? 'Cambiar contraseña' : seccion === 'editar' || !datosCompletos ? 'Editar perfil' : 'Mi perfil'}</Text>}
            {recuperando ? (
              <Recuperar s={s} c={c} correoInicial={correo} onSalir={() => setRecuperando(false)} />
            ) : sesion ? (
              <>
                {!!seccion && (
                  <Pressable onPress={() => {
                    setSeccion('');
                    setMiNombre(sesion.user.user_metadata?.nombre ?? '');
                    setMiTelefono(sesion.user.user_metadata?.telefono ?? '');
                    setClaveActual('');
                    setClaveNueva('');
                  }}>
                    <Text style={s.verde}>Volver a mi perfil</Text>
                  </Pressable>
                )}

                {seccion === 'config' ? (
                  <View style={[s.tarjeta, { paddingHorizontal: 16 }]}>
                    <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderColor: c.borde }}
                      onPress={() => Linking.openURL(`https://wa.me/529622113136?text=${encodeURIComponent(`Hola, necesito ayuda con SERVI.\nMi correo: ${sesion.user.email}\nMi problema: `)}`)
                        .catch(() => Alert.alert('No se pudo abrir WhatsApp', 'Escríbenos al 962 211 3136.'))}>
                      <Ionicons name="logo-whatsapp" size={24} color={c.texto} />
                      <Text style={[s.blanco, { flex: 1, fontSize: 16 }]}>Ayuda y soporte</Text>
                      <Ionicons name="chevron-forward" size={20} color={c.suave} />
                    </Pressable>
                    <Legal s={s} c={c} />
                    <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderColor: c.borde }} onPress={() => Linking.openSettings()}>
                      <Ionicons name="notifications-outline" size={24} color={c.texto} />
                      <Text style={[s.blanco, { flex: 1, fontSize: 16 }]}>Notificaciones</Text>
                      <Ionicons name="chevron-forward" size={20} color={c.suave} />
                    </Pressable>
                    <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderColor: c.borde }} onPress={() => Alert.alert('SERVI', `Reserva servicios en tu ciudad.\n\nVersión ${Constants.expoConfig?.version ?? ''}`)}>
                      <Ionicons name="information-circle-outline" size={24} color={c.texto} />
                      <Text style={[s.blanco, { flex: 1, fontSize: 16 }]}>Acerca de SERVI</Text>
                      <Ionicons name="chevron-forward" size={20} color={c.suave} />
                    </Pressable>
                    <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderColor: c.borde }} onPress={cerrarSesion}>
                      <Ionicons name="log-out-outline" size={24} color={c.texto} />
                      <Text style={[s.blanco, { flex: 1, fontSize: 16 }]}>Cerrar sesión</Text>
                      <Ionicons name="chevron-forward" size={20} color={c.suave} />
                    </Pressable>
                    <EliminarCuenta s={s} c={c} />
                  </View>
                ) : seccion === 'clave' ? (
                  <>
                    <TextInput style={s.buscador} placeholder="Contraseña actual" placeholderTextColor="#64748b"
                      value={claveActual} onChangeText={setClaveActual} autoCapitalize="none" secureTextEntry />
                    <TextInput style={s.buscador} placeholder="Contraseña nueva (mínimo 8)" placeholderTextColor="#64748b"
                      value={claveNueva} onChangeText={setClaveNueva} autoCapitalize="none" secureTextEntry />
                    <Pressable disabled={ocupado} style={s.boton} onPress={cambiarClave}>
                      <Text style={s.textoBoton}>{ocupado ? 'Guardando…' : 'Cambiar contraseña'}</Text>
                    </Pressable>
                  </>
                ) : seccion === 'editar' || !datosCompletos ? (
                  <>
                    <Text style={s.gris}>Nombre</Text>
                    <TextInput style={s.buscador} placeholder="Tu nombre" placeholderTextColor="#64748b"
                      value={miNombre} onChangeText={setMiNombre} />
                    <Text style={s.gris}>Teléfono</Text>
                    <TextInput style={s.buscador} placeholder="10 dígitos" placeholderTextColor="#64748b"
                      value={miTelefono} onChangeText={setMiTelefono} keyboardType="phone-pad" />
                    <Pressable disabled={ocupado} style={s.boton} onPress={guardarDatos}>
                      <Text style={s.textoBoton}>{ocupado ? 'Guardando…' : 'Guardar'}</Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Pressable disabled={ocupado} onPress={cambiarAvatar} accessibilityLabel="Cambiar foto">
                        {sesion.user.user_metadata?.avatar ? (
                          <Image source={{ uri: sesion.user.user_metadata.avatar }} style={{ width: 90, height: 90, borderRadius: 45 }} />
                        ) : (
                          <View style={{ width: 90, height: 90, borderRadius: 45, backgroundColor: '#0a84ff', alignItems: 'center', justifyContent: 'center' }}>
                            <Text style={s.inicial}>{String(sesion.user.user_metadata?.nombre).charAt(0).toUpperCase()}</Text>
                          </View>
                        )}
                        <View style={{ position: 'absolute', right: 0, bottom: 0, backgroundColor: '#0a84ff', borderRadius: 14, padding: 5, borderWidth: 2, borderColor: c.fondo }}>
                          <Ionicons name={ocupado ? 'hourglass' : 'add'} size={16} color="#fff" />
                        </View>
                      </Pressable>
                      {[
                        ['Próximas', proximas.length],
                        ['Pasadas', atendidas.length],
                        ['Canceladas', citas.filter(x => x.estado === 'cancelada').length],
                      ].map(([etiqueta, total]) => (
                        <Pressable key={etiqueta} style={{ flex: 1, alignItems: 'center' }} onPress={() => setPantalla('citas')}>
                          <Text style={[s.blanco, { fontSize: 20, fontWeight: '800' }]}>{total}</Text>
                          <Text style={[s.gris, { fontSize: 12 }]}>{etiqueta}</Text>
                        </Pressable>
                      ))}
                    </View>

                    <View style={{ gap: 2 }}>
                      <Text style={[s.blanco, { fontSize: 17, fontWeight: '700' }]}>{sesion.user.user_metadata?.nombre}</Text>
                      <Text style={s.gris}>{sesion.user.email}</Text>
                      <Text style={s.gris}>{sesion.user.user_metadata?.telefono}</Text>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {([['Editar perfil', () => setSeccion('editar')], ['Mis citas', () => setPantalla('citas')]] as const).map(([titulo, accion]) => (
                        <Pressable key={titulo} onPress={accion} style={{ flex: 1, backgroundColor: c.borde, borderRadius: 10, paddingVertical: 10, alignItems: 'center' }}>
                          <Text style={[s.blanco, { fontWeight: '700' }]}>{titulo}</Text>
                        </Pressable>
                      ))}
                    </View>

                    {([
                      ['Cuenta', 'Cambiar contraseña', 'lock-closed-outline', () => setSeccion('clave')],
                      ['Negocios', tieneNegocio ? 'Administrar mi negocio' : 'Registrar mi negocio', 'storefront-outline', () => setPantalla('negocio')],
                    ] as const).map(([grupo, titulo, icono, accion]) => (
                      <View key={grupo} style={{ borderTopWidth: 1, borderColor: c.borde, paddingTop: 14 }}>
                        <Text style={[s.gris, { fontSize: 12 }]}>{grupo}</Text>
                        <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }} onPress={accion}>
                          <Ionicons name={icono} size={24} color={c.texto} />
                          <Text style={[s.blanco, { flex: 1, fontSize: 16 }]}>{titulo}</Text>
                          <Ionicons name="chevron-forward" size={20} color={c.suave} />
                        </Pressable>
                      </View>
                    ))}

                    <PanelAdmin key={usuario} s={s} c={c} onCambio={cargarNegocios} />
                  </>
                )}

                {!seccion && (
                  <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderTopWidth: 1, borderColor: c.borde }} onPress={() => setSeccion('config')}>
                    <Ionicons name="settings-outline" size={24} color={c.texto} />
                    <Text style={[s.blanco, { flex: 1, fontSize: 16 }]}>Configuración</Text>
                    <Ionicons name="chevron-forward" size={20} color={c.suave} />
                  </Pressable>
                )}
              </>
            ) : (
              registrando ? (
                <Registro s={s} c={c} onCancelar={() => setRegistrando(false)} />
              ) : (
                <>
                  <View style={{ backgroundColor: '#0060c7', borderRadius: 30, padding: 26, gap: 10, overflow: 'hidden' }}>
                    <View style={{ position: 'absolute', top: -50, right: -30, width: 170, height: 170, borderRadius: 85, borderWidth: 26, borderColor: '#60a5fa', opacity: 0.3 }} />
                    <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="calendar" size={28} color="#0060c7" />
                    </View>
                    <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800' }}>Qué bueno verte</Text>
                    <Text style={{ color: '#dbeafe' }}>Inicia sesión para reservar y ver tus citas.</Text>
                  </View>

                  <View style={[s.buscador, { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }]}>
                    <Ionicons name="mail-outline" size={20} color="#64748b" />
                    <TextInput style={{ flex: 1, color: '#0f172a', fontSize: 16, paddingVertical: 14 }} placeholder="Correo" placeholderTextColor="#64748b"
                      value={correo} onChangeText={setCorreo} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
                  </View>
                  <View style={[s.buscador, { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }]}>
                    <Ionicons name="lock-closed-outline" size={20} color="#64748b" />
                    <TextInput style={{ flex: 1, color: '#0f172a', fontSize: 16, paddingVertical: 14 }} placeholder="Contraseña" placeholderTextColor="#64748b"
                      value={clave} onChangeText={setClave} autoCapitalize="none" secureTextEntry={!verClave} />
                    <Pressable onPress={() => setVerClave(!verClave)} accessibilityLabel="Mostrar contraseña" style={{ padding: 6 }}>
                      <Ionicons name={verClave ? 'eye-off-outline' : 'eye-outline'} size={22} color="#64748b" />
                    </Pressable>
                  </View>
                  <Pressable style={{ alignSelf: 'flex-end', padding: 4 }} onPress={() => setRecuperando(true)}>
                    <Text style={s.verde}>¿Olvidaste tu contraseña?</Text>
                  </Pressable>
                  {ocupado && <ActivityIndicator color={c.verde} />}
                  <Pressable disabled={ocupado} style={s.boton} onPress={() => entrar(false)}>
                    <Text style={s.textoBoton}>Iniciar sesión</Text>
                  </Pressable>
                  <Pressable style={s.chip} onPress={() => setRegistrando(true)}>
                    <Text style={[s.verde, { textAlign: 'center' }]}>Crear cuenta nueva</Text>
                  </Pressable>
                </>
              )
            )}
            {!sesion && !registrando && !recuperando && (
              <Pressable style={{ paddingVertical: 16, alignItems: 'center' }} onPress={() => setPantalla('negocio')}>
                <Text style={s.verde}>¿Tienes un negocio? Regístralo</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
      </BlurTargetView>

      <SelectorUbicacion visible={eligiendo} titulo="¿Dónde estás?" inicial={punto} s={s} c={c}
        onCerrar={() => setEligiendo(false)} onElegir={elegirUbicacion} />

      <View style={[s.barra, { bottom: margenes.bottom + 10 }]}>
        <BlurView blurTarget={detrasDeBarra} blurMethod="dimezisBlurViewSdk31Plus" intensity={45}
          tint={c.texto === '#ffffff' ? 'dark' : 'light'} style={s.cristal}>
        {([['inicio', 'Buscar', 'home'], ['citas', 'Mis citas', 'calendar'], ['negocio', 'Mi negocio', 'storefront'], ['cuenta', 'Cuenta', 'person-circle']] as const).filter(([id]) => id !== 'negocio' || tieneNegocio).map(([id, nombre, icono]) => {
          const activo = pantalla === id || (id === 'inicio' && pantalla === 'perfil');
          const avatar = id === 'cuenta' ? sesion?.user.user_metadata?.avatar : null;
          const pendientes = id === 'citas' ? proximas.length + avisos.length : id === 'negocio' ? porAtender : 0;
          return (
            <Pressable key={id} accessibilityLabel={nombre} accessibilityState={{ selected: activo }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }} onPress={() => { setVolverA('inicio'); setPantalla(id); }}>
              <View style={{ paddingHorizontal: 16, paddingVertical: 9 }}>
                {avatar ? (
                  <Image source={{ uri: avatar }} style={{ width: 27, height: 27, borderRadius: 14, borderWidth: activo ? 2 : 0, borderColor: c.verde }} />
                ) : (
                  <Ionicons name={activo ? icono : `${icono}-outline`} size={26} color={activo ? c.verde : c.suave} />
                )}
                {pendientes > 0 && (
                  <View style={{ position: 'absolute', top: 2, right: 6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{pendientes}</Text>
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
        </BlurView>
      </View>
    </SafeAreaView>
  );
}

const crearEstilos = (c: typeof temas.claro) => StyleSheet.create({
  fondo: { flex: 1, backgroundColor: c.fondo },
  contenido: { padding: 20, gap: 22, paddingBottom: 115 },
  fila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  logo: { color: c.verde, fontSize: 22, fontWeight: '900', letterSpacing: 2 },
  ciudad: { backgroundColor: c.tarjeta, borderWidth: 1, borderColor: c.borde, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 10 },
  titulo: { color: c.texto, fontSize: 30, fontWeight: '800', lineHeight: 36 },
  subtitulo: { color: c.texto, fontSize: 19, fontWeight: '700', flexShrink: 1, marginTop: 16 },
  blanco: { color: c.texto, fontSize: 15 },
  gris: { color: c.suave, fontSize: 14 },
  verde: { color: c.verde, fontSize: 15, fontWeight: '600' },
  buscador: { backgroundColor: '#fff', color: '#0f172a', borderRadius: 18, padding: 18, borderWidth: 1, borderColor: c.borde, fontSize: 16 },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 24 },
  celda: { width: '33.33%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  circulo: { width: 66, height: 66, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  etiqueta: { color: c.texto, fontSize: 12, textAlign: 'center' },
  tarjeta: { backgroundColor: c.tarjeta, borderWidth: 1, borderColor: c.borde, borderRadius: 24, overflow: 'hidden' },
  foto: { height: 140, alignItems: 'center', justifyContent: 'center' },
  imagen: { width: '100%', height: 180 },
  info: { padding: 18, gap: 12 },
  cabecera: { alignItems: 'center', gap: 6 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: '#0a84ff', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  inicial: { color: '#ffffff', fontSize: 40, fontWeight: '800' },
  renglon: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderColor: c.borde },
  mapa: { height: 220, borderRadius: 24, overflow: 'hidden' },
  nombre: { color: c.texto, fontSize: 19, fontWeight: '700' },
  cuadricula: { marginHorizontal: -10, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  negocio: { width: '49%', backgroundColor: c.tarjeta, borderRadius: 18, borderWidth: 1, borderColor: c.borde,
    elevation: 2, shadowColor: '#0f172a', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  portada2: { width: '100%', aspectRatio: 1, borderTopLeftRadius: 17, borderTopRightRadius: 17 },
  portada: { width: '100%', height: 170, borderTopLeftRadius: 21, borderTopRightRadius: 21 },
  corazon: { position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  boton: { backgroundColor: '#0a84ff', borderRadius: 14, padding: 16, alignItems: 'center' },
  textoBoton: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  opcion: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: c.tarjeta, borderRadius: 14, padding: 16, borderWidth: 2, borderColor: c.borde },
  chip: { backgroundColor: c.tarjeta, borderRadius: 12, padding: 14, borderWidth: 2, borderColor: c.borde },
  elegida: { borderColor: '#0a84ff' },
  horas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  aviso: { backgroundColor: c.aviso, borderRadius: 16, padding: 16, gap: 8 },
  avisoTitulo: { color: c.avisoTexto, fontWeight: '700', fontSize: 14 },
  avisoTexto: { color: c.avisoTexto, fontSize: 14, lineHeight: 20 },
  cancelar: { borderWidth: 2, borderColor: c.rojo, borderRadius: 12, padding: 12, alignItems: 'center' },
  textoCancelar: { color: c.rojo, fontWeight: '700' },
  barra: { position: 'absolute', left: 26, right: 26, borderRadius: 31, boxShadow: '0px 8px 24px rgba(15, 23, 42, 0.18)' },
  cristal: { flexDirection: 'row', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 31, overflow: 'hidden',
    backgroundColor: c.tarjeta + '80', borderWidth: 1, borderColor: c.tarjeta + 'CC' },
  pestana: { flex: 1, alignItems: 'center', paddingVertical: 16 },
});