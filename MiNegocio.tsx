import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';
import SelectorUbicacion, { Punto } from './SelectorUbicacion';

type Negocio = {
  id: number;
  nombre: string;
  categoria: string;
  aprobado: boolean;
  rechazado: boolean;
  motivo: string | null;
  foto: string | null;
  horas: number[];
  descansos: number[];
  fotos_negocio: { id: number; url: string }[];
  servicios: { id: number; nombre: string; precio: number; duracion_min: number }[];
};
type Cita = {
  id: number;
  fecha: string;
  estado: string;
  cliente_nombre: string | null;
  cliente_telefono: string | null;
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
};

const limpiar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const OPCIONES = [30, 60, 90, 120, 180, 240, 360, 480];
const duracionTexto = (min: number) => {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};
const hm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

export default function MiNegocio({ usuario, categorias, s, c, onEntrar }: Props) {
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [negocio, setNegocio] = useState<Negocio | null>(null);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [fallo, setFallo] = useState('');
  const [perfiles, setPerfiles] = useState<Perfil[]>([]);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [responsable, setResponsable] = useState('');

  // Datos para registrar el negocio
  const [nombre, setNombre] = useState('');
  const [buscar, setBuscar] = useState('');
  const [categoria, setCategoria] = useState('');
  const [direccion, setDireccion] = useState('');
  const [telefono, setTelefono] = useState('');

  const [editandoDatos, setEditandoDatos] = useState(false);

  const [enMapa, setEnMapa] = useState(false);
  const [punto, setPunto] = useState<Punto | null>(null);

  // Datos de un servicio
  const [editando, setEditando] = useState<number | null>(null);
  const [servicio, setServicio] = useState('');
  const [precio, setPrecio] = useState('');
  const [duracion, setDuracion] = useState(60);

  async function cargar() {
    if (!usuario) return setCargando(false);
    const { data, error } = await supabase
      .from('negocios')
      .select('id, nombre, categoria, aprobado, rechazado, motivo, foto, horas, descansos, fotos_negocio(id, url), servicios(id, nombre, precio, duracion_min)')
      .eq('dueno', usuario)
      .limit(1);
    if (error) {
      setFallo(error.message);
      return setCargando(false);
    }
    const mio = (data?.[0] ?? null) as unknown as Negocio | null;
    setNegocio(mio);
    if (mio) {
      const privado = await supabase.from('negocios_privado').select('responsable').eq('negocio_id', mio.id).maybeSingle();
      if (privado.data) setResponsable(privado.data.responsable);
      const respuesta = await supabase
        .from('citas')
        .select('id, fecha, fin, estado, cliente_nombre, cliente_telefono, servicios(nombre)')
        .eq('negocio_id', mio.id)
        .gte('fecha', new Date().toISOString())
        .order('fecha');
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
    setOcupado(true);
    const { error } = await supabase.from('negocios').insert({
      nombre: nombre.trim(), categoria, direccion: direccion.trim(), telefono: telefono.trim(),
    });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo registrar', error.message);
    Keyboard.dismiss();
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
    if (!nombre.trim() || !direccion.trim() || telefono.replace(/\D/g, '').length < 10) {
      return Alert.alert('Faltan datos', 'Escribe nombre, dirección y un teléfono de 10 dígitos.');
    }
    // El nombre de un negocio ya aprobado no se cambia desde aquí
    const contacto = { direccion: direccion.trim(), telefono: telefono.trim() };
    const datos = negocio.aprobado ? contacto : { ...contacto, nombre: nombre.trim() };
    setOcupado(true);
    const { error } = await supabase.from('negocios').update(datos).eq('id', negocio.id);
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    Keyboard.dismiss();
    setEditandoDatos(false);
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

  async function cambiarHora(h: number) {
    if (!negocio) return;
    const horas = negocio.horas.includes(h)
      ? negocio.horas.filter(x => x !== h)
      : [...negocio.horas, h].sort((a, b) => a - b);
    setOcupado(true);
    const { error } = await supabase.from('negocios').update({ horas }).eq('id', negocio.id);
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar el horario', error.message);
    setNegocio({ ...negocio, horas });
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

  async function guardarUbicacion(p: Punto) {
    if (!negocio) return;
    setEnMapa(false);
    setOcupado(true);
    const { error } = await supabase.from('negocios').update({ lat: p.lat, lng: p.lng }).eq('id', negocio.id);
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    Alert.alert('Listo', 'Ubicación guardada.');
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

  function cancelarCita(id: number) {
    Alert.alert('¿Cancelar esta cita?', 'El cliente recibirá el 100% de su anticipo.', [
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

        <TextInput style={s.buscador} placeholder="Dirección en Tapachula" placeholderTextColor="#64748b" value={direccion} onChangeText={setDireccion} />
        <TextInput style={s.buscador} placeholder="Teléfono (10 dígitos)" placeholderTextColor="#64748b" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
        <Pressable disabled={ocupado} style={s.boton} onPress={registrar}>
          <Text style={s.textoBoton}>{ocupado ? 'Enviando…' : 'Registrar negocio'}</Text>
        </Pressable>
      </>
    );
  }

  return (
    <>
      <Text style={s.titulo}>{negocio.nombre}</Text>
      <Text style={negocio.rechazado ? s.textoCancelar : s.verde}>
        {negocio.aprobado ? 'Visible para los clientes' : negocio.rechazado ? `No aprobado: ${negocio.motivo}` : 'En revisión'}
      </Text>

      {!editandoDatos ? (
        <Pressable style={s.chip} onPress={abrirDatos}>
          <Text style={[s.verde, { textAlign: 'center' }]}>Editar datos del negocio</Text>
        </Pressable>
      ) : (
        <>
          {!negocio.aprobado && (
            <TextInput style={s.buscador} placeholder="Nombre del negocio" placeholderTextColor="#64748b" value={nombre} onChangeText={setNombre} />
          )}
          <TextInput style={s.buscador} placeholder="Dirección en Tapachula" placeholderTextColor="#64748b" value={direccion} onChangeText={setDireccion} />
          <TextInput style={s.buscador} placeholder="Teléfono (10 dígitos)" placeholderTextColor="#64748b" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
          <Pressable disabled={ocupado} style={s.boton} onPress={guardarDatosNegocio}>
            <Text style={s.textoBoton}>{ocupado ? 'Guardando…' : 'Guardar datos'}</Text>
          </Pressable>
          <Pressable style={s.chip} onPress={() => setEditandoDatos(false)}>
            <Text style={[s.blanco, { textAlign: 'center' }]}>Salir sin cambios</Text>
          </Pressable>
        </>
      )}

      {!!negocio.foto && <Image source={{ uri: negocio.foto }} style={[s.imagen, { borderRadius: 24 }]} />}
      <Pressable disabled={ocupado} style={s.chip} onPress={subirFoto}>
        <Text style={[s.verde, { textAlign: 'center' }]}>
          {ocupado ? 'Un momento…' : negocio.foto ? 'Cambiar foto' : 'Subir foto de mi negocio'}
        </Text>
      </Pressable>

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
      <Text style={s.gris}>Marca dónde está tu negocio. Puedes buscar la dirección o mover el mapa.</Text>
      <Pressable disabled={ocupado} style={s.chip} onPress={abrirMapa}>
        <Text style={[s.verde, { textAlign: 'center' }]}>Elegir ubicación en el mapa</Text>
      </Pressable>
      <SelectorUbicacion visible={enMapa} titulo="Ubicación de tu negocio" inicial={punto} s={s} c={c}
        onCerrar={() => setEnMapa(false)} onElegir={guardarUbicacion} />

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
      <Text style={s.gris}>Toca las horas en las que atiendes, para todos los días. Un servicio largo solo se puede reservar si cabe completo en tus horas abiertas.</Text>
      <View style={s.horas}>
        {Array.from({ length: 15 }, (_, i) => i + 7).map(h => (
          <Pressable key={h} disabled={ocupado} style={[s.chip, negocio.horas.includes(h) && s.elegida]} onPress={() => cambiarHora(h)}>
            <Text style={s.blanco}>{h}:00</Text>
          </Pressable>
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

      <Text style={s.subtitulo}>Próximas citas</Text>
      {!citas.length && <Text style={s.gris}>Todavía no hay citas.</Text>}
      {citas.map(cita => {
        const d = new Date(cita.fecha);
        const perfil = perfiles.find(p => p.cita_id === cita.id);
        return (
          <View key={cita.id} style={[s.tarjeta, s.info]}>
            <Text style={s.nombre}>{d.getDate()}/{d.getMonth() + 1} · {hm(d)}{cita.fin ? ' a ' + hm(new Date(cita.fin)) : ''}</Text>
            <Text style={s.gris}>{cita.servicios?.nombre}</Text>
            <Pressable style={[s.fila, { justifyContent: 'flex-start' }]} onPress={() => setAbierto(abierto === cita.id ? null : cita.id)}>
              {perfil?.avatar ? (
                <Image source={{ uri: perfil.avatar }} style={{ width: 48, height: 48, borderRadius: 24 }} />
              ) : (
                <Ionicons name="person-circle" size={48} color={c.verde} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={s.blanco}>{cita.cliente_nombre ?? 'Cita anterior, sin datos'}</Text>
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
            {!!cita.cliente_telefono && cita.estado === 'confirmada' && (
              <View style={s.fila}>
                <Pressable style={[s.boton, { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 8, backgroundColor: '#4f46e5' }]}
                  onPress={() => Linking.openURL(`tel:${cita.cliente_telefono?.replace(/[^\d+]/g, '')}`)}>
                  <Ionicons name="call" size={20} color="#fff" />
                  <Text style={[s.textoBoton, { color: '#fff' }]}>Llamar</Text>
                </Pressable>
                <Pressable style={[s.boton, { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 8, backgroundColor: '#25D366' }]}
                  onPress={() => {
                    const numero = cita.cliente_telefono!.replace(/\D/g, '');
                    const mensaje = `Hola ${cita.cliente_nombre ?? ''}, te escribo de ${negocio.nombre} sobre tu cita del ${d.getDate()}/${d.getMonth() + 1} a las ${d.getHours()}:00.`;
                    Linking.openURL(`https://wa.me/${numero.length === 10 ? '52' + numero : numero}?text=${encodeURIComponent(mensaje)}`);
                  }}>
                  <Ionicons name="logo-whatsapp" size={20} color="#ffffff" />
                  <Text style={s.textoBoton}>WhatsApp</Text>
                </Pressable>
              </View>
            )}
            {cita.estado === 'confirmada' ? (
              <Pressable style={s.cancelar} onPress={() => cancelarCita(cita.id)}>
                <Text style={s.textoCancelar}>Cancelar cita</Text>
              </Pressable>
            ) : (
              <Text style={s.textoCancelar}>Cancelada</Text>
            )}
          </View>
        );
      })}
    </>
  );
}