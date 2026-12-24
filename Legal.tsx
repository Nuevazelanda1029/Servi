import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

// LLENA ESTOS TRES DATOS ANTES DE PUBLICAR (serán públicos)
const RESPONSABLE = '[NOMBRE DEL RESPONSABLE]';
const DOMICILIO = '[DOMICILIO DE CONTACTO]';
const CORREO = '[CORREO DE SOPORTE]';

const PRIVACIDAD: [string, string][] = [
  ['Responsable', `${RESPONSABLE}, con domicilio en ${DOMICILIO}, es responsable de tus datos en SERVI. Contacto: ${CORREO}.`],
  ['Datos que guardamos', 'Nombre, teléfono, correo, fecha de nacimiento, sexo (opcional), foto, citas, opiniones, reportes, direcciones para servicios a domicilio, identificador para avisos y, de los negocios, datos del responsable, fotos, dirección y ubicación.'],
  ['Para qué los usamos', 'Crear tu cuenta, gestionar reservas, enviarte avisos, atender reportes y prevenir abusos.'],
  ['Quién puede verlos', 'El negocio donde reservas ve tu nombre, teléfono, foto y la dirección que le des para la cita. Tus opiniones son públicas, con tu nombre corto y foto. Usamos proveedores como Supabase, Expo y Google para operar la app.'],
  ['Tus derechos', `Puedes pedir acceso, corrección, cancelación u oposición al uso de tus datos, o retirar tu consentimiento, escribiendo a ${CORREO}.`],
  ['Eliminar tu cuenta', 'Desde Perfil > Configuración > Eliminar cuenta. Conservamos el historial de citas y calificaciones sin tu nombre ni teléfono, además de los reportes y los datos de contacto de negocios asociados a citas, para resolver reclamaciones.'],
  ['Cambios', 'Si este aviso cambia, lo publicaremos en la app.'],
];

const TERMINOS: [string, string][] = [
  ['Qué es SERVI', 'Una aplicación para reservar servicios con negocios independientes. Cada negocio es responsable del servicio que ofrece.'],
  ['Edad', 'Debes tener 18 años o más.'],
  ['Pagos', 'El anticipo y los reembolsos son por ahora una simulación: no se cobra dinero.'],
  ['Cancelaciones', 'Si cancelas con 24 horas o más, el reembolso es del 90% del anticipo. Con menos de 24 horas no hay reembolso. Si cancela el negocio, es del 100%.'],
  ['Cambios de horario', 'Puedes cambiar una cita hasta 2 veces, con 24 horas o más de anticipación.'],
  ['Opiniones y reportes', 'Deben ser verdaderos y respetuosos. Las opiniones se pueden editar hasta 30 días después de la cita.'],
  ['Suspensión', 'Un negocio puede ser suspendido por reportes de varios clientes o por incumplir estos términos.'],
];

export default function Legal({ s, c }: { s: any; c: any }) {
  const [abierto, setAbierto] = useState<'privacidad' | 'terminos' | null>(null);
  const secciones = abierto === 'terminos' ? TERMINOS : PRIVACIDAD;

  return (
    <>
      {([['privacidad', 'Aviso de privacidad', 'shield-checkmark-outline'], ['terminos', 'Términos de uso', 'document-text-outline']] as const).map(([id, titulo, icono]) => (
        <Pressable key={id} onPress={() => setAbierto(id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderColor: c.borde }}>
          <Ionicons name={icono} size={24} color={c.texto} />
          <Text style={[s.blanco, { flex: 1, fontSize: 16 }]}>{titulo}</Text>
          <Ionicons name="chevron-forward" size={20} color={c.suave} />
        </Pressable>
      ))}

      <Modal visible={abierto !== null} animationType="slide" onRequestClose={() => setAbierto(null)}>
        <ScrollView style={{ flex: 1, backgroundColor: c.fondo }} contentContainerStyle={{ padding: 20, paddingTop: 52, paddingBottom: 60, gap: 16 }}>
          <Pressable onPress={() => setAbierto(null)} accessibilityLabel="Atrás" style={{ alignSelf: 'flex-start', padding: 4 }}>
            <Ionicons name="arrow-back" size={28} color={c.texto} />
          </Pressable>
          <Text style={s.titulo}>{abierto === 'terminos' ? 'Términos de uso' : 'Aviso de privacidad'}</Text>
          {secciones.map(([titulo, texto]) => (
            <View key={titulo} style={{ gap: 6 }}>
              <Text style={s.nombre}>{titulo}</Text>
              <Text style={s.blanco}>{texto}</Text>
            </View>
          ))}
        </ScrollView>
      </Modal>
    </>
  );
}