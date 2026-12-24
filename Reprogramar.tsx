import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from './supabase';

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
type Props = { s: any; c: any; cita: number; negocio: number; fecha: string; fin: string; onListo: () => void };

// El cliente cambia el día u hora de su cita sin perder el anticipo
export default function Reprogramar({ s, c, cita, negocio, fecha, fin, onListo }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [horario, setHorario] = useState<{ horas: number[]; descansos: number[] } | null>(null);
  const [ocupadas, setOcupadas] = useState<[number, number][]>([]);
  const [dia, setDia] = useState(0);
  const [hora, setHora] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const actualInicio = new Date(fecha).getTime();
  const actualFin = new Date(fin).getTime();
  const duracion = actualFin - actualInicio;

  async function abrir() {
    setAbierto(true);
    setHorario(null);
    setHora(null);
    setDia(0);
    const [datos, llenas] = await Promise.all([
      supabase.from('negocios').select('horas, descansos').eq('id', negocio).single(),
      supabase.rpc('horarios_ocupados', { p_negocio: negocio }),
    ]);
    if (datos.error || llenas.error) {
      setAbierto(false);
      return Alert.alert('No se pudo cargar el horario', (datos.error ?? llenas.error)!.message);
    }
    setOcupadas((llenas.data as { inicio: string; fin: string }[]).map(x => [new Date(x.inicio).getTime(), new Date(x.fin).getTime()]));
    setHorario(datos.data);
  }

  const dias = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
  const inicioDe = (h: number) => {
    const d = new Date(dias[dia]);
    d.setHours(h, 0, 0, 0);
    return d;
  };
  const libres = !horario || horario.descansos.includes(dias[dia].getDay()) ? [] : horario.horas.filter(h => {
    const inicio = inicioDe(h).getTime();
    const final = inicio + duracion;
    const cabe = Array.from({ length: Math.ceil(duracion / 3600000) }, (_, i) => h + i).every(x => horario.horas.includes(x));
    // Un rato lleno que es parte de la cita actual no cuenta: ese lugar es del cliente
    const llena = ocupadas.some(([i, f]) => inicio < f && final > i && !(i >= actualInicio && f <= actualFin));
    return cabe && !llena && inicio > Date.now() && inicio !== actualInicio;
  });

  async function guardar() {
    if (hora === null) return Alert.alert('Falta la hora', 'Elige la nueva hora.');
    setOcupado(true);
    const { error } = await supabase.rpc('reprogramar_cita', { p_cita: cita, p_fecha: inicioDe(hora).toISOString() });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo cambiar', error.message);
    setAbierto(false);
    onListo();
    Alert.alert('Cita cambiada', 'Tu anticipo se conserva.');
  }

  return (
    <>
      <Pressable style={[s.chip, { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }]} onPress={abrir}>
        <Ionicons name="calendar-outline" size={20} color={c.verde} />
        <Text style={s.verde}>Cambiar día u hora</Text>
      </Pressable>

      <Modal visible={abierto} animationType="slide" onRequestClose={() => { if (!ocupado) setAbierto(false); }}>
        <ScrollView style={{ flex: 1, backgroundColor: c.fondo }} contentContainerStyle={{ padding: 20, paddingTop: 52, paddingBottom: 60, gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable disabled={ocupado} onPress={() => setAbierto(false)} accessibilityLabel="Atrás" style={{ padding: 4 }}>
              <Ionicons name="arrow-back" size={28} color={c.texto} />
            </Pressable>
            <Text style={[s.titulo, { flex: 1 }]}>Cambiar cita</Text>
          </View>

          {!horario ? <ActivityIndicator color={c.verde} /> : (
            <>
              <Text style={s.subtitulo}>Nuevo día</Text>
              <View style={s.horas}>
                {dias.map((d, i) => (
                  <Pressable key={i} style={[s.chip, dia === i && s.elegida]} onPress={() => { setDia(i); setHora(null); }}>
                    <Text style={s.blanco}>{DIAS[d.getDay()]} {d.getDate()}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={s.subtitulo}>Nueva hora</Text>
              <View style={s.horas}>
                {libres.map(h => (
                  <Pressable key={h} style={[s.chip, hora === h && s.elegida]} onPress={() => setHora(h)}>
                    <Text style={s.blanco}>{h}:00</Text>
                  </Pressable>
                ))}
              </View>
              {!libres.length && <Text style={s.gris}>No hay horas libres ese día.</Text>}

              <Text style={s.gris}>Puedes cambiar una cita hasta 2 veces, con 24 horas o más de anticipación.</Text>
              <Pressable disabled={ocupado || hora === null} style={[s.boton, hora === null && { opacity: 0.4 }]} onPress={guardar}>
                <Text style={s.textoBoton}>{ocupado ? 'Guardando…' : 'Confirmar cambio'}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </Modal>
    </>
  );
}