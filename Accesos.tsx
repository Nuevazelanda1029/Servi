import { Alert, Image, Linking, Pressable, Text, View } from 'react-native';

// Iconos 3D a color
const ICONOS = {
  servicios: require('./assets/iconos/servicios.png'),
  viaje: require('./assets/iconos/viaje.png'),
  comida: require('./assets/iconos/comida.png'),
  tienda: require('./assets/iconos/tienda.png'),
  entrega: require('./assets/iconos/entrega.png'),
  citas: require('./assets/iconos/citas.png'),
  favoritos: require('./assets/iconos/favoritos.png'),
  cercanos: require('./assets/iconos/cercanos.png'),
  negocio: require('./assets/iconos/negocio.png'),
  ayuda: require('./assets/iconos/ayuda.png'),
};

type Props = {
  s: any; c: any; nombre?: string;
  onServicios: () => void; onCitas: () => void; onFavoritos: () => void; onCercanos: () => void; onNegocio: () => void;
};

// Menú principal del inicio. Lo que aún no existe se muestra como "Pronto"
export default function Accesos({ s, c, nombre, onServicios, onCitas, onFavoritos, onCercanos, onNegocio }: Props) {
  const pronto = (que: string) => () => Alert.alert(`${que} llegará pronto`, 'Todavía no está disponible en SERVI.');
  const ayuda = () => Linking.openURL('https://wa.me/529622113136?text=Hola%2C%20necesito%20ayuda%20con%20SERVI')
    .catch(() => Alert.alert('No se pudo abrir WhatsApp', 'Escríbenos al 962 211 3136.'));

  const filas: [string, keyof typeof ICONOS, () => void, boolean?][][] = [
    [
      ['Servicios', 'servicios', onServicios],
      ['Viaje', 'viaje', pronto('Viajes'), true],
      ['Comida', 'comida', pronto('Comida'), true],
      ['Tienda', 'tienda', pronto('La tienda'), true],
      ['Entrega', 'entrega', pronto('Entregas'), true],
    ],
    [
      ['Mis citas', 'citas', onCitas],
      ['Favoritos', 'favoritos', onFavoritos],
      ['Cercanos', 'cercanos', onCercanos],
      ['Mi negocio', 'negocio', onNegocio],
      ['Ayuda', 'ayuda', ayuda],
    ],
  ];

  return (
    <>
      <Text style={[s.titulo, { fontSize: 22 }]} numberOfLines={1}>¡Hola{nombre ? `, ${nombre.split(' ')[0]}` : ''}!</Text>
      <View style={[s.tarjeta, { paddingVertical: 14, paddingHorizontal: 4, gap: 8 }]}>
        {filas.map((fila, i) => (
          <View key={i} style={{ flexDirection: 'row' }}>
            {fila.map(([titulo, icono, accion, proximo]) => (
              <Pressable key={titulo} onPress={accion} style={{ flex: 1, alignItems: 'center', gap: 4 }}
                accessibilityLabel={proximo ? `${titulo}, próximamente` : titulo}>
                <Image source={ICONOS[icono]} style={{ width: 44, height: 44 }} />
                <Text style={{ color: c.texto, fontSize: 11, fontWeight: '600', textAlign: 'center' }} numberOfLines={1}>{titulo}</Text>
                {proximo && <Text style={{ color: c.suave, fontSize: 9 }}>Pronto</Text>}
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </>
  );
}8