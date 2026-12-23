import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { supabase } from './supabase';

type Opinion = { cita_id: number; estrellas: number; comentario: string | null; nombre: string; avatar: string | null; fecha: string; editada: boolean };
type Perfil = { desde: string; total: number; promedio: number };

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const mesAnio = (f: string) => `${MESES[new Date(f).getMonth()]} ${new Date(f).getFullYear()}`;

// "quetzal c." se muestra como "Quetzal C."
const nombreBonito = (n: string) => n.replace(/(^| )\S/g, x => x.toUpperCase());

function Estrellas({ total, tamano = 16 }: { total: number; tamano?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessibilityLabel={`${total} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map(n => <Ionicons key={n} name={n <= total ? 'star' : 'star-outline'} size={tamano} color="#f59e0b" />)}
    </View>
  );
}

function Foto({ url, lado, color }: { url: string | null; lado: number; color: string }) {
  return url
    ? <Image source={{ uri: url }} style={{ width: lado, height: lado, borderRadius: lado / 2 }} />
    : <Ionicons name="person-circle" size={lado} color={color} />;
}

// Lista de opiniones de un negocio y perfil de quien opinó
export function Opiniones({ s, c, negocio, visible, onCerrar }: { s: any; c: any; negocio: number; visible: boolean; onCerrar: () => void }) {
  const [lista, setLista] = useState<Opinion[] | null>(null);
  const [elegida, setElegida] = useState<Opinion | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  useEffect(() => {
    if (!visible) return;
    setLista(null);
    setElegida(null);
    supabase.rpc('opiniones', { p_negocio: negocio }).then(({ data, error }) => {
      if (error) Alert.alert('No se pudieron cargar las opiniones', error.message);
      setLista((data ?? []) as Opinion[]);
    });
  }, [visible, negocio]);

  async function verPerfil(o: Opinion) {
    setElegida(o);
    setPerfil(null);
    const { data, error } = await supabase.rpc('perfil_opinion', { p_cita: o.cita_id });
    if (error) return Alert.alert('No se pudo cargar el perfil', error.message);
    setPerfil((data as Perfil[])[0] ?? null);
  }

  const atras = () => (elegida ? setElegida(null) : onCerrar());

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={atras}>
      <ScrollView style={{ flex: 1, backgroundColor: c.fondo }} contentContainerStyle={{ padding: 20, paddingTop: 52, paddingBottom: 60, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={atras} accessibilityLabel="Atrás" style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={28} color={c.texto} />
          </Pressable>
          <Text style={[s.titulo, { flex: 1 }]}>{elegida ? 'Perfil' : 'Opiniones'}</Text>
        </View>

        {elegida ? (
          <View style={{ alignItems: 'center', gap: 10 }}>
            <Foto url={elegida.avatar} lado={140} color={c.verde} />
            <Text style={s.nombre}>{nombreBonito(elegida.nombre)}</Text>
            {perfil ? (
              <>
                <Text style={s.gris}>En SERVI desde {mesAnio(perfil.desde)}</Text>
                <Text style={s.gris}>Opiniones: {perfil.total} · Promedio que da: {Number(perfil.promedio).toFixed(1)}</Text>
              </>
            ) : <ActivityIndicator color={c.verde} />}
          </View>
        ) : lista === null ? (
          <ActivityIndicator color={c.verde} />
        ) : !lista.length ? (
          <Text style={s.gris}>Todavía no hay opiniones.</Text>
        ) : (
          lista.map(o => (
            <View key={o.cita_id} style={[s.tarjeta, s.info]}>
              <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} onPress={() => verPerfil(o)}>
                <Foto url={o.avatar} lado={48} color={c.verde} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={s.blanco}>{nombreBonito(o.nombre)}</Text>
                  <Estrellas total={o.estrellas} />
                </View>
                <Text style={s.gris}>{mesAnio(o.fecha)}{o.editada ? ' · Editado' : ''}</Text>
              </Pressable>
              {!!o.comentario && <Text style={s.blanco}>{o.comentario}</Text>}
            </View>
          ))
        )}
      </ScrollView>
    </Modal>
  );
}

// Calificar una cita pasada con estrellas y comentario
export function Calificar({ s, cita, fecha, actual, onListo }: {
  s: any; cita: number; fecha: string; onListo: () => void;
  actual: { estrellas: number; comentario: string | null; comentada_en: string | null; editada: boolean } | null;
}) {
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState(actual?.comentario ?? '');
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // Se puede editar hasta 30 días después de la cita
  const enPlazo = Date.now() - new Date(fecha).getTime() <= 30 * 24 * 3600000;

  function editar() {
    setEstrellas(actual?.estrellas ?? 0);
    setComentario(actual?.comentario ?? '');
    setEditando(true);
  }

  async function publicar() {
    if (!estrellas) return Alert.alert('Revisa', 'Toca las estrellas para calificar.');
    setOcupado(true);
    if (!actual) {
      const { error } = await supabase.rpc('calificar', { p_cita: cita, p_estrellas: estrellas });
      if (error) {
        setOcupado(false);
        return Alert.alert('No se pudo calificar', error.message);
      }
    }
    const { error } = await supabase.rpc('editar_opinion', { p_cita: cita, p_estrellas: estrellas, p_comentario: comentario });
    setOcupado(false);
    if (error) Alert.alert('No se pudo guardar tu opinión', error.message);
    else {
      Keyboard.dismiss();
      setEditando(false);
    }
    onListo();
  }

  if (actual && !editando) {
    return (
      <>
        <Text style={s.blanco}>Tu calificación: {actual.estrellas} de 5{actual.editada ? ' · Editado' : ''}</Text>
        {!!actual.comentario && <Text style={s.gris}>{actual.comentario}</Text>}
        {enPlazo || !actual.comentada_en ? (
          <Pressable onPress={editar}>
            <Text style={s.verde}>{enPlazo ? 'Editar opinión' : 'Agregar comentario'}</Text>
          </Pressable>
        ) : (
          <Text style={s.gris}>El plazo para editar terminó.</Text>
        )}
      </>
    );
  }

  return (
    <>
      {(!actual || enPlazo) && (
        <>
          <Text style={s.gris}>{actual ? 'Cambia tu calificación:' : '¿Cómo te fue? Toca tu calificación:'}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[1, 2, 3, 4, 5].map(n => (
              <Pressable key={n} onPress={() => setEstrellas(n)} accessibilityLabel={`${n} estrellas`} style={{ padding: 4 }}>
                <Ionicons name={n <= estrellas ? 'star' : 'star-outline'} size={32} color="#f59e0b" />
              </Pressable>
            ))}
          </View>
        </>
      )}
      <TextInput style={[s.buscador, { minHeight: 90, textAlignVertical: 'top' }]} placeholder="Comentario (opcional)" placeholderTextColor="#64748b"
        value={comentario} onChangeText={setComentario} multiline maxLength={500} />
      <Text style={s.gris}>Tu nombre corto, foto, calificación y comentario serán públicos.</Text>
      <Pressable disabled={ocupado} style={s.boton} onPress={publicar}>
        <Text style={s.textoBoton}>{ocupado ? 'Un momento…' : actual ? 'Guardar cambios' : 'Publicar'}</Text>
      </Pressable>
      {editando && (
        <Pressable disabled={ocupado} onPress={() => setEditando(false)} style={{ alignItems: 'center', padding: 8 }}>
          <Text style={s.verde}>Salir sin cambios</Text>
        </Pressable>
      )}
    </>
  );
}

// Perfil público del dueño: nunca muestra correo ni teléfono
export function Dueno({ s, c, negocio }: { s: any; c: any; negocio: number }) {
  const [dueno, setDueno] = useState<{ nombre: string; avatar: string | null; desde: string } | null>(null);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    setDueno(null);
    supabase.rpc('perfil_dueno', { p_negocio: negocio }).then(({ data }) => setDueno(data?.[0] ?? null));
  }, [negocio]);

  if (!dueno) return null;

  return (
    <>
      <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: 1, borderColor: c.borde }} onPress={() => setAbierto(true)}>
        <Foto url={dueno.avatar} lado={44} color={c.verde} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[s.blanco, { fontWeight: '700' }]}>{nombreBonito(dueno.nombre)}</Text>
          <Text style={s.gris}>Dueño del negocio</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={c.suave} />
      </Pressable>

      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <View style={{ flex: 1, backgroundColor: c.fondo, padding: 20, paddingTop: 52, gap: 16 }}>
          <Pressable onPress={() => setAbierto(false)} accessibilityLabel="Atrás" style={{ alignSelf: 'flex-start', padding: 4 }}>
            <Ionicons name="arrow-back" size={28} color={c.texto} />
          </Pressable>
          <View style={{ alignItems: 'center', gap: 10 }}>
            <Foto url={dueno.avatar} lado={140} color={c.verde} />
            <Text style={s.nombre}>{nombreBonito(dueno.nombre)}</Text>
            <Text style={s.gris}>En SERVI desde {mesAnio(dueno.desde)}</Text>
          </View>
        </View>
      </Modal>
    </>
  );
}