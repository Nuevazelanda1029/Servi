import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, Pressable, Text, TextInput, View } from 'react-native';
import { supabase } from './supabase';

type Props = { s: any; c: any; correoInicial: string; onSalir: () => void };

export default function Recuperar({ s, c, correoInicial, onSalir }: Props) {
  const [correo, setCorreo] = useState(correoInicial);
  const [enviado, setEnviado] = useState(false);
  const [verificado, setVerificado] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [clave, setClave] = useState('');
  const [repetida, setRepetida] = useState('');
  const [ocupado, setOcupado] = useState(false);

  // Botón "atrás" de Android
  useEffect(() => {
    const accion = BackHandler.addEventListener('hardwareBackPress', () => { onSalir(); return true; });
    return () => accion.remove();
  }, []);

  async function enviarCodigo() {
    if (!/^\S+@\S+\.\S+$/.test(correo.trim())) return Alert.alert('Revisa', 'Ese correo no parece válido.');
    setOcupado(true);
    const { error } = await supabase.auth.resetPasswordForEmail(correo.trim());
    setOcupado(false);
    if (error) return Alert.alert('No se pudo enviar el correo', error.message);
    setEnviado(true);
  }

  async function guardar() {
    if (!verificado && codigo.trim().length < 6) return Alert.alert('Revisa', 'Escribe el código completo.');
    if (clave.length < 8) return Alert.alert('Revisa', 'La contraseña necesita al menos 8 caracteres.');
    if (clave !== repetida) return Alert.alert('Revisa', 'Las contraseñas no coinciden.');

    setOcupado(true);
    // El código solo sirve una vez: si ya se comprobó, no se repite
    if (!verificado) {
      const { error } = await supabase.auth.verifyOtp({ email: correo.trim(), token: codigo.trim(), type: 'recovery' });
      if (error) {
        setOcupado(false);
        return Alert.alert('Código incorrecto o vencido', 'Revísalo o pide uno nuevo.');
      }
      setVerificado(true);
    }
    const { error } = await supabase.auth.updateUser({ password: clave });
    setOcupado(false);
    if (error) return Alert.alert('No se pudo cambiar', 'Prueba con una contraseña distinta a la anterior.\n\n' + error.message);
    Alert.alert('Listo', 'Tu contraseña se cambió.');
    onSalir();
  }

  return (
    <View style={{ gap: 18 }}>
      <Pressable onPress={onSalir} accessibilityLabel="Atrás" style={{ alignSelf: 'flex-start', padding: 4 }}>
        <Ionicons name="arrow-back" size={26} color={c.texto} />
      </Pressable>
      <Text style={s.titulo}>Recuperar contraseña</Text>

      {!enviado ? (
        <>
          <Text style={s.gris}>Escribe tu correo y te enviaremos un código.</Text>
          <TextInput style={s.buscador} placeholder="correo@ejemplo.com" placeholderTextColor="#64748b"
            value={correo} onChangeText={setCorreo} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
          <Pressable disabled={ocupado} style={s.boton} onPress={enviarCodigo}>
            <Text style={s.textoBoton}>{ocupado ? 'Enviando…' : 'Enviar código'}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={s.gris}>Si {correo.trim()} tiene una cuenta, le llegará un código. Revisa también el spam.</Text>
          {!verificado && (
            <TextInput style={s.buscador} placeholder="Código" placeholderTextColor="#64748b"
              value={codigo} onChangeText={setCodigo} keyboardType="number-pad" maxLength={10} />
          )}
          <TextInput style={s.buscador} placeholder="Contraseña nueva (mínimo 8)" placeholderTextColor="#64748b"
            value={clave} onChangeText={setClave} secureTextEntry autoCapitalize="none" />
          <TextInput style={s.buscador} placeholder="Repite la contraseña" placeholderTextColor="#64748b"
            value={repetida} onChangeText={setRepetida} secureTextEntry autoCapitalize="none" />
          <Pressable disabled={ocupado} style={s.boton} onPress={guardar}>
            <Text style={s.textoBoton}>{ocupado ? 'Guardando…' : 'Cambiar contraseña'}</Text>
          </Pressable>
          {!verificado && (
            <Pressable disabled={ocupado} onPress={enviarCodigo} style={{ alignItems: 'center', padding: 8 }}>
              <Text style={s.verde}>Enviar otro código</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}