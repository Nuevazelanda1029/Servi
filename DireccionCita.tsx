import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, Text, TextInput } from 'react-native';
import { supabase } from './supabase';

// Dirección privada de una cita: solo la ven el cliente y el negocio
export default function DireccionCita({ s, cita, tipo, esCliente }: { s: any; cita: number; tipo?: string; esCliente?: boolean }) {
  const [direccion, setDireccion] = useState<string | null>(null);
  const [nueva, setNueva] = useState('');

  async function cargar() {
    const { data } = await supabase.rpc('direccion_cita', { p_cita: cita });
    setDireccion(data ?? null);
  }

  useEffect(() => { cargar(); }, [cita]);

  async function guardar() {
    if (nueva.trim().length < 10) return Alert.alert('Revisa', 'Escribe calle, número, colonia y referencias.');
    const { error } = await supabase.rpc('guardar_direccion', { p_cita: cita, p_direccion: nueva.trim() });
    if (error) return Alert.alert('No se pudo guardar', error.message);
    cargar();
  }

  if (direccion) {
    return (
      <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`)}>
        <Text style={s.blanco}>Dirección: {direccion}</Text>
        <Text style={s.verde}>Abrir en el mapa</Text>
      </Pressable>
    );
  }
  if (!esCliente || tipo !== 'domicilio') return null;

  return (
    <>
      <TextInput style={s.buscador} placeholder="Tu dirección para esta cita" placeholderTextColor="#64748b" value={nueva} onChangeText={setNueva} multiline />
      <Pressable style={s.chip} onPress={guardar}>
        <Text style={[s.verde, { textAlign: 'center' }]}>Guardar dirección</Text>
      </Pressable>
    </>
  );
}