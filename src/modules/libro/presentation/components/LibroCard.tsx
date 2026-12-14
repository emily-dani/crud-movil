import { colores } from "@/shared/theme/colores";
import { Ionicons } from "@expo/vector-icons";
import { Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { Libro } from "../../domain/entities/Libro";

type Props = {
  libro: Libro;
  esAdmin?: boolean;
  onVerDetalle: () => void;
  onEditar: () => void;
  onEliminar: () => void;
};

export function LibroCard({ libro, esAdmin = false, onVerDetalle, onEditar, onEliminar }: Props) {
  return (
    <TouchableOpacity style={styles.tarjeta} activeOpacity={0.85} onPress={onVerDetalle}>
      <View style={styles.filaSuperior}>
        <Text style={styles.categoria}>{libro.categoria}</Text>
        <TouchableOpacity onPress={onVerDetalle} hitSlop={10}>
          <Ionicons name="arrow-forward" size={18} color="#4A3A3B" />
        </TouchableOpacity>
      </View>

      <Text style={styles.nombre}>{libro.nombre}</Text>
      {!!libro.ubicacion && <Text style={styles.ubicacion}>{libro.ubicacion}</Text>}
      <Text style={styles.descripcion}>{libro.descripcion}</Text>

      {esAdmin && (
        <View style={styles.acciones}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onEditar();
            }}
            hitSlop={8}
          >
            <Text style={styles.accion}>Editar</Text>
          </Pressable>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onEliminar();
            }}
            hitSlop={8}
          >
            <Text style={[styles.accion, styles.peligro]}>Eliminar</Text>
          </Pressable>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#ECE3E0",
    padding: 18,
    shadowColor: "#231718",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  filaSuperior: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  categoria: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: "#7A1C2A",
    textTransform: "uppercase",
  },
  nombre: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1E1415",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    marginBottom: 4,
  },
  ubicacion: {
    fontSize: 12,
    color: "#7A6869",
    marginBottom: 10,
  },
  descripcion: {
    fontSize: 13,
    lineHeight: 19,
    color: "#3D2C2E",
  },
  acciones: {
    flexDirection: "row",
    gap: 24,
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3ECE9",
  },
  accion: {
    fontSize: 13,
    fontWeight: "700",
    color: "#631320",
  },
  peligro: {
    color: colores.error,
  },
});