import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { supabase } from './supabase';

type Fila = {
  id: number; negocio_id: number; negocio: string; suspendido: boolean; cliente: string | null;
  motivo: string; respuesta: string | null; recibido_en: string; descartado: boolean;
};

// Todos los reportes, juntos por negocio
export default function HistorialReportes({ s, version, onCambio }: { s: any; version: number; onCambio: () => void }) {
  const [filas, setFilas] = useState<Fila[]>([]);
  const [abierto, setAbierto] = useState<number | null>(null);

  async function cargar() {
    const { data, error } = await supabase.rpc('admin_historial_reportes');
    if (error) return Alert.alert('No se pudo cargar el historial', error.message);
    setFilas(data as Fila[]);
  }

  useEffect(() => { cargar(); }, [version]);

  async function llamar(funcion: string, datos: object) {
    const { error } = await supabase.rpc(funcion, datos);
    if (error) return Alert.alert('No se pudo guardar', error.message);
    cargar();
    onCambio();
  }

  function confirmar(titulo: string, mensaje: string, accion: () => void) {
    Alert.alert(titulo, mensaje, [{ text: 'Volver', style: 'cancel' }, { text: 'Confirmar', onPress: accion }]);
  }

  // Los suspendidos van primero y después los que tienen más reportes
  const grupos = Array.from(new Set(filas.map(f => f.negocio_id)))
    .map(id => filas.filter(f => f.negocio_id === id))
    .sort((a, b) => Number(b[0].suspendido) - Number(a[0].suspendido) || b.length - a.length);

  if (!grupos.length) return null;

  return (
    <>
      <Text style={s.subtitulo}>Historial de reportes</Text>
      {grupos.map(g => {
        const { negocio_id, negocio, suspendido } = g[0];
        const validos = g.filter(f => !f.descartado).length;
        return (
          <View key={negocio_id} style={[s.tarjeta, s.info]}>
            <Pressable onPress={() => setAbierto(abierto === negocio_id ? null : negocio_id)} style={{ gap: 4 }}>
              <Text style={s.nombre}>{negocio}</Text>
              <Text style={s.gris}>{validos === 1 ? '1 reporte' : `${validos} reportes`}</Text>
              {suspendido && <Text style={s.textoCancelar}>Suspendido</Text>}
              <Text style={s.verde}>{abierto === negocio_id ? 'Ocultar' : 'Ver historial'}</Text>
            </Pressable>

            {abierto === negocio_id && (
              <>
                {g.map(f => (
                  <View key={f.id} style={{ gap: 4, borderTopWidth: 1, borderColor: s.tarjeta.borderColor, paddingTop: 10, opacity: f.descartado ? 0.5 : 1 }}>
                    <Text style={s.blanco}>{f.motivo}</Text>
                    <Text style={s.gris}>{f.cliente ?? 'Cliente'} · {new Date(f.recibido_en).toLocaleDateString('es-MX')}</Text>
                    {!!f.respuesta && <Text style={s.gris}>Respuesta: {f.respuesta}</Text>}
                    {f.descartado ? <Text style={s.gris}>Descartado</Text> : (
                      <Pressable onPress={() => confirmar('¿Descartar reporte?', 'Ya no contará para suspender al negocio.', () => llamar('admin_descartar_reporte', { p_id: f.id }))}>
                        <Text style={s.verde}>Descartar (no procede)</Text>
                      </Pressable>
                    )}
                  </View>
                ))}
                <Pressable style={suspendido ? s.boton : s.cancelar}
                  onPress={() => confirmar(suspendido ? '¿Reactivar negocio?' : '¿Suspender negocio?',
                    suspendido ? 'Volverá a verse y a recibir reservas.' : 'Dejará de verse y no recibirá reservas.',
                    () => llamar('admin_suspension', { p_negocio: negocio_id, p_suspender: !suspendido }))}>
                  <Text style={suspendido ? s.textoBoton : s.textoCancelar}>{suspendido ? 'Reactivar' : 'Suspender'}</Text>
                </Pressable>
              </>
            )}
          </View>
        );
      })}
    </>
  );
}
