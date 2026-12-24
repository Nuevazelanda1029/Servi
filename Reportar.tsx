import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Keyboard, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { supabase } from './supabase';

const MOTIVOS = ['No me atendieron', 'Mal servicio', 'Me cobraron de más', 'Mal trato', 'Otro'];

// El cliente puede reportar un negocio desde su cita, aunque esté pausado o eliminado
export default function Reportar({ s, cita, reporte, onEnviado }: {
  s: any; cita: number; reporte?: { respuesta: string | null }; onEnviado: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState('');
  const [detalle, setDetalle] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const rojo = s.textoCancelar.color;
  const suave = s.gris.color;

  function cerrar() {
    if (!ocupado) setAbierto(false);
  }

  async function enviar() {
    if (!tipo) return Alert.alert('Falta el motivo', 'Elige una opción.');
    if (detalle.trim().length < 10) return Alert.alert('Falta detalle', 'Cuéntanos qué pasó.');
    setOcupado(true);
    const { error } = await supabase.rpc('reportar', { p_cita: cita, p_motivo: `${tipo}: ${detalle.trim()}` });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo enviar', error.message);
    Keyboard.dismiss();
    setAbierto(false);
    setTipo('');
    setDetalle('');
    onEnviado();
    Alert.alert('Reporte enviado', 'El equipo de SERVI lo va a revisar.');
  }

  // Ya reportada: se muestra cómo va
  if (reporte) {
    return (
      <View style={[s.chip, { gap: 6 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name={reporte.respuesta ? 'checkmark-circle' : 'time-outline'} size={20} color={s.verde.color} />
          <Text style={[s.blanco, { flex: 1, fontWeight: '700' }]}>{reporte.respuesta ? 'Reporte revisado' : 'Reporte en revisión'}</Text>
        </View>
        {!!reporte.respuesta && <Text style={s.gris}>SERVI: {reporte.respuesta}</Text>}
      </View>
    );
  }

  return (
    <>
      <Pressable onPress={() => setAbierto(true)}
        style={[s.chip, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <Ionicons name="flag-outline" size={20} color={rojo} />
        <Text style={[s.blanco, { flex: 1 }]}>Reportar un problema</Text>
        <Ionicons name="chevron-forward" size={18} color={suave} />
      </Pressable>

      <Modal visible={abierto} transparent animationType="slide" onRequestClose={cerrar}>
        <ScrollView style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}
          keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={[s.tarjeta, { padding: 22, paddingBottom: 36, gap: 14, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }]}>
            <View style={s.fila}>
              <Text style={[s.nombre, { flex: 1 }]}>Reportar un problema</Text>
              <Pressable disabled={ocupado} onPress={cerrar} accessibilityLabel="Cerrar" style={{ padding: 4 }}>
                <Ionicons name="close" size={26} color={suave} />
              </Pressable>
            </View>
            <Text style={s.gris}>Solo lo revisa el equipo de SERVI.</Text>

            <View style={s.horas}>
              {MOTIVOS.map(x => (
                <Pressable key={x} onPress={() => setTipo(x)} style={[s.chip, tipo === x && s.elegida]}>
                  <Text style={s.blanco}>{x}</Text>
                </Pressable>
              ))}
            </View>

            <TextInput style={[s.buscador, { minHeight: 110, textAlignVertical: 'top' }]} placeholder="Cuéntanos qué pasó" placeholderTextColor="#64748b"
              value={detalle} onChangeText={setDetalle} multiline maxLength={950} />

            <Pressable disabled={ocupado} style={s.boton} onPress={enviar}>
              <Text style={s.textoBoton}>{ocupado ? 'Enviando…' : 'Enviar reporte'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </Modal>
    </>
  );
}