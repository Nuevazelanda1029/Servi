import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { supabase } from './supabase';

const dos = (n: number) => String(n).padStart(2, '0');
const clave = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

// Fechas en las que el negocio no trabaja: vacaciones o imprevistos
export default function DiasBloqueados({ s, negocio }: { s: any; negocio: number }) {
  const [bloqueados, setBloqueados] = useState<string[]>([]);
  const [mes, setMes] = useState(0);
  const [ocupado, setOcupado] = useState(false);

  async function cargar() {
    const { data, error } = await supabase.from('dias_bloqueados').select('fecha').eq('negocio_id', negocio);
    if (error) return Alert.alert('No se pudieron cargar los días', error.message);
    setBloqueados(data.map(x => x.fecha));
  }

  useEffect(() => { cargar(); }, [negocio]);

  async function cambiar(fecha: string) {
    setOcupado(true);
    const { error } = await supabase.rpc('cambiar_dia_bloqueado', {
      p_negocio: negocio, p_fecha: fecha, p_bloquear: !bloqueados.includes(fecha),
    });
    if (error) Alert.alert('No se pudo guardar', error.message);
    else await cargar();
    setOcupado(false);
  }

  const hoy = new Date();
  const primero = new Date(hoy.getFullYear(), hoy.getMonth() + mes, 1);
  const total = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate();
  const dias = Array.from({ length: total }, (_, i) => new Date(primero.getFullYear(), primero.getMonth(), i + 1))
    .filter(d => clave(d) >= clave(hoy));

  return (
    <>
      <Text style={s.subtitulo}>Vacaciones y días cerrados</Text>
      <Text style={s.gris}>Toca una fecha para cerrarla o volver a abrirla.</Text>
      <View style={s.fila}>
        <Pressable disabled={mes === 0} onPress={() => setMes(mes - 1)} style={{ padding: 8, opacity: mes === 0 ? 0.3 : 1 }}>
          <Text style={s.verde}>Anterior</Text>
        </Pressable>
        <Text style={[s.blanco, { flex: 1, textAlign: 'center' }]}>{primero.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}</Text>
        <Pressable disabled={mes === 11} onPress={() => setMes(mes + 1)} style={{ padding: 8, opacity: mes === 11 ? 0.3 : 1 }}>
          <Text style={s.verde}>Siguiente</Text>
        </Pressable>
      </View>
      <View style={s.horas}>
        {dias.map(d => (
          <Pressable key={clave(d)} disabled={ocupado} style={[s.chip, bloqueados.includes(clave(d)) && s.elegida]} onPress={() => cambiar(clave(d))}>
            <Text style={s.blanco}>{d.getDate()}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}