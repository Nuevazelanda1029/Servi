import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Muestra el aviso aunque la app esté abierta
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

type Aviso = { id: number; fecha: string; negocio: string; fin?: string | null; calificar?: boolean };

// Una tarea a la vez, para que no se crucen
let turno: Promise<void> = Promise.resolve();

// Borra los recordatorios anteriores y programa los de las citas próximas
export function programarRecordatorios(citas: Aviso[]) {
  turno = turno.then(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!citas.length) return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('citas', {
        name: 'Citas', importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return;

    for (const cita of citas) {
      const inicio = new Date(cita.fecha);
      const hora = `${inicio.getHours()}:${String(inicio.getMinutes()).padStart(2, '0')}`;
      for (const [horas, titulo] of [[24, 'Tu cita es mañana'], [1, 'Tu cita es en 1 hora']] as const) {
        const cuando = new Date(inicio.getTime() - horas * 3600000);
        if (cuando.getTime() <= Date.now()) continue;
        await Notifications.scheduleNotificationAsync({
          identifier: `cita-${cita.id}-${horas}`,
          content: { title: titulo, body: `${cita.negocio}, a las ${hora}` },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: cuando, channelId: 'citas' },
        });
      }
      // Una hora después de terminar se invita a calificar
      const despues = cita.calificar && cita.fin ? new Date(new Date(cita.fin).getTime() + 3600000) : null;
      if (despues && despues.getTime() > Date.now()) {
        await Notifications.scheduleNotificationAsync({
          identifier: `cita-${cita.id}-calificar`,
          content: { title: '¿Cómo te fue?', body: `Califica tu cita en ${cita.negocio}` },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: despues, channelId: 'citas' },
        });
      }
    }
  }).catch(e => console.warn('Recordatorios:', e));
}