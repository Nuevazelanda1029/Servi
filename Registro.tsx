import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, Pressable, Text, TextInput, View } from 'react-native';
import Legal from './Legal';
import { supabase } from './supabase';

type Props = { s: any; c: any; onCancelar: () => void };

const PASOS = [
  ['¿Cómo te llamas?', 'Así te verán los negocios al reservar.'],
  ['¿Cuándo naciste?', 'SERVI es para mayores de 18 años.'],
  ['¿Cuál es tu sexo?', 'Es opcional.'],
  ['Tu teléfono', 'Para que el negocio pueda avisarte de tu cita.'],
  ['Tu correo', 'Con él vas a iniciar sesión.'],
  ['Crea una contraseña', 'Mínimo 8 caracteres.'],
  ['Revisa tu correo', 'Escribe el código que te enviamos.'],
];

export default function Registro({ s, c, onCancelar }: Props) {
  const [paso, setPaso] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [dia, setDia] = useState('');
  const [mes, setMes] = useState('');
  const [anio, setAnio] = useState('');
  const [sexo, setSexo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [repetida, setRepetida] = useState('');
  const [codigo, setCodigo] = useState('');
  const [acepta, setAcepta] = useState(false);

  function atras() {
    if (paso === 0 || paso === 6) onCancelar();
    else setPaso(paso - 1);
  }

  // Botón "atrás" de Android
  useEffect(() => {
    const accion = BackHandler.addEventListener('hardwareBackPress', () => { atras(); return true; });
    return () => accion.remove();
  }, [paso]);

  function problema() {
    if (paso === 0 && (nombre.trim().length < 2 || apellido.trim().length < 2)) return 'Escribe tu nombre y apellido.';
    if (paso === 1) {
      const d = Number(dia), m = Number(mes), a = Number(anio);
      const fecha = new Date(a, m - 1, d);
      if (a < 1900 || fecha.getDate() !== d || fecha.getMonth() !== m - 1) return 'Escribe una fecha válida.';
      const limite = new Date();
      limite.setFullYear(limite.getFullYear() - 18);
      if (fecha > limite) return 'Debes tener 18 años o más para usar SERVI.';
    }
    if (paso === 3 && telefono.replace(/\D/g, '').length !== 10) return 'Escribe los 10 dígitos de tu teléfono.';
    if (paso === 4 && !/^\S+@\S+\.\S+$/.test(correo.trim())) return 'Ese correo no parece válido.';
    if (paso === 5 && clave.length < 8) return 'La contraseña necesita al menos 8 caracteres.';
    if (paso === 5 && clave !== repetida) return 'Las contraseñas no coinciden.';
    if (paso === 5 && !acepta) return 'Acepta el aviso de privacidad y los términos.';
    if (paso === 6 && codigo.length < 6) return 'Escribe el código completo.';
    return '';
  }

  async function siguiente() {
    const error = problema();
    if (error) return Alert.alert('Revisa', error);
    if (paso < 5) return setPaso(paso + 1);
    setOcupado(true);
    if (paso === 5) {
      const { data, error: fallo } = await supabase.auth.signUp({
        email: correo.trim(),
        password: clave,
        options: {
          data: {
            nombre: `${nombre.trim()} ${apellido.trim()}`,
            telefono: telefono.replace(/\D/g, ''),
            nacimiento: `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`,
            sexo: sexo || null,
          },
        },
      });
      setOcupado(false);
      if (fallo) return Alert.alert('No se pudo crear la cuenta', fallo.message);
      if (data.user && data.user.identities?.length === 0) return Alert.alert('Correo en uso', 'Ese correo ya tiene una cuenta.');
      if (!data.session) setPaso(6);
    } else {
      const { error: fallo } = await supabase.auth.verifyOtp({ email: correo.trim(), token: codigo, type: 'signup' });
      setOcupado(false);
      if (fallo) Alert.alert('Código incorrecto o vencido', 'Revísalo o pide uno nuevo.');
    }
  }

  async function reenviar() {
    const { error } = await supabase.auth.resend({ type: 'signup', email: correo.trim() });
    Alert.alert(error ? 'No se pudo reenviar' : 'Código enviado', error ? error.message : 'Revisa también la carpeta de spam.');
  }

  const campo = (props: any) => <TextInput style={s.buscador} placeholderTextColor="#64748b" {...props} />;

  return (
    <View style={{ gap: 18 }}>
      <Pressable onPress={atras} accessibilityLabel="Atrás" style={{ alignSelf: 'flex-start', padding: 4 }}>
        <Ionicons name="arrow-back" size={26} color={c.texto} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {PASOS.map((_, i) => (
          <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= paso ? '#0a84ff' : c.borde }} />
        ))}
      </View>
      <Text style={s.titulo}>{PASOS[paso][0]}</Text>
      <Text style={s.gris}>{PASOS[paso][1]}</Text>

      {paso === 0 && (
        <>
          {campo({ placeholder: 'Nombre', value: nombre, onChangeText: setNombre })}
          {campo({ placeholder: 'Apellido', value: apellido, onChangeText: setApellido })}
        </>
      )}
      {paso === 1 && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {([['Día', dia, setDia, 2], ['Mes', mes, setMes, 2], ['Año', anio, setAnio, 4]] as const).map(([etiqueta, valor, cambiar, largo]) => (
            <TextInput key={etiqueta} style={[s.buscador, { flex: largo === 4 ? 1.6 : 1, textAlign: 'center' }]} placeholder={etiqueta}
              placeholderTextColor="#64748b" value={valor} onChangeText={cambiar} keyboardType="number-pad" maxLength={largo} />
          ))}
        </View>
      )}
      {paso === 2 && ['Mujer', 'Hombre', 'Prefiero no decirlo'].map(x => (
        <Pressable key={x} style={[s.opcion, sexo === x && s.elegida]} onPress={() => setSexo(x)}>
          <Text style={s.blanco}>{x}</Text>
          <Ionicons name={sexo === x ? 'radio-button-on' : 'radio-button-off'} size={22} color={c.verde} />
        </Pressable>
      ))}
      {paso === 3 && campo({ placeholder: '10 dígitos', value: telefono, onChangeText: setTelefono, keyboardType: 'phone-pad' })}
      {paso === 4 && campo({ placeholder: 'correo@ejemplo.com', value: correo, onChangeText: setCorreo, keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false })}
      {paso === 5 && (
        <>
          {campo({ placeholder: 'Contraseña', value: clave, onChangeText: setClave, secureTextEntry: true, autoCapitalize: 'none' })}
          {campo({ placeholder: 'Repite la contraseña', value: repetida, onChangeText: setRepetida, secureTextEntry: true, autoCapitalize: 'none' })}
          <Text style={s.gris}>Al crear tu cuenta, SERVI guarda estos datos para manejarla. Los negocios donde reserves verán tu nombre, teléfono y foto.</Text>
          <Legal s={s} c={c} />
          <Pressable onPress={() => setAcepta(!acepta)} accessibilityRole="checkbox" accessibilityState={{ checked: acepta }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name={acepta ? 'checkbox' : 'square-outline'} size={24} color={c.verde} />
            <Text style={[s.blanco, { flex: 1 }]}>Acepto el aviso de privacidad y los términos de uso</Text>
          </Pressable>
        </>
      )}
      {paso === 6 && (
        <>
          {campo({ placeholder: 'Código', value: codigo, onChangeText: setCodigo, keyboardType: 'number-pad', maxLength: 10 })}
          <Pressable onPress={reenviar} style={{ alignItems: 'center', padding: 8 }}>
            <Text style={s.verde}>Enviar otro código</Text>
          </Pressable>
        </>
      )}

      <Pressable disabled={ocupado} style={s.boton} onPress={siguiente}>
        <Text style={s.textoBoton}>{ocupado ? 'Un momento…' : paso === 5 ? 'Crear cuenta' : paso === 6 ? 'Verificar' : 'Siguiente'}</Text>
      </Pressable>
    </View>
  );
}
