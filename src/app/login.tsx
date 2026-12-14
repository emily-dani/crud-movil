import {
    iniciarSesion,
    iniciarSesionConHuella,
    puedeUsarHuella,
    registrarUsuario,
} from "@/core/auth/authService";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function LoginScreen() {
  const router = useRouter();
  const [modoRegistro, setModoRegistro] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);

  const [huellaDisponible, setHuellaDisponible] = useState(false);
  const [usuarioHuella, setUsuarioHuella] = useState<string | null>(null);

  useEffect(() => {
    verificarBiometria();
  }, []);

  async function verificarBiometria() {
    const { disponible, usuario } = await puedeUsarHuella();
    setHuellaDisponible(disponible);
    setUsuarioHuella(usuario);
  }

  async function manejarSubmit() {
    if (!username.trim() || !password.trim()) {
      Alert.alert("Campos requeridos", "Ingresa tu usuario y contraseña.");
      return;
    }

    if (modoRegistro && !email.trim()) {
      Alert.alert("Campo requerido", "Ingresa tu correo electrónico para registrarte.");
      return;
    }

    setCargando(true);
    try {
      if (modoRegistro) {
        await registrarUsuario(username.trim(), email.trim(), password);
        Alert.alert(
          "Cuenta creada",
          "Tu cuenta se creó correctamente y quedó vinculada a tu huella digital."
        );
        setModoRegistro(false);
        await verificarBiometria();
      } else {
        await iniciarSesion(username.trim(), password);
        router.replace("/" as any);
      }
    } catch (error: any) {
      Alert.alert("Error", error.message || "No se pudo completar la operación.");
    } finally {
      setCargando(false);
    }
  }

  async function manejarHuella() {
    setCargando(true);
    try {
      await iniciarSesionConHuella();
      router.replace("/" as any);
    } catch (error: any) {
      Alert.alert("Autenticación biométrica", error.message || "No se pudo verificar la huella.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContenido}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Cabecera con logo de libro */}
          <View style={styles.marcaContenedor}>
            <View style={styles.logoCaja}>
              <Ionicons name="book-outline" size={30} color="#631320" />
            </View>
            <Text style={styles.marcaTexto}>MI BIBLIOTECA</Text>
          </View>

          {/* Tarjeta principal blanca */}
          <View style={styles.tarjeta}>
            <Text style={styles.titulo}>
              {modoRegistro ? "Crear Cuenta" : "Iniciar Sesión"}
            </Text>
            <Text style={styles.subtitulo}>
              {modoRegistro ? "Regístrate para acceder" : "Accede a la biblioteca"}
            </Text>

            {/* Campo Usuario */}
            <Text style={styles.etiqueta}>Usuario</Text>
            <View style={styles.inputContenedor}>
              <Ionicons name="person-outline" size={18} color="#7A6869" style={styles.iconoIzq} />
              <TextInput
                style={styles.input}
                placeholder="Ingresa tu usuario"
                placeholderTextColor="#9E8E8F"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
            </View>

            {/* Campo Correo (solo en modo registro) */}
            {modoRegistro && (
              <>
                <Text style={styles.etiqueta}>Correo electrónico</Text>
                <View style={styles.inputContenedor}>
                  <Ionicons name="mail-outline" size={18} color="#7A6869" style={styles.iconoIzq} />
                  <TextInput
                    style={styles.input}
                    placeholder="Ingresa tu correo"
                    placeholderTextColor="#9E8E8F"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </>
            )}

            {/* Campo Contraseña */}
            <Text style={styles.etiqueta}>Contraseña</Text>
            <View style={styles.inputContenedor}>
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color="#7A6869"
                style={styles.iconoIzq}
              />
              <TextInput
                style={styles.input}
                placeholder="Ingresa tu contraseña"
                placeholderTextColor="#9E8E8F"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!mostrarPassword}
              />
              <TouchableOpacity
                onPress={() => setMostrarPassword(!mostrarPassword)}
                hitSlop={10}
              >
                <Ionicons
                  name={mostrarPassword ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  color="#7A6869"
                />
              </TouchableOpacity>
            </View>

            {/* Botón Principal Ingresar / Registrarse */}
            <TouchableOpacity
              style={styles.botonPrincipal}
              onPress={manejarSubmit}
              disabled={cargando}
              activeOpacity={0.85}
            >
              {cargando ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.textoBotonPrincipal}>
                  {modoRegistro ? "Registrarme" : "Ingresar"}
                </Text>
              )}
            </TouchableOpacity>

            {/* Botón Secundario Huella Digital */}
            {!modoRegistro && huellaDisponible && (
              <TouchableOpacity
                style={styles.botonHuella}
                onPress={manejarHuella}
                disabled={cargando}
                activeOpacity={0.85}
              >
                <Ionicons name="finger-print-outline" size={20} color="#631320" />
                <Text style={styles.textoBotonHuella}>
                  Ingresar con huella{usuarioHuella ? ` (${usuarioHuella})` : ""}
                </Text>
              </TouchableOpacity>
            )}

            {/* Enlace inferior para alternar entre Login y Registro */}
            <TouchableOpacity
              style={styles.enlaceContenedor}
              onPress={() => setModoRegistro(!modoRegistro)}
            >
              <Text style={styles.enlaceTextoSuave}>
                {modoRegistro ? "¿Ya tienes cuenta? " : "¿No tienes cuenta? "}
                <Text style={styles.enlaceTextoDestacado}>
                  {modoRegistro ? "Inicia sesión" : "Regístrate aquí"}
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FAF7F5",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  flex: {
    flex: 1,
  },
  scrollContenido: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  marcaContenedor: {
    alignItems: "center",
    marginBottom: 24,
  },
  logoCaja: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: "#F9ECEE",
    borderWidth: 1,
    borderColor: "#EEDCE0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  marcaTexto: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: "#631320",
  },
  tarjeta: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#EFE6E3",
    paddingHorizontal: 22,
    paddingVertical: 28,
    shadowColor: "#231718",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  titulo: {
    fontSize: 25,
    fontWeight: "700",
    color: "#1E1415",
    textAlign: "center",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    marginBottom: 6,
  },
  subtitulo: {
    fontSize: 13,
    color: "#7A6869",
    textAlign: "center",
    marginBottom: 22,
  },
  etiqueta: {
    fontSize: 12,
    fontWeight: "700",
    color: "#231718",
    marginBottom: 6,
    marginLeft: 2,
  },
  inputContenedor: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAF7F5",
    borderWidth: 1,
    borderColor: "#EAE1DE",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 16,
  },
  iconoIzq: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#1E1415",
  },
  botonPrincipal: {
    backgroundColor: "#631320",
    borderRadius: 25,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  textoBotonPrincipal: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  botonHuella: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F9ECEE",
    borderWidth: 1,
    borderColor: "#EEDCE0",
    borderRadius: 25,
    height: 48,
    marginTop: 12,
    gap: 8,
  },
  textoBotonHuella: {
    color: "#631320",
    fontSize: 14,
    fontWeight: "700",
  },
  enlaceContenedor: {
    marginTop: 22,
    alignItems: "center",
  },
  enlaceTextoSuave: {
    fontSize: 13,
    color: "#6E5D5E",
  },
  enlaceTextoDestacado: {
    color: "#631320",
    fontWeight: "700",
  },
});