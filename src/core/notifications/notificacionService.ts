import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform, Vibration } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function configurarNotificaciones(): Promise<boolean> {
  try {
    const esExpoGo = Constants.appOwnership === "expo";
    if (Platform.OS === "android" && !esExpoGo) {
      await Notifications.setNotificationChannelAsync("nuevos-libros", {
        name: "Nuevos libros en la biblioteca",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 400, 150, 400],
        lightColor: "#631320",
        enableVibrate: true,
      });
    }

    const { status: permisoActual } = await Notifications.getPermissionsAsync();
    let estadoFinal = permisoActual;

    if (permisoActual !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      estadoFinal = status;
    }

    return estadoFinal === "granted";
  } catch {
    return false;
  }
}

export async function notificarNuevoLibro(nombreLibro: string, categoria?: string): Promise<void> {
  // Vibración física doble inmediata (funciona siempre en Expo Go y en APK)
  Vibration.vibrate([0, 400, 150, 400]);

  try {
    const esExpoGo = Constants.appOwnership === "expo";
    if (esExpoGo) return; // En Expo Go Android no soporta notificaciones nativas

    const tienePermiso = await configurarNotificaciones();
    if (!tienePermiso) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "📚 ¡Nuevo libro disponible!",
        body: categoria
          ? `"${nombreLibro}" (${categoria}) ya está disponible en Mi Biblioteca.`
          : `"${nombreLibro}" ya está disponible en Mi Biblioteca.`,
        sound: true,
      },
      trigger: null,
    });
  } catch {
  }
}