import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { olvidarAvisos, registrarAvisos } from './Avisos';
import { supabase } from './supabase';

export default function EliminarCuenta({ s, c }: { s: any; c: any }) {
  const [ocupado, setOcupado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const confirmado = texto.trim().toUpperCase() === 'ELIMINAR';

  function cerrar() {
    if (ocupado) return;
    setAbierto(false);
    setTexto('');
  }

  async function eliminar() {
    setOcupado(true);
    // El token se borra antes, mientras la sesión todavía existe
    if (!(await olvidarAvisos())) {
      setOcupado(false);
      return Alert.alert('Sin conexión', 'Intenta de nuevo cuando tengas internet.');
    }
    const { error } = await supabase.functions.invoke('eliminar-cuenta');
    if (error) {
      const detalle = await error.context?.json?.().catch(() => null);
      await registrarAvisos();
      setOcupado(false);
      return Alert.alert('No se pudo eliminar', detalle?.mensaje ?? 'Revisa tu conexión.');
    }
    await supabase.auth.signOut({ scope: 'local' });
    Alert.alert('Cuenta eliminada', 'Tu cuenta de SERVI se eliminó.');
  }

  return (
    <>
      <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 }} onPress={() => setAbierto(true)}>
        <Ionicons name="trash-outline" size={24} color={s.textoCancelar.color} />
        <Text style={[s.textoCancelar, { flex: 1, textAlign: 'left' }]}>Eliminar cuenta</Text>
        <Ionicons name="chevron-forward" size={20} color={c.suave} />
      </Pressable>

      <Modal visible={abierto} animationType="slide" onRequestClose={cerrar}>
        <ScrollView style={{ flex: 1, backgroundColor: c.fondo }} contentContainerStyle={{ padding: 20, paddingTop: 52, gap: 16 }}
          keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <Pressable disabled={ocupado} onPress={cerrar} accessibilityLabel="Atrás" style={{ alignSelf: 'flex-start', padding: 4 }}>
            <Ionicons name="arrow-back" size={28} color={c.texto} />
          </Pressable>
          <Text style={s.titulo}>Eliminar cuenta</Text>
          <Text style={s.gris}>Se borrarán tus datos personales y no podrás recuperar la cuenta.</Text>
          <Text style={s.blanco}>Escribe ELIMINAR para confirmar:</Text>
          <TextInput style={s.buscador} placeholder="ELIMINAR" placeholderTextColor="#64748b"
            value={texto} onChangeText={setTexto} autoCapitalize="characters" autoCorrect={false} editable={!ocupado} />
          <Pressable disabled={!confirmado || ocupado} style={[s.cancelar, !confirmado && { opacity: 0.4 }]} onPress={eliminar}>
            <Text style={s.textoCancelar}>{ocupado ? 'Eliminando…' : 'Eliminar mi cuenta'}</Text>
          </Pressable>
          <View style={{ height: 24 }} />
        </ScrollView>
      </Modal>
    </>
  );
}