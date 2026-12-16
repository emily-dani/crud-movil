import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Alert, Linking, Platform, Vibration } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function configurarNotificaciones(mostrarAvisoSiNiega = false): Promise<boolean> {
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

    if (estadoFinal !== "granted") {
      if (mostrarAvisoSiNiega) {
        Alert.alert(
          "Permiso de notificaciones denegado",
          "El libro se guardó correctamente, pero no recibirás avisos visuales hasta que actives las notificaciones en Configuración o en Ajustes del teléfono.",
          [
            { text: "Entendido", style: "cancel" },
            { text: "Abrir Ajustes", onPress: () => Linking.openSettings() },
          ]
        );
      }
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export async function notificarNuevoLibro(nombreLibro: string, categoria?: string): Promise<void> {
  // Vibración física doble inmediata 
  Vibration.vibrate([0, 400, 150, 400]);

  try {
    const esExpoGo = Constants.appOwnership === "expo";
    if (esExpoGo) return; // En Expo Go Android no soporta notificaciones nativas -_-..

    const tienePermiso = await configurarNotificaciones(true);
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