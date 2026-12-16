import { cerrarSesion, esSuperUsuario } from "@/core/auth/authService";
import {
  configurarNotificaciones,
  notificarNuevoLibro,
} from "@/core/notifications/notificacionService";
import { Boton } from "@/shared/components/Boton";
import { colores } from "@/shared/theme/colores";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
import type { Libro } from "../../domain/entities/Libro";
import { LibroCard } from "../components/LibroCard";
import { useLibros } from "../hooks/useLibros";

const LIBROS_VISTOS_KEY = "libros_conocidos_ids";
const LIBROS_POR_PAGINA = 5;

export function ListaLibrosScreen() {
  const router = useRouter();
  const { libros, cargando, refrescando, error, refrescar, eliminar } = useLibros();
  const [esAdmin, setEsAdmin] = useState(false);
  const [rolCargado, setRolCargado] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState("Todas");
  const [paginaActual, setPaginaActual] = useState(1);
  const [avisoNuevoLibro, setAvisoNuevoLibro] = useState<string | null>(null);
  const [historialNotificaciones, setHistorialNotificaciones] = useState<string[]>([]);
  const [tieneSinLeer, setTieneSinLeer] = useState(false);

  useEffect(() => {
    esSuperUsuario().then(async (admin) => {
      setEsAdmin(admin);
      setRolCargado(true);
      if (!admin) {
        await configurarNotificaciones();
      }
    });
  }, []);

  // Reiniciar a la página 1 cuando cambia el texto de búsqueda o la categoría
  useEffect(() => {
    setPaginaActual(1);
  }, [busqueda, categoriaSeleccionada]);

  // Sondeo cada 8 segundos para usuarios normales
  useEffect(() => {
    if (!rolCargado || esAdmin) return;
    const intervalo = setInterval(() => {
      refrescar();
    }, 8000);
    return () => clearInterval(intervalo);
  }, [rolCargado, esAdmin]);

  // Detectar libros nuevos creados por el superusuario (solo para usuario normal)
  useEffect(() => {
    if (!rolCargado || cargando || esAdmin) return;

    async function verificarNuevosLibros() {
      const idsActuales = libros.map((l) => String(l.id));
      const guardadoRaw = await SecureStore.getItemAsync(LIBROS_VISTOS_KEY);

      if (!guardadoRaw) {
        await SecureStore.setItemAsync(LIBROS_VISTOS_KEY, JSON.stringify(idsActuales));
        return;
      }

      const idsPrevios: string[] = JSON.parse(guardadoRaw);
      const nuevos = libros.filter((l) => !idsPrevios.includes(String(l.id)));

      if (nuevos.length > 0) {
        const ultimoNuevo = nuevos[nuevos.length - 1];
        const categoriaTexto = ultimoNuevo.categoria || "General";
        const mensaje = `Nuevo libro agregado: "${ultimoNuevo.nombre}" (${categoriaTexto})`;

        setAvisoNuevoLibro(mensaje);
        setHistorialNotificaciones((prev) => [mensaje, ...prev]);
        setTieneSinLeer(true);

        await notificarNuevoLibro(ultimoNuevo.nombre, categoriaTexto);

        setTimeout(() => setAvisoNuevoLibro(null), 6000);
      }

      await SecureStore.setItemAsync(LIBROS_VISTOS_KEY, JSON.stringify(idsActuales));
    }

    verificarNuevosLibros();
  }, [libros, rolCargado, esAdmin, cargando]);

  function abrirCampanaNotificaciones() {
    setTieneSinLeer(false);
    if (historialNotificaciones.length === 0) {
      Alert.alert(
        "Notificaciones",
        "No tienes avisos nuevos. Cuando el administrador agregue un libro, recibirás una notificación con vibración aquí."
      );
      return;
    }

    Alert.alert(
      "Libros nuevos agregados",
      historialNotificaciones.map((n, i) => `${i + 1}. ${n}`).join("\n\n"),
      [
        { text: "Limpiar", style: "destructive", onPress: () => setHistorialNotificaciones([]) },
        { text: "Cerrar" },
      ]
    );
  }

  async function manejarCerrarSesion() {
    await cerrarSesion();
    router.replace("/login" as any);
  }

  function confirmarEliminar(libro: Libro) {
    Alert.alert(
      "Eliminar libro",
      `¿Eliminar "${libro.nombre}"? No se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            const eliminado = await eliminar(libro.id);
            if (!eliminado) Alert.alert("Error", "No se pudo eliminar el libro.");
          },
        },
      ],
    );
  }

  const categorias = [
    "Todas",
    ...Array.from(
      new Set(libros.map((l) => l.categoria).filter((c): c is string => Boolean(c)))
    ),
  ];

  const librosFiltrados = libros.filter((libro) => {
    const coincideCategoria =
      categoriaSeleccionada === "Todas" ||
      (libro.categoria &&
        libro.categoria.toLowerCase() === categoriaSeleccionada.toLowerCase());

    const termino = busqueda.toLowerCase().trim();
    if (!termino) return coincideCategoria;

    const coincideBusqueda =
      libro.nombre.toLowerCase().includes(termino) ||
      (libro.categoria && libro.categoria.toLowerCase().includes(termino)) ||
      (libro.descripcion && libro.descripcion.toLowerCase().includes(termino));

    return coincideCategoria && coincideBusqueda;
  });

  const totalPaginas = Math.max(1, Math.ceil(librosFiltrados.length / LIBROS_POR_PAGINA));
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const inicio = (paginaSegura - 1) * LIBROS_POR_PAGINA;
  const librosPaginados = librosFiltrados.slice(inicio, inicio + LIBROS_POR_PAGINA);

  if (cargando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color="#631320" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centro}>
        <Text style={styles.error}>{error}</Text>
        <TouchableOpacity style={styles.botonSalirError} onPress={manejarCerrarSesion}>
          <Text style={styles.textoSalir}>Cerrar Sesión</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.contenedor}>
        {avisoNuevoLibro && (
          <TouchableOpacity
            style={styles.bannerNotificacion}
            activeOpacity={0.9}
            onPress={() => setAvisoNuevoLibro(null)}
          >
            <Ionicons name="notifications" size={20} color="#FFFFFF" />
            <Text style={styles.textoBanner}>{avisoNuevoLibro}</Text>
          </TouchableOpacity>
        )}

        {/* Encabezado */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.titulo}>Mi Biblioteca</Text>
            <Text style={styles.subtitulo}>
              {librosFiltrados.length}{" "}
              {librosFiltrados.length === 1 ? "lectura disponible" : "lecturas disponibles"}
            </Text>
          </View>

          <View style={styles.headerActions}>
            {!esAdmin && (
              <TouchableOpacity
                style={styles.botonIcono}
                onPress={abrirCampanaNotificaciones}
              >
                <Ionicons name="notifications-outline" size={20} color="#3D2C2E" />
                {tieneSinLeer && <View style={styles.puntoNotificacion} />}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.botonIcono}
              onPress={() => router.push("/configuracion" as any)}
            >
              <Ionicons name="settings-outline" size={20} color="#3D2C2E" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.botonSalir} onPress={manejarCerrarSesion}>
              <Ionicons name="log-out-outline" size={16} color="#8E2430" />
              <Text style={styles.textoSalir}>Salir</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Buscador con lupa */}
        <View style={styles.buscadorContenedor}>
          <Ionicons name="search-outline" size={18} color="#8C7A7B" style={styles.iconoLupa} />
          <TextInput
            style={styles.buscador}
            placeholder="Buscar por nombre o categoría..."
            placeholderTextColor="#9E8E8F"
            value={busqueda}
            onChangeText={setBusqueda}
          />
        </View>

        {/* Chips horizontales de categorías */}
        <View style={styles.categoriasWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriasLista}
          >
            {categorias.map((cat) => {
              const activa = categoriaSeleccionada === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.chipCategoria, activa && styles.chipCategoriaActiva]}
                  onPress={() => setCategoriaSeleccionada(cat)}
                >
                  <Text style={[styles.textoChip, activa && styles.textoChipActivo]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Listado paginado de libros */}
        <FlatList
          data={librosPaginados}
          keyExtractor={(libro) => libro.id}
          renderItem={({ item }) => (
            <LibroCard
              libro={item}
              esAdmin={esAdmin}
              onVerDetalle={() =>
                router.push({
                  pathname: "/libro/detalle/[id]" as any,
                  params: {
                    id: item.id,
                    nombre: item.nombre,
                    categoria: item.categoria ?? "",
                    ubicacion: item.ubicacion ?? "",
                    descripcion: item.descripcion ?? "",
                    foto: item.foto ?? "",
                  },
                })
              }
              onEditar={() =>
                router.push({ pathname: "/libro/[id]", params: { id: item.id } })
              }
              onEliminar={() => confirmarEliminar(item)}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.separador} />}
          ListEmptyComponent={
            <Text style={styles.vacio}>
              {busqueda || categoriaSeleccionada !== "Todas"
                ? "No se encontraron libros con ese filtro."
                : "Aún no hay libros registrados."}
            </Text>
          }
ListFooterComponent={() =>
            librosFiltrados.length > 0 ? (
              <View style={styles.paginacionBar}>
                <TouchableOpacity
                  style={[
                    styles.botonPagina,
                    paginaSegura <= 1 && styles.botonPaginaDeshabilitado,
                  ]}
                  disabled={paginaSegura <= 1}
                  onPress={() => setPaginaActual((p) => Math.max(1, p - 1))}
                >
                  <Ionicons name="chevron-back" size={16} color="#FFFFFF" />
                  <Text style={styles.textoBotonPagina}>Anterior</Text>
                </TouchableOpacity>

                <Text style={styles.textoIndicadorPagina}>
                  Página {paginaSegura} de {totalPaginas}
                </Text>

                <TouchableOpacity
                  style={[
                    styles.botonPagina,
                    paginaSegura >= totalPaginas && styles.botonPaginaDeshabilitado,
                  ]}
                  disabled={paginaSegura >= totalPaginas}
                  onPress={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                >
                  <Text style={styles.textoBotonPagina}>Siguiente</Text>
                  <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            ) : null
          }
          contentContainerStyle={styles.lista}
          showsVerticalScrollIndicator={false}
          refreshing={refrescando}
          onRefresh={refrescar}
        />

        {/* Solo el superusuario puede agregar nuevos libros */}
        {esAdmin && (
          <View style={styles.pie}>
            <Boton
              titulo="Nuevo libro"
              onPress={() => router.push("/libro/nuevo")}
            />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FAF7F5",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  contenedor: {
    flex: 1,
    backgroundColor: "#FAF7F5",
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  centro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#FAF7F5",
  },
  bannerNotificacion: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#631320",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 12,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 4,
  },
  textoBanner: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  titulo: {
    fontSize: 22,
    fontWeight: "700",
    color: "#231718",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
  },
  subtitulo: {
    fontSize: 12,
    color: "#7A6869",
    marginTop: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  botonIcono: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EFE9E6",
    justifyContent: "center",
    alignItems: "center",
  },
  puntoNotificacion: {
    position: "absolute",
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#B91C1C",
  },
  botonSalir: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5DADF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    gap: 5,
  },
  botonSalirError: {
    marginTop: 16,
    backgroundColor: "#F5DADF",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
  },
  textoSalir: {
    color: "#8E2430",
    fontWeight: "600",
    fontSize: 13,
  },
  buscadorContenedor: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EAE1DE",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 12,
  },
  iconoLupa: {
    marginRight: 8,
  },
  buscador: {
    flex: 1,
    fontSize: 13,
    color: "#231718",
  },
  categoriasWrapper: {
    marginBottom: 14,
  },
  categoriasLista: {
    gap: 8,
    paddingRight: 10,
  },
  chipCategoria: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E6DCD9",
  },
  chipCategoriaActiva: {
    backgroundColor: "#631320",
    borderColor: "#631320",
  },
  textoChip: {
    fontSize: 12,
    fontWeight: "600",
    color: "#4A3A3B",
  },
  textoChipActivo: {
    color: "#FFFFFF",
  },
  lista: {
    paddingBottom: 24,
  },
  separador: {
    height: 12,
  },
  paginacionBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EAE1DE",
  },
  botonPagina: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#631320",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  botonPaginaDeshabilitado: {
    opacity: 0.4,
  },
  textoBotonPagina: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  textoIndicadorPagina: {
    fontSize: 13,
    fontWeight: "600",
    color: "#231718",
  },
  vacio: {
    textAlign: "center",
    color: colores.textoSuave,
    marginTop: 32,
  },
  error: {
    color: colores.error,
    fontSize: 16,
    textAlign: "center",
  },
  pie: {
    paddingVertical: 12,
  },
});