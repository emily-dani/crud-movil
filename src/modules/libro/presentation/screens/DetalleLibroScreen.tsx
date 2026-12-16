import { esSuperUsuario } from "@/core/auth/authService";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { actualizarLibro, obtenerLibroPorId } from "../../composicion";
import type { Libro } from "../../domain/entities/Libro";

const PORTADA_DEFECTO =
  "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80";

const TIENDAS_REFERENCIA = [
  { id: "1", nombre: "Librería El Péndulo", detalle: "En stock • Entrega hoy", precio: "$18.50", icono: "storefront-outline" as const },
  { id: "2", nombre: "Casa del Libro", detalle: "Envío en 24 h", precio: "$19.20", icono: "car-outline" as const },
  { id: "3", nombre: "Librería Gandhi", detalle: "Disponible en sucursal", precio: "$18.90", icono: "book-outline" as const },
];

export function DetalleLibroScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id: string;
    nombre: string;
    categoria: string;
    ubicacion: string;
    descripcion: string;
    foto?: string;
  }>();

  const [libro, setLibro] = useState<Libro | null>(null);
  const [esAdmin, setEsAdmin] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [escanerVisible, setEscanerVisible] = useState(false);
  const [escaneado, setEscaneado] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => {
    esSuperUsuario().then(setEsAdmin);
  }, []);

  useEffect(() => {
    if (!params.id) return;
    obtenerLibroPorId
      .ejecutar(params.id)
      .then((datos) => {
        if (datos) setLibro(datos);
      })
      .catch(() => {
        // Si falla la red, usa los parámetros recibidos al navegar
      });
  }, [params.id]);

  async function cambiarFotoDesdeGaleria() {
    if (!params.id) return;

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.7,
    });

    if (resultado.canceled || resultado.assets.length === 0) return;

    const asset = resultado.assets[0];
    const fotoArchivo = {
      uri: asset.uri,
      name: asset.fileName ?? `libro-${Date.now()}.jpg`,
      type: asset.mimeType ?? "image/jpeg",
    };

    setSubiendoFoto(true);
    try {
      const datosActuales = {
        nombre: libro?.nombre ?? params.nombre ?? "",
        descripcion: libro?.descripcion ?? params.descripcion ?? "",
        categoria: libro?.categoria ?? params.categoria ?? "",
        ubicacion: libro?.ubicacion ?? params.ubicacion ?? "",
      };

      const respuesta = await actualizarLibro.ejecutar(
        params.id,
        datosActuales,
        fotoArchivo
      );

      if (!respuesta.ok) {
        Alert.alert("Error", "No se pudo validar los datos del libro.");
        return;
      }

      const actualizado = await obtenerLibroPorId.ejecutar(params.id);
      if (actualizado) {
        setLibro(actualizado);
      } else {
        setLibro((prev) =>
          prev ? { ...prev, foto: asset.uri } : { id: params.id, ...datosActuales, foto: asset.uri }
        );
      }

      Alert.alert("Listo", "La portada del libro se actualizó correctamente.");
    } catch (err: any) {
      Alert.alert(
        "Detalle del error",
        err?.message || String(err) || "Error desconocido"
      );
    } finally {
      setSubiendoFoto(false);
    }
  }

  async function abrirEscanerQR() {
    try {
      if (!permission?.granted) {
        const resultado = await requestPermission();
        if (!resultado.granted) {
          Alert.alert(
            "Permiso de cámara denegado",
            "Para escanear códigos QR necesitas permitir el acceso a la cámara. Puedes habilitarlo en Configuración o en los ajustes de tu teléfono.",
            [
              { text: "Cancelar", style: "cancel" },
              { text: "Abrir Ajustes", onPress: () => Linking.openSettings() },
            ]
          );
          return;
        }
      }
      setEscaneado(false);
      setEscanerVisible(true);
    } catch {
      Alert.alert(
        "Cámara no disponible",
        "No se pudo acceder a la cámara en este dispositivo."
      );
    }
  }

  function manejarCodigoEscaneado({ type, data }: { type: string; data: string }) {
    if (escaneado) return;
    setEscaneado(true);
    setEscanerVisible(false);

    const textoLimpio = data.trim();
    const formato = type.toUpperCase();
    const esUrl = /^https?:\/\//i.test(textoLimpio);

    if (esUrl) {
      Alert.alert(
        "Enlace QR detectado",
        `Dirección: ${textoLimpio}\n\n¿Deseas abrirla en el navegador?`,
        [
          { text: "Cerrar", style: "cancel" },
          { text: "Abrir enlace", onPress: () => Linking.openURL(textoLimpio) },
        ]
      );
    } else {
      Alert.alert(
        "Código de barras detectado",
        `Formato: ${formato}\nCódigo/ISBN: ${textoLimpio}\nLibro: ${libro?.nombre || params.nombre || "Ejemplar"}`,
        [{ text: "Aceptar" }]
      );
    }
  }

  const uriPortada = libro?.foto || params.foto || PORTADA_DEFECTO;
  const tieneFotoReal = Boolean(libro?.foto || params.foto);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.botonCircular} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#231718" />
        </TouchableOpacity>
        <Text style={styles.headerTitulo}>Detalle del libro</Text>
        <TouchableOpacity
          style={styles.botonCircular}
          onPress={() => setGuardado(!guardado)}
        >
          <Ionicons
            name={guardado ? "bookmark" : "bookmark-outline"}
            size={20}
            color="#631320"
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.contenido}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.tarjetaPrincipal}>
          <View style={styles.filaPortada}>
            <Image
              source={{ uri: uriPortada }}
              style={styles.portada}
              resizeMode="cover"
            />
            <View style={styles.infoDerecha}>
              <Text style={styles.categoria}>
                {libro?.categoria || params.categoria || "LECTURA"}
              </Text>
              <Text style={styles.tituloLibro}>
                {libro?.nombre || params.nombre || "Libro seleccionado"}
              </Text>
              <Text style={styles.autor}>
                {libro?.ubicacion || params.ubicacion || "Biblioteca Central"}
              </Text>

              <Text style={styles.etiquetaPrecio}>COSTO ESTIMADO</Text>
              <View style={styles.filaPrecio}>
                <Text style={styles.precio}>$18.50</Text>
                <Text style={styles.moneda}> USD</Text>
              </View>
              <Text style={styles.edicion}>Tapa blanda • 312 págs.</Text>
            </View>
          </View>

          <View style={styles.cajaDescripcion}>
            <Text style={styles.descripcion}>
              {libro?.descripcion ||
                params.descripcion ||
                "Sin descripción registrada para este libro."}
            </Text>
          </View>

          {esAdmin && (
            <View style={styles.zonaAdminFoto}>
              <TouchableOpacity
                style={styles.botonCambiarFoto}
                onPress={cambiarFotoDesdeGaleria}
                disabled={subiendoFoto}
              >
                {subiendoFoto ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="images-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.textoBotonCambiarFoto}>
                      {tieneFotoReal
                        ? "Cambiar foto desde galería"
                        : "Subir foto desde galería"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.seccionHeader}>
          <Text style={styles.seccionTitulo}>Dónde encontrarlo</Text>
          <Text style={styles.seccionSubtitulo}>3 tiendas</Text>
        </View>

        {TIENDAS_REFERENCIA.map((tienda) => (
          <View key={tienda.id} style={styles.tarjetaTienda}>
            <View style={styles.iconoTienda}>
              <Ionicons name={tienda.icono} size={18} color="#7A1C2A" />
            </View>
            <View style={styles.infoTienda}>
              <Text style={styles.nombreTienda}>{tienda.nombre}</Text>
              <Text style={styles.detalleTienda}>{tienda.detalle}</Text>
            </View>
            <Text style={styles.precioTienda}>{tienda.precio}</Text>
            <TouchableOpacity
              style={styles.botonVer}
              onPress={() =>
                Alert.alert(tienda.nombre, `Disponibilidad confirmada por ${tienda.precio}.`)
              }
            >
              <Text style={styles.textoBotonVer}>Ver</Text>
            </TouchableOpacity>
          </View>
        ))}

        <View style={styles.tarjetaQR}>
          <View style={styles.iconoQRContenedor}>
            <Ionicons name="qr-code-outline" size={28} color="#7A1C2A" />
          </View>
          <Text style={styles.tituloQR}>Escanear código QR</Text>
          <Text style={styles.subtituloQR}>
            Apunta la cámara al código QR del ejemplar en tienda para comprobar edición, precio y existencias al instante.
          </Text>
          <TouchableOpacity style={styles.botonAbrirQR} onPress={abrirEscanerQR}>
            <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
            <Text style={styles.textoBotonQR}>Abrir escáner QR</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={escanerVisible} animationType="slide">
        <SafeAreaView style={styles.modalCamara}>
          <View style={styles.headerCamara}>
            <Text style={styles.tituloCamara}>Escanea el QR del libro</Text>
            <TouchableOpacity
              style={styles.botonCerrarCamara}
              onPress={() => setEscanerVisible(false)}
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <CameraView
            style={styles.camara}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ["qr", "ean13", "ean8", "code128"],
            }}
            onBarcodeScanned={escaneado ? undefined : manejarCodigoEscaneado}
          >
            <View style={styles.overlayGuia}>
              <View style={styles.marcoQR} />
              <Text style={styles.textoGuia}>
                Centra el código QR o código de barras dentro del recuadro
              </Text>
            </View>
          </CameraView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FAF7F5",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  botonCircular: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#EFE9E6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#231718",
  },
  contenido: {
    paddingHorizontal: 18,
    paddingBottom: 32,
  },
  tarjetaPrincipal: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EAE1DE",
    padding: 16,
    marginBottom: 20,
  },
  filaPortada: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 14,
  },
  portada: {
    width: 105,
    height: 150,
    borderRadius: 10,
    backgroundColor: "#EFE9E6",
  },
  infoDerecha: {
    flex: 1,
    justifyContent: "center",
  },
  categoria: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: "#7A1C2A",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  tituloLibro: {
    fontSize: 19,
    fontWeight: "700",
    color: "#1E1415",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    marginBottom: 4,
  },
  autor: {
    fontSize: 13,
    color: "#7A6869",
    marginBottom: 10,
  },
  etiquetaPrecio: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: "#8C7A7B",
  },
  filaPrecio: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  precio: {
    fontSize: 20,
    fontWeight: "700",
    color: "#7A1C2A",
  },
  moneda: {
    fontSize: 11,
    fontWeight: "600",
    color: "#7A6869",
  },
  edicion: {
    fontSize: 11,
    color: "#7A6869",
    marginTop: 2,
  },
  cajaDescripcion: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F2EAE7",
  },
  descripcion: {
    fontSize: 13,
    lineHeight: 19,
    color: "#3D2C2E",
  },
  zonaAdminFoto: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F2EAE7",
  },
  botonCambiarFoto: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#631320",
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
  },
  textoBotonCambiarFoto: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  seccionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  seccionTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#231718",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
  },
  seccionSubtitulo: {
    fontSize: 12,
    color: "#7A6869",
  },
  tarjetaTienda: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#ECE3E0",
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  iconoTienda: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F9ECEE",
    alignItems: "center",
    justifyContent: "center",
  },
  infoTienda: {
    flex: 1,
  },
  nombreTienda: {
    fontSize: 13,
    fontWeight: "700",
    color: "#231718",
  },
  detalleTienda: {
    fontSize: 11,
    color: "#7A6869",
    marginTop: 1,
  },
  precioTienda: {
    fontSize: 13,
    fontWeight: "700",
    color: "#231718",
    marginRight: 4,
  },
  botonVer: {
    backgroundColor: "#F9ECEE",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  textoBotonVer: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7A1C2A",
  },
  tarjetaQR: {
    backgroundColor: "#F9EFF1",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EEDCE0",
    padding: 20,
    alignItems: "center",
    marginTop: 10,
  },
  iconoQRContenedor: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  tituloQR: {
    fontSize: 17,
    fontWeight: "700",
    color: "#231718",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    marginBottom: 6,
  },
  subtituloQR: {
    fontSize: 12,
    lineHeight: 18,
    color: "#5C4A4B",
    textAlign: "center",
    marginBottom: 16,
  },
  botonAbrirQR: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#631320",
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: 24,
    width: "100%",
    gap: 8,
  },
  textoBotonQR: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  modalCamara: {
    flex: 1,
    backgroundColor: "#000000",
  },
  headerCamara: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#140B0C",
  },
  tituloCamara: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  botonCerrarCamara: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  camara: {
    flex: 1,
  },
  overlayGuia: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  marcoQR: {
    width: 230,
    height: 230,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    backgroundColor: "transparent",
    marginBottom: 20,
  },
  textoGuia: {
    color: "#FFFFFF",
    fontSize: 13,
    textAlign: "center",
    maxWidth: 260,
  },
});