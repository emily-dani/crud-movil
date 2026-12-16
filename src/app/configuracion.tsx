import {
    eliminarCuentaLocal,
    guardarPerfilUsuario,
    obtenerPerfilUsuario,
} from "@/core/auth/authService";
import { Ionicons } from "@expo/vector-icons";
import { useCameraPermissions } from "expo-camera";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    AppState,
    KeyboardAvoidingView,
    Linking,
    Platform,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function ConfiguracionScreen() {
  const router = useRouter();
  const [cargando, setCargando] = useState(true);
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [nombreCompleto, setNombreCompleto] = useState("");
  const [email, setEmail] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [categoriaFavorita, setCategoriaFavorita] = useState("");
  const [esAdmin, setEsAdmin] = useState(false);

  // Estados de permisos de periféricos
  const [camaraPermiso, pedirPermisoCamara] = useCameraPermissions();
  const [notificacionesActivas, setNotificacionesActivas] = useState(false);

  useEffect(() => {
    cargarDatos();
    revisarEstadoNotificaciones();

    // Sincronizar automáticamente cuando el usuario vuelve desde Ajustes de Android
    const suscripcion = AppState.addEventListener("change", (estado) => {
      if (estado === "active") {
        revisarEstadoNotificaciones();
      }
    });

    return () => suscripcion.remove();
  }, []);

  async function revisarEstadoNotificaciones() {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      setNotificacionesActivas(status === "granted");
    } catch {
      setNotificacionesActivas(false);
    }
  }

  async function cargarDatos() {
    setCargando(true);
    try {
      const perfil = await obtenerPerfilUsuario();
      setNombreCompleto(perfil.nombreCompleto);
      setEmail(perfil.email);
      setCiudad(perfil.ciudad);
      setCategoriaFavorita(perfil.categoriaFavorita);
      setEsAdmin(perfil.esAdmin);
    } finally {
      setCargando(false);
    }
  }

  async function manejarCambioCamara() {
    if (camaraPermiso?.granted) {
      Alert.alert(
        "Cámara activa",
        "El permiso de cámara está activo. Si deseas desactivarlo, puedes hacerlo desde los ajustes del dispositivo.",
        [
          { text: "Cerrar", style: "cancel" },
          { text: "Ir a Ajustes", onPress: () => Linking.openSettings() },
        ]
      );
      return;
    }

    const res = await pedirPermisoCamara();
    if (!res.granted) {
      Alert.alert(
        "Permiso de cámara denegado",
        "Para usar el escáner QR debes habilitar el permiso de Cámara en los ajustes de tu teléfono.",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Abrir Ajustes", onPress: () => Linking.openSettings() },
        ]
      );
    }
  }

  async function manejarCambioNotificaciones() {
    if (notificacionesActivas) {
      Alert.alert(
        "Notificaciones activas",
        "Las notificaciones están activas. Si deseas desactivarlas, hazlo desde los ajustes del dispositivo.",
        [
          { text: "Cerrar", style: "cancel" },
          { text: "Ir a Ajustes", onPress: () => Linking.openSettings() },
        ]
      );
      return;
    }

    const { status } = await Notifications.requestPermissionsAsync();
    if (status === "granted") {
      setNotificacionesActivas(true);
    } else {
      Alert.alert(
        "Permiso de notificaciones denegado",
        "Activa las Notificaciones en los ajustes de tu teléfono para recibir avisos al agregar libros.",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Abrir Ajustes", onPress: () => Linking.openSettings() },
        ]
      );
    }
  }

  function obtenerIniciales(nombre: string): string {
    const partes = nombre.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return "US";
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
  }

  function obtenerCiudadCorta(ciudadTexto: string): string {
    return (ciudadTexto.split(",")[0] || "QUITO").trim().toUpperCase();
  }

  async function manejarGuardarOEditar() {
    if (!editando) {
      setEditando(true);
      return;
    }

    if (!nombreCompleto.trim()) {
      Alert.alert("Campo requerido", "El nombre completo no puede estar vacío.");
      return;
    }

    setGuardando(true);
    try {
      await guardarPerfilUsuario({
        nombreCompleto,
        email,
        ciudad,
        categoriaFavorita,
      });
      setEditando(false);
      Alert.alert("Cambios guardados", "Tu perfil se actualizó correctamente.");
    } catch {
      Alert.alert("Error", "No se pudieron guardar los cambios.");
    } finally {
      setGuardando(false);
    }
  }

  function confirmarEliminarCuenta() {
    Alert.alert(
      "Eliminar cuenta",
      "¿Estás seguro de que deseas eliminar tus datos de cuenta en este dispositivo y cerrar sesión?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar cuenta",
          style: "destructive",
          onPress: async () => {
            await eliminarCuentaLocal();
            router.replace("/login" as any);
          },
        },
      ]
    );
  }

  if (cargando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color="#631320" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Cabecera */}
      <View style={styles.header}>
        <View style={styles.headerIzquierda}>
          <TouchableOpacity style={styles.botonVolver} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={20} color="#231718" />
          </TouchableOpacity>
          <Text style={styles.headerTitulo}>Configuración</Text>
        </View>

        <TouchableOpacity
          style={[styles.botonEditar, editando && styles.botonGuardarActivo]}
          onPress={manejarGuardarOEditar}
          disabled={guardando}
        >
          <Ionicons
            name={editando ? "checkmark-outline" : "pencil-outline"}
            size={15}
            color={editando ? "#FFFFFF" : "#631320"}
          />
          <Text style={[styles.textoBotonEditar, editando && styles.textoBotonGuardarActivo]}>
            {guardando ? "Guardando..." : editando ? "Guardar" : "Editar"}
          </Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.contenido}
          showsVerticalScrollIndicator={false}
        >
          {/* Tarjeta superior de perfil */}
          <View style={styles.tarjetaPerfil}>
            <View style={styles.avatar}>
              <Text style={styles.avatarTexto}>{obtenerIniciales(nombreCompleto)}</Text>
            </View>

            <View style={styles.infoPerfil}>
              <Text style={styles.nombrePerfil} numberOfLines={1}>
                {nombreCompleto || "Usuario"}
              </Text>
              <Text style={styles.emailPerfil} numberOfLines={1}>
                {email || "sin-correo@correo.com"}
              </Text>
              <Text style={styles.rolPerfil}>
                {esAdmin ? "ADMINISTRADOR" : "LECTORA ACTIVA"} • {obtenerCiudadCorta(ciudad)}
              </Text>
            </View>
          </View>

          {/* Sección DATOS DEL USUARIO */}
          <Text style={styles.seccionTitulo}>DATOS DEL USUARIO</Text>

          <View style={styles.grupoCampos}>
            {/* Nombre completo */}
            <View style={[styles.filaCampo, styles.bordeInferior]}>
              <View style={styles.iconoCampo}>
                <Ionicons name="person-outline" size={18} color="#7A1C2A" />
              </View>
              <View style={styles.textoCampoContenedor}>
                <Text style={styles.etiquetaCampo}>Nombre completo</Text>
                {editando ? (
                  <TextInput
                    style={styles.inputCampo}
                    value={nombreCompleto}
                    onChangeText={setNombreCompleto}
                    placeholder="Ingresa tu nombre"
                    placeholderTextColor="#9E8E8F"
                  />
                ) : (
                  <Text style={styles.valorCampo}>{nombreCompleto}</Text>
                )}
              </View>
            </View>

            {/* Correo electrónico */}
            <View style={[styles.filaCampo, styles.bordeInferior]}>
              <View style={styles.iconoCampo}>
                <Ionicons name="mail-outline" size={18} color="#7A1C2A" />
              </View>
              <View style={styles.textoCampoContenedor}>
                <Text style={styles.etiquetaCampo}>Correo electrónico</Text>
                {editando ? (
                  <TextInput
                    style={styles.inputCampo}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="correo@ejemplo.com"
                    placeholderTextColor="#9E8E8F"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                ) : (
                  <Text style={styles.valorCampo}>{email}</Text>
                )}
              </View>
            </View>

            {/* Ciudad */}
            <View style={[styles.filaCampo, styles.bordeInferior]}>
              <View style={styles.iconoCampo}>
                <Ionicons name="location-outline" size={18} color="#7A1C2A" />
              </View>
              <View style={styles.textoCampoContenedor}>
                <Text style={styles.etiquetaCampo}>Ciudad</Text>
                {editando ? (
                  <TextInput
                    style={styles.inputCampo}
                    value={ciudad}
                    onChangeText={setCiudad}
                    placeholder="Ej. Quito, Ecuador"
                    placeholderTextColor="#9E8E8F"
                  />
                ) : (
                  <Text style={styles.valorCampo}>{ciudad}</Text>
                )}
              </View>
            </View>

            {/* Categoría favorita */}
            <View style={styles.filaCampo}>
              <View style={styles.iconoCampo}>
                <Ionicons name="book-outline" size={18} color="#7A1C2A" />
              </View>
              <View style={styles.textoCampoContenedor}>
                <Text style={styles.etiquetaCampo}>Categoría favorita</Text>
                {editando ? (
                  <TextInput
                    style={styles.inputCampo}
                    value={categoriaFavorita}
                    onChangeText={setCategoriaFavorita}
                    placeholder="Ej. Ciencia Ficción y Novela"
                    placeholderTextColor="#9E8E8F"
                  />
                ) : (
                  <Text style={styles.valorCampo}>{categoriaFavorita}</Text>
                )}
              </View>
            </View>
          </View>

          {/* Sección PERMISOS DEL DISPOSITIVO */}
          <Text style={styles.seccionTitulo}>PERMISOS DEL DISPOSITIVO</Text>

          <View style={styles.grupoCampos}>
            {/* Permiso de Cámara */}
            <TouchableOpacity
              style={[styles.filaCampo, styles.bordeInferior]}
              onPress={manejarCambioCamara}
              activeOpacity={0.75}
            >
              <View style={styles.iconoCampo}>
                <Ionicons name="camera-outline" size={18} color="#7A1C2A" />
              </View>
              <View style={styles.textoCampoContenedor}>
                <Text style={styles.valorCampo}>Cámara (Escáner QR)</Text>
                <Text
                  style={[
                    styles.estadoPermiso,
                    camaraPermiso?.granted ? styles.estadoActivo : styles.estadoDenegado,
                  ]}
                >
                  {camaraPermiso?.granted ? "Permitido" : "Denegado • Toca para activar"}
                </Text>
              </View>
              <Switch
                value={Boolean(camaraPermiso?.granted)}
                onValueChange={manejarCambioCamara}
                trackColor={{ false: "#DDD3D0", true: "#631320" }}
                thumbColor="#FFFFFF"
              />
            </TouchableOpacity>

            {/* Permiso de Notificaciones */}
            <TouchableOpacity
              style={styles.filaCampo}
              onPress={manejarCambioNotificaciones}
              activeOpacity={0.75}
            >
              <View style={styles.iconoCampo}>
                <Ionicons name="notifications-outline" size={18} color="#7A1C2A" />
              </View>
              <View style={styles.textoCampoContenedor}>
                <Text style={styles.valorCampo}>Notificaciones</Text>
                <Text
                  style={[
                    styles.estadoPermiso,
                    notificacionesActivas ? styles.estadoActivo : styles.estadoDenegado,
                  ]}
                >
                  {notificacionesActivas ? "Permitidas" : "Denegadas • Toca para activar"}
                </Text>
              </View>
              <Switch
                value={notificacionesActivas}
                onValueChange={manejarCambioNotificaciones}
                trackColor={{ false: "#DDD3D0", true: "#631320" }}
                thumbColor="#FFFFFF"
              />
            </TouchableOpacity>
          </View>

          {/* Botón Eliminar cuenta */}
          <TouchableOpacity
            style={styles.botonEliminarCuenta}
            onPress={confirmarEliminarCuenta}
          >
            <Text style={styles.textoEliminarCuenta}>Eliminar cuenta</Text>
          </TouchableOpacity>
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
  centro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAF7F5",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  headerIzquierda: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  botonVolver: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#EFE9E6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitulo: {
    fontSize: 17,
    fontWeight: "700",
    color: "#231718",
  },
  botonEditar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5D8D5",
  },
  botonGuardarActivo: {
    backgroundColor: "#631320",
    borderColor: "#631320",
  },
  textoBotonEditar: {
    fontSize: 13,
    fontWeight: "700",
    color: "#631320",
  },
  textoBotonGuardarActivo: {
    color: "#FFFFFF",
  },
  contenido: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 36,
  },
  tarjetaPerfil: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9ECEE",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EEDCE0",
    padding: 18,
    gap: 16,
    marginBottom: 24,
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: "#631320",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarTexto: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
  },
  infoPerfil: {
    flex: 1,
  },
  nombrePerfil: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1E1415",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    marginBottom: 2,
  },
  emailPerfil: {
    fontSize: 13,
    color: "#5C4A4B",
    marginBottom: 6,
  },
  rolPerfil: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: "#7A1C2A",
    textTransform: "uppercase",
  },
  seccionTitulo: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.9,
    color: "#6E5D5E",
    marginBottom: 10,
    marginLeft: 4,
  },
  grupoCampos: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#ECE3E0",
    overflow: "hidden",
    marginBottom: 24,
  },
  filaCampo: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  bordeInferior: {
    borderBottomWidth: 1,
    borderBottomColor: "#F2EAE7",
  },
  iconoCampo: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#F9ECEE",
    alignItems: "center",
    justifyContent: "center",
  },
  textoCampoContenedor: {
    flex: 1,
  },
  etiquetaCampo: {
    fontSize: 11,
    color: "#7A6869",
    marginBottom: 2,
  },
  valorCampo: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E1415",
  },
  estadoPermiso: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  estadoActivo: {
    color: "#2E7D32",
  },
  estadoDenegado: {
    color: "#A61C2B",
  },
  inputCampo: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E1415",
    borderBottomWidth: 1.5,
    borderBottomColor: "#631320",
    paddingVertical: 2,
  },
  botonEliminarCuenta: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    marginTop: 8,
  },
  textoEliminarCuenta: {
    fontSize: 14,
    fontWeight: "700",
    color: "#A61C2B",
  },
});