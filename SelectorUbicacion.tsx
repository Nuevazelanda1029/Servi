import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Modal, Pressable, Text, TextInput, View } from 'react-native';
import MapView from 'react-native-maps';

export type Punto = { lat: number; lng: number };
type Props = {
  visible: boolean;
  titulo: string;
  inicial: Punto | null;
  s: any;
  c: any;
  onCerrar: () => void;
  onElegir: (p: Punto) => void;
};

const TAPACHULA: Punto = { lat: 14.9056, lng: -92.2634 };
const region = (p: Punto) => ({ latitude: p.lat, longitude: p.lng, latitudeDelta: 0.008, longitudeDelta: 0.008 });

export default function SelectorUbicacion({ visible, titulo, inicial, s, c, onCerrar, onElegir }: Props) {
  const mapa = useRef<any>(null);
  const [centro, setCentro] = useState<Punto>(inicial ?? TAPACHULA);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);

  // Cada vez que se abre, empieza en la ubicación guardada
  useEffect(() => {
    if (visible) {
      setCentro(inicial ?? TAPACHULA);
      setTexto('');
    }
  }, [visible]);

  function mover(p: Punto) {
    setCentro(p);
    mapa.current?.animateToRegion(region(p), 600);
  }

  async function permiso() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    return status === 'granted';
  }

  async function buscar() {
    if (!texto.trim()) return;
    Keyboard.dismiss();
    setOcupado(true);
    try {
      if (!(await permiso())) return Alert.alert('Sin permiso', 'Mueve el mapa con el dedo hasta el lugar correcto.');
      const [r] = await Location.geocodeAsync(`${texto.trim()}, Tapachula, Chiapas, México`);
      if (!r) return Alert.alert('No la encontramos', 'Mueve el mapa con el dedo hasta el lugar correcto.');
      mover({ lat: r.latitude, lng: r.longitude });
    } catch {
      Alert.alert('No se pudo buscar', 'Mueve el mapa con el dedo hasta el lugar correcto.');
    } finally {
      setOcupado(false);
    }
  }

  async function usarActual() {
    setOcupado(true);
    try {
      if (!(await permiso())) return Alert.alert('Sin permiso', 'Activa el permiso de ubicación.');
      const { coords } = await Location.getCurrentPositionAsync({});
      mover({ lat: coords.latitude, lng: coords.longitude });
    } catch {
      Alert.alert('No se pudo detectar', 'Revisa que la ubicación del teléfono esté encendida.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <View style={{ flex: 1, backgroundColor: c.fondo, padding: 20, paddingTop: 52, paddingBottom: 36, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={onCerrar} accessibilityLabel="Atrás" style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={26} color={c.texto} />
          </Pressable>
          <Text style={[s.subtitulo, { marginTop: 0, flex: 1 }]}>{titulo}</Text>
        </View>

        <TextInput style={s.buscador} placeholder="Calle, número o colonia" placeholderTextColor="#64748b"
          value={texto} onChangeText={setTexto} onSubmitEditing={buscar} returnKeyType="search" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable disabled={ocupado} style={[s.chip, { flex: 1 }]} onPress={buscar}>
            <Text style={[s.verde, { textAlign: 'center' }]}>Buscar</Text>
          </Pressable>
          <Pressable disabled={ocupado} style={[s.chip, { flex: 1 }]} onPress={usarActual}>
            <Text style={[s.verde, { textAlign: 'center' }]}>Mi ubicación</Text>
          </Pressable>
        </View>

        <Text style={s.gris}>Mueve el mapa hasta que el pin quede en el lugar correcto.</Text>
        <View style={{ flex: 1, borderRadius: 20, overflow: 'hidden' }}>
          <MapView ref={mapa} style={{ flex: 1 }} initialRegion={region(inicial ?? TAPACHULA)}
            onRegionChangeComplete={(r: any) => setCentro({ lat: r.latitude, lng: r.longitude })} />
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="location" size={44} color="#2563eb" style={{ marginBottom: 40 }} />
          </View>
        </View>

        <Pressable disabled={ocupado} style={s.boton} onPress={() => onElegir(centro)}>
          <Text style={s.textoBoton}>{ocupado ? 'Un momento…' : 'Usar este punto'}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
