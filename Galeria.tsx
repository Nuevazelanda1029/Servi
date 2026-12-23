import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Image, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

type Foto = { id: number; url: string };

// Miniaturas que al tocarlas se abren en pantalla completa; se desliza para ver las demás
export default function Galeria({ fotos }: { fotos: Foto[] }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const [actual, setActual] = useState(0);
  const { width, height } = useWindowDimensions();

  function abrir(i: number) {
    setActual(i);
    setAbierta(i);
  }

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {fotos.map((f, i) => (
          <Pressable key={f.id} onPress={() => abrir(i)} accessibilityLabel={`Ver foto ${i + 1}`}>
            <Image source={{ uri: f.url }} style={{ width: 220, height: 220, borderRadius: 18 }} />
          </Pressable>
        ))}
      </ScrollView>

      <Modal visible={abierta !== null} transparent animationType="fade" onRequestClose={() => setAbierta(null)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          {abierta !== null && (
            <FlatList
              data={fotos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={f => String(f.id)}
              initialScrollIndex={abierta}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              onMomentumScrollEnd={e => setActual(Math.round(e.nativeEvent.contentOffset.x / width))}
              renderItem={({ item }) => <Image source={{ uri: item.url }} style={{ width, height }} resizeMode="contain" />}
            />
          )}
          <Pressable onPress={() => setAbierta(null)} accessibilityLabel="Cerrar" style={{ position: 'absolute', top: 44, right: 16, padding: 10 }}>
            <Ionicons name="close" size={32} color="#fff" />
          </Pressable>
          <Text style={{ position: 'absolute', bottom: 40, alignSelf: 'center', color: '#fff', fontSize: 15 }}>{actual + 1} / {fotos.length}</Text>
        </View>
      </Modal>
    </>
  );
}