import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Guarda en Supabase la "dirección" de este teléfono para poder mandarle avisos
export async function registrarAvisos() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('citas', {
        name: 'Citas', importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId: Constants.expoConfig?.extra?.eas?.projectId,
    });
    const { error } = await supabase.rpc('guardar_token', { p_token: token });
    if (error) throw error;
    localStorage.setItem('servi_token', token);
  } catch (e) {
    // En Expo Go (Android) no hay avisos desde el servidor
    console.warn('Avisos:', e);
  }
}

// Al cerrar sesión, este teléfono deja de recibir avisos de la cuenta
// Devuelve false si no se pudo borrar, para avisar al usuario
export async function olvidarAvisos() {
  const token = localStorage.getItem('servi_token');
  if (!token) return true;
  const { error } = await supabase.rpc('borrar_token', { p_token: token });
  if (error) return false;
  localStorage.removeItem('servi_token');
  return true;
}