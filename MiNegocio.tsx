import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, Linking, Modal, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import MapView, { Marker } from 'react-native-maps';
import { supabase } from './supabase';
import SelectorUbicacion, { Punto } from './SelectorUbicacion';
import DireccionCita from './DireccionCita';
import Ganancias from './Ganancias';
import DiasBloqueados from './DiasBloqueados';

const TIPOS = [
  ['local', 'Tengo un local', 'Tus clientes ven tu dirección y van contigo.', 'Dirección en Tapachula'],
  ['domicilio', 'Voy a domicilio', 'No publicas tu casa. El cliente te da su dirección.', 'Colonias o zona que cubres'],
  ['casa', 'Atiendo en mi casa', 'En público solo tu colonia. La exacta, a quien reserve.', 'Solo tu colonia (se verá en público)'],
] as const;

type Negocio = {
  id: number;
  nombre: string;
  categoria: string;
  aprobado: boolean;
  tipo: 'local' | 'casa' | 'domicilio';
  pausado: boolean;
  suspendido: boolean;
  rechazado: boolean;
  motivo: string | null;
  foto: string | null;
  horas: number[];
  descansos: number[];
  lugares: number;
  cupos: Record<string, number>;
  lat: number | null;
  lng: number | null;
  fotos_negocio: { id: number; url: string }[];
  servicios: { id: number; nombre: string; precio: number; duracion_min: number }[];
};
type Cita = {
  id: number;
  fecha: string;
  estado: string;
  cliente_nombre: string | null;
  cliente_telefono: string | null;
  manual: boolean;
  reprogramada: number;
  fin: string | null;
  servicios: { nombre: string } | null;
};
type Perfil = { cita_id: number; avatar: string | null; visitas: number; canceladas: number };
type Props = {
  usuario?: string;
  categorias: { icono: string; nombre: string }[];
  s: any;
  c: any;
  onEntrar: () => void;
  onEliminado: () => void;
};

const limpiar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const OPCIONES = [30, 60, 90, 120, 180, 240, 360, 480];
const duracionTexto = (min: number) => {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};
const hm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

// Si la cita no tiene hora final, se calcula una hora
const finDe = (x: Cita) => (x.fin ? new Date(x.fin).getTime() : new Date(x.fecha).getTime() + 3600000);

export default function MiNegocio({ usuario, categorias, s, c, onEntrar, onEliminado }: Props) {
  const [vista, setVista] = useState<'agenda' | 'historial' | 'ganancias' | 'ajustes'>('agenda');
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [negocio, setNegocio] = useState<Negocio | null>(null);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [fallo, setFallo] = useState('');
  const [perfiles, setPerfiles] = useState<Perfil[]>([]);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [responsable, setResponsable] = useState('');
  const [tipo, setTipo] = useState<'local' | 'casa' | 'domicilio'>('local');
  const [exacta, setExacta] = useState('');

  // Datos para registrar el negocio
  const [nombre, setNombre] = useState('');
  const [buscar, setBuscar] = useState('');
  const [categoria, setCategoria] = useState('');
  const [direccion, setDireccion] = useState('');
  const [telefono, setTelefono] = useState('');

  const [editandoDatos, setEditandoDatos] = useState(false);

  const [enMapa, setEnMapa] = useState(false);
  const [punto, setPunto] = useState<Punto | null>(null);
  // Punto elegido que falta confirmar
  const [nuevo, setNuevo] = useState<Punto | null>(null);
  const [nuevaDireccion, setNuevaDireccion] = useState('');
  const [enRevision, setEnRevision] = useState(false);

  // Datos de un servicio
  const [editando, setEditando] = useState<number | null>(null);
  const [servicio, setServicio] = useState('');
  const [precio, setPrecio] = useState('');
  const [duracion, setDuracion] = useState(60);

  // Formulario para anotar una cita a mano
  const [agendando, setAgendando] = useState(false);
  const [mNombre, setMNombre] = useState('');
  const [mTelefono, setMTelefono] = useState('');
  const [mServicio, setMServicio] = useState<number | null>(null);
  const [mDia, setMDia] = useState(0);
  const [mHora, setMHora] = useState<number | null>(null);

  async function cargar() {
    if (!usuario) return setCargando(false);
    const { data, error } = await supabase
      .from('negocios')
      .select('id, nombre, categoria, aprobado, tipo, pausado, suspendido, rechazado, motivo, foto, horas, descansos, lugares, cupos, lat, lng, fotos_negocio(id, url), servicios(id, nombre, precio, duracion_min)')
      .eq('dueno', usuario)
      .is('eliminado_en', null)
      .limit(1);
    if (error) {
      setFallo(error.message);
      return setCargando(false);
    }
    const mio = (data?.[0] ?? null) as unknown as Negocio | null;
    setNegocio(mio);
    if (mio) {
      const privado = await supabase.from('negocios_privado').select('responsable, direccion_exacta').eq('negocio_id', mio.id).maybeSingle();
      if (privado.data) {
        setResponsable(privado.data.responsable ?? '');
        setExacta(privado.data.direccion_exacta ?? '');
      }
      const solicitud = await supabase.from('solicitudes_ubicacion').select('negocio_id').eq('negocio_id', mio.id).maybeSingle();
      setEnRevision(!!solicitud.data);
      const respuesta = await supabase
        .from('citas')
        .select('id, fecha, fin, estado, manual, reprogramada, cliente_nombre, cliente_telefono, servicios(nombre)')
        .eq('negocio_id', mio.id)
        .order('fecha', { ascending: false })
        .limit(200);
      if (respuesta.error) setFallo(respuesta.error.message);
      else setCitas(respuesta.data as unknown as Cita[]);
      const clientes = await supabase.rpc('perfiles_clientes', { p_negocio: mio.id });
      if (!clientes.error) setPerfiles(clientes.data as Perfil[]);
    }
    setCargando(false);
  }

  useEffect(() => { cargar(); }, [usuario]);

  async function registrar() {
    if (!nombre.trim() || !categoria || !direccion.trim() || telefono.replace(/\D/g, '').length < 10) {
      return Alert.alert('Faltan datos', 'Escribe nombre, categoría, dirección y un teléfono de 10 dígitos.');
    }
    if (tipo === 'casa' && exacta.trim().length < 10) return Alert.alert('Faltan datos', 'Escribe la dirección exacta de tu casa.');
    setOcupado(true);
    const { data: creado, error } = await supabase.from('negocios').insert({
      nombre: nombre.trim(), categoria, direccion: direccion.trim(), telefono: telefono.trim(), tipo,
    }).select('id').single();
    if (!error && tipo === 'casa') {
      const privado = await supabase.from('negocios_privado').upsert({ negocio_id: creado.id, direccion_exacta: exacta.trim() });
      if (privado.error) Alert.alert('Falta tu dirección exacta', 'Guárdala en Mi negocio, en Verificación.');
    }
    setOcupado(false);
    if (error) return Alert.alert('No se pudo registrar', error.message);
    Keyboard.dismiss();
    setVista('ajustes');
    Alert.alert('Negocio enviado', 'Está en revisión. Completa tus fotos, servicios, horarios y ubicación.');
    cargar();
  }

  async function abrirDatos() {
    if (!negocio) return;
    const { data, error } = await supabase.from('negocios')
      .select('nombre, direccion, telefono').eq('id', negocio.id).single();
    if (error) return Alert.alert('No se pudieron cargar los datos', error.message);
    setNombre(data.nombre);
    setDireccion(data.direccion ?? '');
    setTelefono(data.telefono ?? '');
    setEditandoDatos(true);
  }

  async function guardarDatosNegocio() {
    if (!negocio) return;
    if (!nombre.trim() || (!negocio.aprobado && !direccion.trim()) || telefono.replace(/\D/g, '').length < 10) {
      return Alert.alert('Faltan datos', 'Escribe nombre, dirección y un teléfono de 10 dígitos.');
    }
    // Ya aprobado, el nombre no se cambia aquí y la dirección se cambia verificando la ubicación
    const datos = negocio.aprobado
      ? { telefono: telefono.trim() }
      : { nombre: nombre.trim(), direccion: direccion.trim(), telefono: telefono.trim() };
    setOcupado(true);
    const { error } = await supabase.from('negocios').update(datos).eq('id', negocio.id);
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    Keyboard.dismiss();
    setEditandoDatos(false);
    Alert.alert('Datos guardados', negocio.aprobado ? 'Tus clientes ya pueden ver los cambios.' : 'Tu negocio sigue en revisión.');
    cargar();
  }

  async function subirFoto() {
    if (!negocio || !usuario) return;
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.6,
      base64: true,
    });
    if (resultado.canceled) return;

    setOcupado(true);
    try {
      const imagen = resultado.assets[0];
      if (!imagen.base64) throw new Error('No se pudo leer la imagen.');
      const bytes = Uint8Array.from(atob(imagen.base64), x => x.charCodeAt(0));
      const tipo = imagen.mimeType ?? 'image/jpeg';
      const ruta = `${usuario}/${negocio.id}-${Date.now()}.${tipo.split('/')[1]}`;

      const subida = await supabase.storage.from('fotos').upload(ruta, bytes.buffer, { contentType: tipo });
      if (subida.error) throw subida.error;

      const foto = supabase.storage.from('fotos').getPublicUrl(ruta).data.publicUrl;
      const { error } = await supabase.from('negocios').update({ foto }).eq('id', negocio.id);
      if (error) throw error;
      await cargar();
    } catch (e: any) {
      Alert.alert('No se pudo subir la foto', e.message);
    } finally {
      setOcupado(false);
    }
  }

  // Cuántas personas atienden a esa hora; 0 es cerrado
  const personasA = (h: number) => (negocio?.horas.includes(h) ? negocio.cupos[h] ?? negocio.lugares : 0);

  async function cambiarPersonas(h: number, n: number) {
    if (!negocio || n < 0 || n > 20) return;
    const horas = [...negocio.horas.filter(x => x !== h), ...(n > 0 ? [h] : [])].sort((a, b) => a - b);
    const cupos = { ...negocio.cupos };
    if (n > 0) cupos[h] = n;
    else delete cupos[h];
    setOcupado(true);
    const { error } = await supabase.from('negocios').update({ horas, cupos }).eq('id', negocio.id);
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar el horario', error.message);
    setNegocio({ ...negocio, horas, cupos });
  }

  async function agregarTrabajo() {
    if (!negocio || !usuario) return;
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (resultado.canceled) return;

    setOcupado(true);
    try {
      const imagen = resultado.assets[0];
      if (!imagen.base64) throw new Error('No se pudo leer la imagen.');
      const bytes = Uint8Array.from(atob(imagen.base64), x => x.charCodeAt(0));
      const tipo = imagen.mimeType ?? 'image/jpeg';
      const ruta = `${usuario}/trabajo-${negocio.id}-${Date.now()}.${tipo.split('/')[1]}`;

      const subida = await supabase.storage.from('fotos').upload(ruta, bytes.buffer, { contentType: tipo });
      if (subida.error) throw subida.error;

      const url = supabase.storage.from('fotos').getPublicUrl(ruta).data.publicUrl;
      const { error } = await supabase.from('fotos_negocio').insert({ negocio_id: negocio.id, url });
      if (error) throw error;
      await cargar();
    } catch (e: any) {
      Alert.alert('No se pudo subir la foto', e.message);
    } finally {
      setOcupado(false);
    }
  }

  function quitarTrabajo(id: number) {
    Alert.alert('¿Quitar esta foto?', 'Dejará de verse en tu negocio.', [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Quitar', style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('fotos_negocio').delete().eq('id', id);
          if (error) return Alert.alert('No se pudo quitar', error.message);
          cargar();
        },
      },
    ]);
  }

  async function cambiarDescanso(dia: number) {
    if (!negocio) return;
    const descansos = negocio.descansos.includes(dia)
      ? negocio.descansos.filter(x => x !== dia)
      : [...negocio.descansos, dia];
    setOcupado(true);
    const { error } = await supabase.from('negocios').update({ descansos }).eq('id', negocio.id);
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    setNegocio({ ...negocio, descansos });
  }

  async function guardarResponsable() {
    if (!negocio) return;
    if (responsable.trim().split(/\s+/).length < 2) return Alert.alert('Revisa', 'Escribe nombre y apellido.');
    setOcupado(true);
    const { error } = await supabase.from('negocios_privado')
      .upsert({ negocio_id: negocio.id, responsable: responsable.trim() });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    Keyboard.dismiss();
    Alert.alert('Listo', 'Datos guardados.');
  }

  async function abrirMapa() {
    if (!negocio) return;
    const { data } = await supabase.from('negocios').select('lat, lng').eq('id', negocio.id).maybeSingle();
    setPunto(data && data.lat !== null && data.lng !== null ? { lat: data.lat, lng: data.lng } : null);
    setEnMapa(true);
  }

  // Al elegir el punto se propone la dirección, para confirmarla
  async function elegirPunto(p: Punto) {
    setEnMapa(false);
    setNuevo(p);
    setNuevaDireccion('');
    try {
      const [l] = await Location.reverseGeocodeAsync({ latitude: p.lat, longitude: p.lng });
      const texto = [[l?.street, l?.streetNumber].filter(Boolean).join(' '), l?.district].filter(Boolean).join(', ');
      // No se pisa lo que el dueño ya haya escrito
      setNuevaDireccion(actual => actual || texto);
    } catch {}
  }

  async function confirmarUbicacion() {
    if (!negocio || !nuevo) return;
    if (nuevaDireccion.trim().length < 5) return Alert.alert('Revisa', 'Escribe la dirección o una referencia.');
    setOcupado(true);
    try {
      let gps = {};
      // Un negocio aprobado debe estar en el local para cambiarla
      if (negocio.aprobado) {
        const permiso = await Location.requestForegroundPermissionsAsync();
        if (permiso.status !== 'granted') throw new Error('Activa el permiso de ubicación para verificar que estás en el local.');
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (pos.mocked) throw new Error('Desactiva las apps de ubicación falsa.');
        gps = { p_gps_lat: pos.coords.latitude, p_gps_lng: pos.coords.longitude, p_precision: pos.coords.accuracy };
      }
      const { data, error } = await supabase.rpc('cambiar_ubicacion', {
        p_negocio: negocio.id, p_lat: nuevo.lat, p_lng: nuevo.lng, p_direccion: nuevaDireccion.trim(), ...gps,
      });
      if (error) throw error;
      setNuevo(null);
      Keyboard.dismiss();
      if (data === 'revision') Alert.alert('Enviado a revisión', 'El administrador revisará el cambio. Mientras tanto se muestra tu ubicación anterior.');
      else Alert.alert('Ubicación actualizada', 'Tus clientes ya ven el nuevo punto y la nueva dirección.');
      await cargar();
    } catch (e: any) {
      Alert.alert('No se pudo cambiar', e.message);
    } finally {
      setOcupado(false);
    }
  }

  function limpiarServicio() {
    setEditando(null);
    setServicio('');
    setPrecio('');
    setDuracion(60);
    Keyboard.dismiss();
  }

  async function guardarServicio() {
    if (!negocio) return;
    const valor = Number(precio.replace(/[$,\s]/g, ''));
    if (!servicio.trim() || !(valor > 0)) return Alert.alert('Revisa', 'Escribe el servicio y su precio.');
    setOcupado(true);
    const datos = { nombre: servicio.trim(), precio: valor, duracion_min: duracion };
    const { error } = editando
      ? await supabase.from('servicios').update(datos).eq('id', editando)
      : await supabase.from('servicios').insert({ ...datos, negocio_id: negocio.id });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    limpiarServicio();
    cargar();
  }

  async function borrarServicio() {
    const { error } = await supabase.from('servicios').delete().eq('id', editando);
    if (error) {
      const mensaje = error.code === '23503' ? 'Este servicio ya tiene citas. Puedes editarlo.' : error.message;
      return Alert.alert('No se pudo borrar', mensaje);
    }
    limpiarServicio();
    cargar();
  }

  async function pausar(valor: boolean) {
    if (!negocio) return;
    setOcupado(true);
    const { error } = await supabase.rpc('pausar_negocio', { p_negocio: negocio.id, p_pausar: valor });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo cambiar', error.message);
    setNegocio({ ...negocio, pausado: valor });
    Alert.alert(valor ? 'Negocio pausado' : 'Negocio visible',
      valor ? 'Ya no aparece ni recibe reservaciones nuevas. Tus citas apartadas siguen en pie.' : 'Los clientes ya pueden verte y reservar.');
  }

  function eliminarNegocio() {
    if (!negocio) return;
    const id = negocio.id;
    Alert.alert('¿Eliminar tu negocio?', 'Esta acción es definitiva y no podrás recuperarlo desde la app. Si solo quieres descansar, mejor páusalo.', [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.rpc('eliminar_negocio', { p_negocio: id });
          if (error) return Alert.alert('No se pudo eliminar', error.message);
          Alert.alert('Negocio eliminado', 'Ya no aparece en SERVI.');
          onEliminado();
        },
      },
    ]);
  }

  function cancelarCita(id: number, manual: boolean) {
    Alert.alert('¿Cancelar esta cita?', manual ? 'El horario quedará libre.' : 'El cliente recibirá el 100% de su anticipo.', [
      { text: 'Conservar', style: 'cancel' },
      {
        text: 'Cancelar cita', style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.rpc('cancelar_cita', { p_cita: id });
          if (error) return Alert.alert('No se pudo cancelar', error.message);
          cargar();
        },
      },
    ]);
  }

  if (!usuario) {
    return (
      <>
        <Text style={s.titulo}>Registra tu negocio</Text>
        <Pressable style={s.boton} onPress={onEntrar}>
          <Text style={s.textoBoton}>Inicia sesión para continuar</Text>
        </Pressable>
      </>
    );
  }

  if (cargando) return <ActivityIndicator color={c.verde} />;
  if (fallo) return <Text style={s.textoCancelar}>No se pudo cargar: {fallo}</Text>;

  if (!negocio) {
    const opciones = categorias.filter(x => limpiar(x.nombre).includes(limpiar(buscar))).slice(0, 8);
    return (
      <>
        <Text style={s.titulo}>Registra tu negocio</Text>
        <Text style={s.gris}>Recibes el 70% del anticipo de cada reservación.</Text>
        {TIPOS.map(([id, titulo, texto]) => (
          <Pressable key={id} style={[s.opcion, tipo === id && s.elegida]} onPress={() => setTipo(id)}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[s.blanco, { fontWeight: '700' }]}>{titulo}</Text>
              <Text style={s.gris}>{texto}</Text>
            </View>
            <Ionicons name={tipo === id ? 'radio-button-on' : 'radio-button-off'} size={22} color={c.verde} />
          </Pressable>
        ))}
        <TextInput style={s.buscador} placeholder="Nombre del negocio" placeholderTextColor="#64748b" value={nombre} onChangeText={setNombre} />

        <Text style={s.subtitulo}>Categoría: {categoria || 'sin elegir'}</Text>
        <TextInput style={s.buscador} placeholder="Busca tu categoría" placeholderTextColor="#64748b" value={buscar} onChangeText={setBuscar} />
        <View style={s.horas}>
          {opciones.map(x => (
            <Pressable key={x.nombre} style={[s.chip, { flexDirection: 'row', gap: 6, alignItems: 'center' }, categoria === x.nombre && s.elegida]} onPress={() => setCategoria(x.nombre)}>
              <MaterialCommunityIcons name={x.icono as any} size={18} color={c.verde} />
              <Text style={s.blanco}>{x.nombre}</Text>
            </Pressable>
          ))}
        </View>

        <TextInput style={s.buscador} placeholder={TIPOS.find(x => x[0] === tipo)![3]} placeholderTextColor="#64748b" value={direccion} onChangeText={setDireccion} />
        {tipo === 'casa' && (
          <TextInput style={s.buscador} placeholder="Dirección exacta (privada)" placeholderTextColor="#64748b" value={exacta} onChangeText={setExacta} multiline />
        )}
        <TextInput style={s.buscador} placeholder="Teléfono (10 dígitos)" placeholderTextColor="#64748b" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
        <Pressable disabled={ocupado} style={s.boton} onPress={registrar}>
          <Text style={s.textoBoton}>{ocupado ? 'Enviando…' : 'Registrar negocio'}</Text>
        </Pressable>
      </>
    );
  }

  // La agenda va de la más cercana a la más lejana; el historial, al revés
  const agenda = citas.filter(x => x.estado === 'confirmada' && finDe(x) > Date.now()).reverse();
  const historial = citas.filter(x => !agenda.includes(x));
  const esHoy = (x: Cita) => new Date(x.fecha).toDateString() === new Date().toDateString();
  const hoy = agenda.filter(esHoy);
  const despues = agenda.filter(x => !esHoy(x));

  function tarjetaCita(cita: Cita) {
    const d = new Date(cita.fecha);
    const perfil = cita.manual ? undefined : perfiles.find(p => p.cita_id === cita.id);
    const activa = cita.estado === 'confirmada' && finDe(cita) > Date.now();
    const enCurso = activa && d.getTime() <= Date.now();
    return (
      <View key={cita.id} style={[s.tarjeta, s.info]}>
        <Text style={s.nombre}>{d.getDate()}/{d.getMonth() + 1} · {hm(d)}{cita.fin ? ' a ' + hm(new Date(cita.fin)) : ''}</Text>
        <Text style={s.gris}>{cita.servicios?.nombre}</Text>
        {activa && cita.reprogramada > 0 && <Text style={s.verde}>El cliente cambió la hora</Text>}
        {activa && !cita.manual && negocio!.tipo !== 'local' && <DireccionCita s={s} cita={cita.id} />}
        <Pressable style={[s.fila, { justifyContent: 'flex-start' }]} onPress={() => setAbierto(abierto === cita.id ? null : cita.id)}>
          {perfil?.avatar ? (
            <Image source={{ uri: perfil.avatar }} style={{ width: 48, height: 48, borderRadius: 24 }} />
          ) : (
            <Ionicons name="person-circle" size={48} color={c.verde} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={s.blanco}>{cita.cliente_nombre ?? 'Cita anterior, sin datos'}</Text>
            {cita.manual && <Text style={s.gris}>Anotada por ti</Text>}
            {!!perfil && <Text style={s.verde}>{abierto === cita.id ? 'Ocultar perfil' : 'Ver perfil'}</Text>}
          </View>
        </Pressable>
        {abierto === cita.id && !!perfil && (
          <View style={{ alignItems: 'center', gap: 8 }}>
            {!!perfil.avatar && <Image source={{ uri: perfil.avatar }} style={{ width: 160, height: 160, borderRadius: 80 }} />}
            <Text style={s.gris}>Citas anteriores contigo: {perfil.visitas}</Text>
            <Text style={s.gris}>Cancelaciones del cliente contigo: {perfil.canceladas}</Text>
          </View>
        )}
        {!!cita.cliente_telefono && activa && (
          <View style={s.fila}>
            <Pressable style={[s.boton, { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 8, backgroundColor: '#4f46e5' }]}
              onPress={() => Linking.openURL(`tel:${cita.cliente_telefono?.replace(/[^\d+]/g, '')}`)}>
              <Ionicons name="call" size={20} color="#fff" />
              <Text style={[s.textoBoton, { color: '#fff' }]}>Llamar</Text>
            </Pressable>
            <Pressable style={[s.boton, { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 8, backgroundColor: '#25D366' }]}
              onPress={() => {
                const numero = cita.cliente_telefono!.replace(/\D/g, '');
                const mensaje = `Hola ${cita.cliente_nombre ?? ''}, te escribo de ${negocio!.nombre} sobre tu cita del ${d.getDate()}/${d.getMonth() + 1} a las ${d.getHours()}:00.`;
                Linking.openURL(`https://wa.me/${numero.length === 10 ? '52' + numero : numero}?text=${encodeURIComponent(mensaje)}`);
              }}>
              <Ionicons name="logo-whatsapp" size={20} color="#ffffff" />
              <Text style={s.textoBoton}>WhatsApp</Text>
            </Pressable>
          </View>
        )}
        {enCurso && <Text style={s.verde}>En curso</Text>}
        {activa && !enCurso && (
          <Pressable style={s.cancelar} onPress={() => cancelarCita(cita.id, cita.manual)}>
            <Text style={s.textoCancelar}>Cancelar cita</Text>
          </Pressable>
        )}
        {!activa && (
          <Text style={cita.estado === 'confirmada' ? s.gris : s.textoCancelar}>
            {cita.estado === 'confirmada' ? 'Terminada' : 'Cancelada'}
          </Text>
        )}
      </View>
    );
  }

  const diasProximos = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
  const servicioElegido = negocio.servicios.find(x => x.id === mServicio);
  const inicioDe = (h: number) => {
    const d = new Date(diasProximos[mDia]);
    d.setHours(h, 0, 0, 0);
    return d;
  };
  // Horas donde el servicio cabe completo y no choca con otra cita
  const libres = !servicioElegido || negocio.descansos.includes(diasProximos[mDia].getDay()) ? [] : negocio.horas.filter(h => {
    const inicio = inicioDe(h).getTime();
    const final = inicio + servicioElegido.duracion_min * 60000;
    const cabe = Array.from({ length: Math.ceil(servicioElegido.duracion_min / 60) }, (_, i) => h + i).every(x => negocio.horas.includes(x));
    // Momentos a revisar: el inicio y cada cita que empiece mientras dura esta
    const momentos = [
      inicio,
      ...Array.from({ length: Math.ceil(servicioElegido.duracion_min / 60) - 1 }, (_, i) => inicio + (i + 1) * 3600000),
      ...agenda.map(x => new Date(x.fecha).getTime()).filter(m => m > inicio && m < final),
    ];
    const llena = momentos.some(m => agenda.filter(x => new Date(x.fecha).getTime() <= m && finDe(x) > m).length >= personasA(new Date(m).getHours()));
    return cabe && !llena && inicio + 3600000 > Date.now();
  });

  async function agendar() {
    if (mNombre.trim().length < 2 || !servicioElegido || mHora === null) {
      return Alert.alert('Faltan datos', 'Escribe el nombre y elige servicio, día y hora.');
    }
    setOcupado(true);
    const { error } = await supabase.rpc('agendar_cita_manual', {
      p_servicio: servicioElegido.id, p_fecha: inicioDe(mHora).toISOString(), p_nombre: mNombre.trim(), p_telefono: mTelefono.trim(),
    });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo agendar', error.message);
    Keyboard.dismiss();
    setAgendando(false);
    setMNombre('');
    setMTelefono('');
    setMHora(null);
    cargar();
  }

  const formulario = !agendando ? (
    <Pressable style={s.boton} onPress={() => setAgendando(true)}>
      <Text style={s.textoBoton}>Agendar cita</Text>
    </Pressable>
  ) : (
    <View style={[s.tarjeta, s.info]}>
      <Text style={s.nombre}>Nueva cita</Text>
      <TextInput style={s.buscador} placeholder="Nombre del cliente" placeholderTextColor="#64748b" value={mNombre} onChangeText={setMNombre} />
      <TextInput style={s.buscador} placeholder="Teléfono (opcional)" placeholderTextColor="#64748b" value={mTelefono} onChangeText={setMTelefono} keyboardType="phone-pad" />

      <Text style={s.gris}>Servicio</Text>
      {!negocio.servicios.length && <Text style={s.gris}>Primero agrega un servicio en Ajustes.</Text>}
      <View style={s.horas}>
        {negocio.servicios.map(x => (
          <Pressable key={x.id} style={[s.chip, mServicio === x.id && s.elegida]} onPress={() => { setMServicio(x.id); setMHora(null); }}>
            <Text style={s.blanco}>{x.nombre}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.gris}>Día</Text>
      <View style={s.horas}>
        {diasProximos.map((d, i) => (
          <Pressable key={i} style={[s.chip, mDia === i && s.elegida]} onPress={() => { setMDia(i); setMHora(null); }}>
            <Text style={s.blanco}>{i === 0 ? 'Hoy' : `${d.getDate()}/${d.getMonth() + 1}`}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.gris}>Hora</Text>
      <View style={s.horas}>
        {libres.map(h => (
          <Pressable key={h} style={[s.chip, mHora === h && s.elegida]} onPress={() => setMHora(h)}>
            <Text style={s.blanco}>{h}:00</Text>
          </Pressable>
        ))}
      </View>
      {!libres.length && <Text style={s.gris}>{servicioElegido ? 'No hay horas libres ese día.' : 'Elige un servicio para ver las horas.'}</Text>}

      <Pressable disabled={ocupado} style={s.boton} onPress={agendar}>
        <Text style={s.textoBoton}>{ocupado ? 'Guardando…' : 'Guardar cita'}</Text>
      </Pressable>
      <Pressable disabled={ocupado} style={s.chip} onPress={() => setAgendando(false)}>
        <Text style={[s.blanco, { textAlign: 'center' }]}>Salir sin guardar</Text>
      </Pressable>
    </View>
  );

  const pestanas = (
    <View style={{ flexDirection: 'row' }}>
      {([['agenda', 'Agenda'], ['historial', 'Historial'], ['ganancias', 'Ganancias'], ['ajustes', 'Ajustes']] as const).map(([id, titulo]) => (
        <Pressable key={id} onPress={() => setVista(id)}
          style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderColor: vista === id ? c.texto : c.borde }}>
          <Text style={vista === id ? s.blanco : s.gris}>{titulo}</Text>
        </Pressable>
      ))}
    </View>
  );

  if (vista !== 'ajustes') {
    return (
      <>
        <Text style={s.titulo}>{negocio.nombre}</Text>
        {pestanas}
        {(!negocio.aprobado || negocio.suspendido) && <Text style={s.textoCancelar}>Tu negocio no está visible. Revisa Ajustes.</Text>}
        {vista === 'ganancias' ? (
          <Ganancias s={s} negocio={negocio.id} />
        ) : vista === 'agenda' ? (
          <>
            {formulario}
            {!agenda.length && <Text style={s.gris}>No tienes citas por atender.</Text>}
            {hoy.length > 0 && <Text style={s.subtitulo}>Hoy</Text>}
            {hoy.map(tarjetaCita)}
            {despues.length > 0 && <Text style={s.subtitulo}>Próximos días</Text>}
            {despues.map(tarjetaCita)}
          </>
        ) : (
          <>
            {!historial.length && <Text style={s.gris}>Todavía no hay historial.</Text>}
            {historial.map(tarjetaCita)}
          </>
        )}
      </>
    );
  }

  return (
    <>
      {pestanas}
      <View style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: c.tarjeta }}>
        {negocio.foto ? (
          <Image source={{ uri: negocio.foto }} style={s.imagen} />
        ) : (
          <View style={[s.foto, { height: 180 }]}>
            <Ionicons name="image-outline" size={48} color={c.suave} />
          </View>
        )}
        <Pressable disabled={ocupado} onPress={subirFoto}
          style={{ position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 99, paddingHorizontal: 14, paddingVertical: 9 }}>
          <Ionicons name={ocupado ? 'hourglass' : 'camera'} size={16} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{negocio.foto ? 'Cambiar foto' : 'Subir foto'}</Text>
        </Pressable>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={s.titulo}>{negocio.nombre}</Text>
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6,
          backgroundColor: negocio.aprobado ? (negocio.pausado ? '#475569' : '#15803d') : negocio.rechazado ? '#b91c1c' : '#b45309' }}>
          <Ionicons name={negocio.aprobado ? (negocio.pausado ? 'pause-circle' : 'checkmark-circle') : negocio.rechazado ? 'close-circle' : 'time'} size={16} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
            {negocio.aprobado ? (negocio.pausado ? 'Pausado: no apareces' : 'Visible para los clientes') : negocio.rechazado ? 'No aprobado' : 'En revisión'}
          </Text>
        </View>
        {negocio.suspendido && <Text style={s.textoCancelar}>Suspendido por reportes de clientes. No apareces ni recibes reservas mientras SERVI lo revisa.</Text>}
        {negocio.rechazado && !!negocio.motivo && <Text style={s.textoCancelar}>{negocio.motivo}</Text>}
      </View>

      {negocio.aprobado && (
        <View style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }]}>
          <Ionicons name={negocio.pausado ? 'eye-off-outline' : 'eye-outline'} size={24} color={c.verde} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.blanco, { fontWeight: '700' }]}>Recibir reservaciones</Text>
            <Text style={s.gris}>Apágalo para ocultar tu negocio un tiempo.</Text>
          </View>
          <Switch value={!negocio.pausado} disabled={ocupado} onValueChange={v => pausar(!v)} trackColor={{ true: '#0a84ff', false: '#64748b' }} thumbColor="#fff" />
        </View>
      )}

      <View style={s.tarjeta}>
        <Pressable onPress={() => (editandoDatos ? setEditandoDatos(false) : abrirDatos())} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
          <Ionicons name="create-outline" size={24} color={c.verde} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.blanco, { fontWeight: '700' }]}>Editar datos del negocio</Text>
            <Text style={s.gris}>{negocio.aprobado ? 'Teléfono' : 'Nombre, dirección y teléfono'}</Text>
          </View>
          <Ionicons name={editandoDatos ? 'chevron-up' : 'chevron-forward'} size={20} color={c.suave} />
        </Pressable>
        {editandoDatos && (
          <View style={{ gap: 12, padding: 16, borderTopWidth: 1, borderColor: c.borde }}>
            {!negocio.aprobado && (
              <TextInput style={s.buscador} placeholder="Nombre del negocio" placeholderTextColor="#64748b" value={nombre} onChangeText={setNombre} />
            )}
            {!negocio.aprobado && (
              <TextInput style={s.buscador} placeholder="Dirección en Tapachula" placeholderTextColor="#64748b" value={direccion} onChangeText={setDireccion} />
            )}
            <TextInput style={s.buscador} placeholder="Teléfono (10 dígitos)" placeholderTextColor="#64748b" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
            <Pressable disabled={ocupado} style={s.boton} onPress={guardarDatosNegocio}>
              <Text style={s.textoBoton}>{ocupado ? 'Guardando…' : 'Guardar datos'}</Text>
            </Pressable>
            <Pressable style={s.chip} onPress={() => setEditandoDatos(false)}>
              <Text style={[s.blanco, { textAlign: 'center' }]}>Salir sin cambios</Text>
            </Pressable>
          </View>
        )}
      </View>
      <Text style={[s.gris, { fontSize: 12 }]}>Como dueño, los clientes ven tu nombre corto y tu foto de perfil. No ven tu correo.</Text>

      <Text style={s.subtitulo}>Mis trabajos ({negocio.fotos_negocio.length}/6)</Text>
      {negocio.fotos_negocio.length > 0 && <Text style={s.gris}>Toca una foto para quitarla.</Text>}
      <View style={s.horas}>
        {negocio.fotos_negocio.map(f => (
          <Pressable key={f.id} onPress={() => quitarTrabajo(f.id)}>
            <Image source={{ uri: f.url }} style={{ width: 100, height: 100, borderRadius: 14 }} />
          </Pressable>
        ))}
      </View>
      {negocio.fotos_negocio.length < 6 && (
        <Pressable disabled={ocupado} style={s.chip} onPress={agregarTrabajo}>
          <Text style={[s.verde, { textAlign: 'center' }]}>{ocupado ? 'Un momento…' : 'Agregar foto de un trabajo'}</Text>
        </Pressable>
      )}

      <Text style={s.subtitulo}>Verificación</Text>
      <Text style={s.gris}>El nombre del responsable solo lo ves tú y el administrador de SERVI.</Text>
      <TextInput style={s.buscador} placeholder="Nombre completo del responsable" placeholderTextColor="#64748b" value={responsable} onChangeText={setResponsable} />
      <Pressable disabled={ocupado} style={s.chip} onPress={guardarResponsable}>
        <Text style={[s.verde, { textAlign: 'center' }]}>Guardar responsable</Text>
      </Pressable>
      {negocio.tipo === 'casa' && (
        <>
          <TextInput style={s.buscador} placeholder="Dirección exacta (privada)" placeholderTextColor="#64748b" value={exacta} onChangeText={setExacta} multiline />
          <Pressable style={s.chip} onPress={async () => {
            const { error } = await supabase.from('negocios_privado').upsert({ negocio_id: negocio.id, direccion_exacta: exacta.trim() });
            Alert.alert(error ? 'No se pudo guardar' : 'Listo', error ? error.message : 'Dirección guardada.');
          }}>
            <Text style={[s.verde, { textAlign: 'center' }]}>Guardar dirección privada</Text>
          </Pressable>
        </>
      )}
      {negocio.tipo !== 'domicilio' && (
      <>
      <Text style={s.subtitulo}>Ubicación</Text>
      <Text style={s.gris}>
        {negocio.aprobado
          ? 'Para cambiarla debes estar en el local. Puedes hacerlo una vez cada 30 días; otros cambios grandes se revisan.'
          : 'Marca dónde está tu negocio. Puedes buscar la dirección o mover el mapa.'}
      </Text>
      {enRevision && <Text style={s.verde}>Tienes un cambio de ubicación en revisión.</Text>}
      {negocio.lat !== null && negocio.lng !== null && (
        <View style={s.mapa}>
          <MapView
            key={`${negocio.lat},${negocio.lng}`}
            style={{ flex: 1 }}
            initialRegion={{ latitude: negocio.lat, longitude: negocio.lng, latitudeDelta: 0.008, longitudeDelta: 0.008 }}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
          >
            <Marker coordinate={{ latitude: negocio.lat, longitude: negocio.lng }} title={negocio.nombre} />
          </MapView>
        </View>
      )}
      <Pressable disabled={ocupado} style={s.chip} onPress={abrirMapa}>
        <Text style={[s.verde, { textAlign: 'center' }]}>{negocio.lat !== null && negocio.lng !== null ? 'Cambiar ubicación' : 'Elegir ubicación en el mapa'}</Text>
      </Pressable>
      <Modal visible={!!nuevo} transparent animationType="fade" onRequestClose={() => { if (!ocupado) setNuevo(null); }}>
        <ScrollView style={{ backgroundColor: 'rgba(0,0,0,0.65)' }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
          <View style={[s.tarjeta, s.info]}>
            <Text style={s.nombre}>Confirma tu ubicación</Text>
            <Text style={s.gris}>{negocio.tipo === 'casa' ? 'Esto se verá en público: escribe solo tu colonia.' : 'Esta dirección es la que verán tus clientes. Corrígela y agrega referencias.'}</Text>
            <TextInput style={s.buscador} placeholder="Dirección y referencias" placeholderTextColor="#64748b" value={nuevaDireccion} onChangeText={setNuevaDireccion} multiline />
            <Pressable disabled={ocupado} style={s.boton} onPress={confirmarUbicacion}>
              <Text style={s.textoBoton}>{ocupado ? 'Verificando…' : 'Confirmar ubicación'}</Text>
            </Pressable>
            <Pressable disabled={ocupado} style={s.chip} onPress={() => setNuevo(null)}>
              <Text style={[s.blanco, { textAlign: 'center' }]}>Salir sin cambios</Text>
            </Pressable>
          </View>
        </ScrollView>
      </Modal>
      <SelectorUbicacion visible={enMapa} titulo="Ubicación de tu negocio" inicial={punto} s={s} c={c}
        onCerrar={() => setEnMapa(false)} onElegir={elegirPunto} />
      </>
      )}

      <Text style={s.subtitulo}>Mis servicios</Text>
      {!negocio.servicios.length && <Text style={s.gris}>Agrega tu primer servicio.</Text>}
      {negocio.servicios.map(x => (
        <Pressable key={x.id} style={[s.opcion, editando === x.id && s.elegida]}
          onPress={() => { setEditando(x.id); setServicio(x.nombre); setPrecio(String(x.precio)); setDuracion(x.duracion_min); }}>
          <View style={{ flex: 1 }}>
            <Text style={s.blanco}>{x.nombre}</Text>
            <Text style={s.gris}>{duracionTexto(x.duracion_min)}</Text>
          </View>
          <Text style={s.blanco}>${x.precio}  <Ionicons name="pencil" size={15} color={c.verde} /></Text>
        </Pressable>
      ))}

      <TextInput style={s.buscador} placeholder="Servicio (ej. Corte de cabello)" placeholderTextColor="#64748b" value={servicio} onChangeText={setServicio} />
      <TextInput style={s.buscador} placeholder="Precio en pesos" placeholderTextColor="#64748b" value={precio} onChangeText={setPrecio} keyboardType="decimal-pad" />
      <Text style={s.gris}>¿Cuánto dura este servicio? Ese tiempo se bloquea para otros clientes.</Text>
      <View style={s.horas}>
        {OPCIONES.map(m => (
          <Pressable key={m} style={[s.chip, duracion === m && s.elegida]} onPress={() => setDuracion(m)}>
            <Text style={s.blanco}>{duracionTexto(m)}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable disabled={ocupado} style={s.boton} onPress={guardarServicio}>
        <Text style={s.textoBoton}>{editando ? 'Guardar cambios' : 'Agregar servicio'}</Text>
      </Pressable>
      {editando !== null && (
        <View style={s.fila}>
          <Pressable style={s.chip} onPress={limpiarServicio}><Text style={s.blanco}>Salir sin cambios</Text></Pressable>
          <Pressable style={s.cancelar} onPress={borrarServicio}><Text style={s.textoCancelar}>Borrar servicio</Text></Pressable>
        </View>
      )}

      <Text style={s.subtitulo}>Mis horarios</Text>
      <Text style={s.gris}>Pon cuántas personas atienden en cada hora, con + y −. En 0 está cerrado. Aplica para todos los días que abres.</Text>
      <View style={s.tarjeta}>
        {Array.from({ length: 15 }, (_, i) => i + 7).map(h => {
          const n = personasA(h);
          return (
            <View key={h} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 6, borderBottomWidth: h < 21 ? 1 : 0, borderColor: c.borde }}>
              <Text style={[s.blanco, { width: 48, fontWeight: '700' }]}>{h}:00</Text>
              <Text style={[n ? s.blanco : s.gris, { flex: 1 }]}>{n === 0 ? 'Cerrado' : n === 1 ? '1 persona' : `${n} personas`}</Text>
              <Pressable disabled={ocupado || n === 0} onPress={() => cambiarPersonas(h, n - 1)} accessibilityLabel={`Menos personas a las ${h}`} style={{ padding: 6, opacity: n === 0 ? 0.3 : 1 }}>
                <Ionicons name="remove-circle-outline" size={30} color={c.verde} />
              </Pressable>
              <Pressable disabled={ocupado || n === 20} onPress={() => cambiarPersonas(h, n + 1)} accessibilityLabel={`Más personas a las ${h}`} style={{ padding: 6 }}>
                <Ionicons name="add-circle-outline" size={30} color={c.verde} />
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={[s.tarjeta, s.info]}>
        <Text style={s.nombre}>Así quedó tu día</Text>
        {!negocio.horas.length && <Text style={s.gris}>Todavía no tienes horas abiertas.</Text>}
        {negocio.horas.reduce<{ de: number; a: number; n: number }[]>((tramos, h) => {
          // Junta las horas seguidas que tienen las mismas personas
          const ultimo = tramos[tramos.length - 1];
          if (ultimo && ultimo.a === h && ultimo.n === personasA(h)) ultimo.a = h + 1;
          else tramos.push({ de: h, a: h + 1, n: personasA(h) });
          return tramos;
        }, []).map(x => (
          <View key={x.de} style={s.fila}>
            <Text style={s.blanco}>{x.de}:00 a {x.a}:00</Text>
            <Text style={s.verde}>{x.n === 1 ? '1 persona' : `${x.n} personas`}</Text>
          </View>
        ))}
      </View>

      <Text style={s.subtitulo}>Días de descanso</Text>
      <Text style={s.gris}>Toca los días en los que no abres. Las citas ya reservadas no se cancelan solas.</Text>
      <View style={s.horas}>
        {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((nombreDia, i) => (
          <Pressable key={nombreDia} disabled={ocupado} style={[s.chip, negocio.descansos.includes(i) && s.elegida]} onPress={() => cambiarDescanso(i)}>
            <Text style={s.blanco}>{nombreDia}</Text>
          </Pressable>
        ))}
      </View>

      <DiasBloqueados s={s} negocio={negocio.id} />

      <View style={{ height: 1, backgroundColor: c.borde, marginTop: 16 }} />
      <Pressable style={s.cancelar} onPress={eliminarNegocio}>
        <Text style={s.textoCancelar}>Eliminar mi negocio</Text>
      </Pressable>
    </>
  );
}