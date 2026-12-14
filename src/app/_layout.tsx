import { obtenerToken } from "@/core/auth/authService";
import { Slot, useRouter, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

export default function RootLayout() {
  const [verificando, setVerificando] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const verificarSesion = async () => {
      try {
        const token = await obtenerToken();
        const enPantallaLogin = (segments[0] as string) === "login";

        if (!token && !enPantallaLogin) {
          // No hay sesión y quiere ver rutas protegidas
          router.replace("/login" as any);
        } else if (token && enPantallaLogin) {
          // Ya tiene sesión y está en Login 
          router.replace("/");
        }
      } finally {
        setVerificando(false);
      }
    };

    verificarSesion();
  }, [segments]);

  if (verificando) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return <Slot />;
}