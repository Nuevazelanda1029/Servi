import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, Image, Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { supabase } from './supabase';
import Galeria from './Galeria';
import HistorialReportes from './HistorialReportes';

type Negocio = {
  id: number;
  nombre: string;
  categoria: string;
  direccion: string | null;
  telefono: string | null;
  foto: string | null;
  aprobado: boolean;
  rechazado: boolean;
  motivo: string | null;
  lat: number | null;
  lng: number | null;
  horas: number[];
  descansos: number[];
  responsable: string | null;
  tipo: string;
  direccion_exacta: string | null;
  correo: string | null;
  servicios: { id: number; nombre: string; precio: number }[];
  fotos: { id: number; url: string }[];
};
type Props = { s: any; c: any; onCambio: () => void };
type Cambio = {
  negocio_id: number; nombre: string; motivo: string; direccion_actual: string | null; direccion: string;
  lat_actual: number | null; lng_actual: number | null; lat: number; lng: number;
};
type Reporte = { id: number; motivo: string; cliente: string | null; datos: any };
const abrirMapa = (lat: number, lng: number) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const estado = (n: Negocio) => (n.aprobado ? 'Aprobados' : n.rechazado ? 'Rechazados' : 'Pendientes');

export default function PanelAdmin({ s, c, onCambio }: Props) {
  const [admin, setAdmin] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [lista, setLista] = useState<Negocio[]>([]);
  const [vista, setVista] = useState('Pendientes');
  const [elegido, setElegido] = useState<Negocio | null>(null);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [cambios, setCambios] = useState<Cambio[]>([]);
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [respuestas, setRespuestas] = useState<Record<number, string>>({});

  async function cargar() {
    const { data: es } = await supabase.rpc('es_admin');
    setAdmin(es === true);
    if (es !== true) return;
    const { data, error } = await supabase.rpc('admin_negocios');
    if (error) return Alert.alert('No se pudo cargar el panel', error.message);
    // Los eliminados por su dueño ya no se muestran
    const borrados = await supabase.from('negocios').select('id').not('eliminado_en', 'is', null);
    const ids = new Set((borrados.data ?? []).map(x => x.id));
    setLista((data as Negocio[]).filter(n => !ids.has(n.id)));
    const ubicaciones = await supabase.rpc('admin_ubicaciones');
    if (!ubicaciones.error) setCambios(ubicaciones.data as Cambio[]);
    const quejas = await supabase.rpc('admin_reportes');
    if (!quejas.error) setReportes(quejas.data as Reporte[]);
  }

  useEffect(() => { cargar(); }, []);

  function ver(n: Negocio | null) {
    setElegido(n);
    setMotivo('');
  }

  async function revisar(aprobar: boolean) {
    if (!elegido) return;
    if (!aprobar && !motivo.trim()) return Alert.alert('Falta el motivo', 'Escribe qué debe corregir el negocio.');
    setOcupado(true);
    const { error } = await supabase.rpc('admin_revisar', { p_negocio: elegido.id, p_aprobar: aprobar, p_motivo: motivo.trim() });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    ver(null);
    cargar();
    onCambio();
  }

  async function revisarUbicacion(id: number, aprobar: boolean) {
    setOcupado(true);
    const { error } = await supabase.rpc('admin_ubicacion', { p_negocio: id, p_aprobar: aprobar });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    cargar();
    onCambio();
  }

  async function resolver(id: number) {
    const mensaje = (respuestas[id] ?? '').trim();
    if (mensaje.length < 5) return Alert.alert('Falta el mensaje', 'Escribe qué le quieres decir al cliente.');
    setOcupado(true);
    const { error } = await supabase.rpc('admin_responder_reporte', { p_id: id, p_respuesta: mensaje });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    cargar();
  }

  if (!admin) return null;

  const pendientes = lista.filter(n => estado(n) === 'Pendientes').length + cambios.length + reportes.length;
  const visibles = lista.filter(n => estado(n) === vista);

  const dato = (icono: any, texto: string) => (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <Ionicons name={icono} size={20} color={c.suave} />
      <Text style={[s.blanco, { flex: 1 }]}>{texto}</Text>
    </View>
  );

  return (
    <>
      <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 }} onPress={() => { setAbierto(true); cargar(); }}>
        <Ionicons name="shield-checkmark-outline" size={24} color={c.texto} />
        <Text style={[s.blanco, { flex: 1, fontSize: 16 }]}>Panel de administrador</Text>
        {pendientes > 0 && <Text style={{ color: '#fff', backgroundColor: '#ef4444', borderRadius: 10, paddingHorizontal: 8, overflow: 'hidden' }}>{pendientes}</Text>}
        <Ionicons name="chevron-forward" size={20} color={c.suave} />
      </Pressable>

      <Modal visible={abierto} animationType="slide" onRequestClose={() => (elegido ? ver(null) : setAbierto(false))}>
        <ScrollView style={{ flex: 1, backgroundColor: c.fondo }} contentContainerStyle={{ padding: 20, paddingTop: 52, paddingBottom: 60, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={() => (elegido ? ver(null) : setAbierto(false))} accessibilityLabel="Atrás" style={{ padding: 4 }}>
              <Ionicons name="arrow-back" size={28} color={c.texto} />
            </Pressable>
            <Text style={[s.titulo, { flex: 1 }]}>{elegido ? elegido.nombre : 'Administrador'}</Text>
          </View>

          {!elegido ? (
            <>
              {reportes.length > 0 && <Text style={s.subtitulo}>Reportes de clientes</Text>}
              {reportes.map(r => (
                <View key={r.id} style={[s.tarjeta, s.info]}>
                  <Text style={s.nombre}>{r.datos?.nombre ?? 'Negocio'}</Text>
                  <Text style={s.textoCancelar}>{r.motivo}</Text>
                  <Text style={s.gris}>Reporta: {r.cliente}</Text>
                  <Text style={s.blanco}>Datos al reservar:</Text>
                  <Text style={s.gris}>
                    {[r.datos?.responsable, r.datos?.telefono, r.datos?.correo, r.datos?.direccion].filter(Boolean).join('\n')}
                  </Text>
                  <TextInput style={[s.buscador, { minHeight: 80, textAlignVertical: 'top' }]} placeholder="Mensaje para el cliente" placeholderTextColor="#64748b"
                    value={respuestas[r.id] ?? ''} onChangeText={x => setRespuestas(actual => ({ ...actual, [r.id]: x }))} multiline maxLength={1000} />
                  <Pressable disabled={ocupado} style={s.boton} onPress={() => resolver(r.id)}>
                    <Text style={s.textoBoton}>Responder y marcar como revisado</Text>
                  </Pressable>
                </View>
              ))}
              {cambios.length > 0 && <Text style={s.subtitulo}>Cambios de ubicación</Text>}
              {cambios.map(x => (
                <View key={x.negocio_id} style={[s.tarjeta, s.info]}>
                  <Text style={s.nombre}>{x.nombre}</Text>
                  <Text style={s.textoCancelar}>{x.motivo}</Text>
                  <Text style={s.gris}>Antes: {x.direccion_actual ?? 'sin dirección'}</Text>
                  {x.lat_actual !== null && x.lng_actual !== null && (
                    <Pressable onPress={() => abrirMapa(x.lat_actual!, x.lng_actual!)}><Text style={s.verde}>Ver punto anterior</Text></Pressable>
                  )}
                  <Text style={s.blanco}>Nueva: {x.direccion}</Text>
                  <View style={s.mapa}>
                    <MapView style={{ flex: 1 }} rotateEnabled={false} pitchEnabled={false}
                      initialRegion={{ latitude: x.lat, longitude: x.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }}>
                      {x.lat_actual !== null && x.lng_actual !== null && (
                        <Marker coordinate={{ latitude: x.lat_actual, longitude: x.lng_actual }} title="Anterior" pinColor="blue" />
                      )}
                      <Marker coordinate={{ latitude: x.lat, longitude: x.lng }} title="Nuevo" />
                    </MapView>
                  </View>
                  <Pressable onPress={() => abrirMapa(x.lat, x.lng)}><Text style={s.verde}>Ver punto nuevo</Text></Pressable>
                  <Pressable disabled={ocupado} style={s.boton} onPress={() => revisarUbicacion(x.negocio_id, true)}>
                    <Text style={s.textoBoton}>Aprobar cambio</Text>
                  </Pressable>
                  <Pressable disabled={ocupado} style={s.cancelar} onPress={() => revisarUbicacion(x.negocio_id, false)}>
                    <Text style={s.textoCancelar}>Rechazar</Text>
                  </Pressable>
                </View>
              ))}
              <HistorialReportes s={s} version={reportes.length} onCambio={onCambio} />
              <View style={{ flexDirection: 'row' }}>
                {['Pendientes', 'Aprobados', 'Rechazados'].map(x => (
                  <Pressable key={x} onPress={() => setVista(x)} style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderColor: vista === x ? c.texto : c.borde }}>
                    <Text style={vista === x ? s.blanco : s.gris}>{x}</Text>
                  </Pressable>
                ))}
              </View>
              {!visibles.length && <Text style={s.gris}>No hay negocios aquí.</Text>}
              {visibles.map(n => (
                <Pressable key={n.id} onPress={() => ver(n)} style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 }]}>
                  {n.foto ? (
                    <Image source={{ uri: n.foto }} style={{ width: 62, height: 62, borderRadius: 14 }} />
                  ) : (
                    <Ionicons name="image-outline" size={40} color={c.suave} />
                  )}
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={s.nombre}>{n.nombre}</Text>
                    <Text style={s.gris}>{n.categoria} · {n.servicios.length} {n.servicios.length === 1 ? 'servicio' : 'servicios'}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={c.suave} />
                </Pressable>
              ))}
            </>
          ) : (
            <>
              <Text style={s.gris}>{elegido.categoria} · {elegido.tipo === 'domicilio' ? 'A domicilio' : elegido.tipo === 'casa' ? 'En su casa' : 'Local'}</Text>
              {elegido.foto ? <Image source={{ uri: elegido.foto }} style={[s.imagen, { borderRadius: 20 }]} /> : <Text style={s.textoCancelar}>Sin foto principal</Text>}

              <Text style={s.subtitulo}>Contacto</Text>
              {dato('person-outline', `Responsable: ${elegido.responsable ?? 'falta'}`)}
              {dato('mail-outline', elegido.correo ?? 'Sin correo')}
              {dato('call-outline', elegido.telefono ?? 'Sin teléfono')}
              {dato('location-outline', elegido.direccion ?? 'Sin dirección')}
              {elegido.tipo === 'casa' && dato('home-outline', `Exacta (privada): ${elegido.direccion_exacta ?? 'falta'}`)}
              {elegido.lat !== null && elegido.lng !== null ? (
                <>
                  <View style={s.mapa}>
                    <MapView key={elegido.id} style={{ flex: 1 }} scrollEnabled={false} rotateEnabled={false} pitchEnabled={false}
                      initialRegion={{ latitude: elegido.lat, longitude: elegido.lng, latitudeDelta: 0.008, longitudeDelta: 0.008 }}>
                      <Marker coordinate={{ latitude: elegido.lat, longitude: elegido.lng }} title={elegido.nombre} />
                    </MapView>
                  </View>
                  <Pressable style={s.chip} onPress={() => abrirMapa(elegido.lat!, elegido.lng!)}>
                    <Text style={[s.verde, { textAlign: 'center' }]}>Abrir en Google Maps</Text>
                  </Pressable>
                </>
              ) : <Text style={s.textoCancelar}>No ha guardado su ubicación</Text>}

              <Text style={s.subtitulo}>Servicios y precios</Text>
              {!elegido.servicios.length && <Text style={s.textoCancelar}>Sin servicios</Text>}
              {elegido.servicios.map(x => (
                <View key={x.id} style={s.opcion}>
                  <Text style={[s.blanco, { flex: 1 }]}>{x.nombre}</Text>
                  <Text style={s.blanco}>${x.precio}</Text>
                </View>
              ))}

              <Text style={s.subtitulo}>Horario</Text>
              {dato('time-outline', elegido.horas.map(h => `${h}:00`).join(', ') || 'Sin horas')}
              {dato('moon-outline', `Descansa: ${elegido.descansos.map(d => DIAS[d]).join(', ') || 'ningún día'}`)}

              <Text style={s.subtitulo}>Fotos de trabajos</Text>
              {!elegido.fotos.length && <Text style={s.gris}>No ha subido fotos.</Text>}
              {elegido.fotos.length > 0 && <Galeria key={elegido.id} fotos={elegido.fotos} />}

              <View style={{ height: 1, backgroundColor: c.borde, marginTop: 20, marginBottom: 8 }} />
              <View style={[s.tarjeta, s.info]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Ionicons name="shield-checkmark-outline" size={24} color={c.verde} />
                  <Text style={[s.nombre, { flex: 1 }]}>{elegido.aprobado ? 'Administrar negocio' : 'Tu decisión'}</Text>
                </View>
                <Text style={s.gris}>
                  {elegido.aprobado
                    ? 'Si lo quitas, los clientes dejarán de verlo. Escribe el motivo para el dueño.'
                    : 'Aprueba el negocio o recházalo explicando qué debe corregir.'}
                </Text>
                {!!elegido.motivo && <Text style={s.textoCancelar}>Motivo anterior: {elegido.motivo}</Text>}
                <TextInput style={[s.buscador, { minHeight: 90, textAlignVertical: 'top' }]} placeholder="Motivo para el dueño" placeholderTextColor="#64748b"
                  value={motivo} onChangeText={setMotivo} multiline />
                {!elegido.aprobado && (
                  <Pressable disabled={ocupado} style={s.boton} onPress={() => revisar(true)}>
                    <Text style={s.textoBoton}>Aprobar</Text>
                  </Pressable>
                )}
                <Pressable disabled={ocupado} style={s.cancelar} onPress={() => revisar(false)}>
                  <Text style={s.textoCancelar}>{elegido.aprobado ? 'Quitar de SERVI' : 'Rechazar'}</Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      </Modal>
    </>
  );
}