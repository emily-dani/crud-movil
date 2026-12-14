import { cerrarSesion, obtenerToken } from "@/core/auth/authService";
import { router } from "expo-router"; // <--- AGREGAR ESTA LÍNEA
import { Libro } from "../../domain/entities/Libro";
import { LibroRepository } from "../../domain/ports/LibroRepository";

const API_URL = `${process.env.EXPO_PUBLIC_API_URL}/libros/`;

async function obtenerHeaders(): Promise<HeadersInit> {
  const token = await obtenerToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function manejarErrorHttp(response: Response, mensajeDefecto: string): Promise<never> {
  if (response.status === 401) {
    await cerrarSesion();
    router.replace("/login" as any); 
    throw new Error("Sesión expirada. Por favor inicia sesión nuevamente.");
  }
  throw new Error(mensajeDefecto);
}

export class RepositorioLibroApi implements LibroRepository {
  async obtenerTodos(): Promise<Libro[]> {
    const response = await fetch(API_URL, {
      headers: await obtenerHeaders(),
    });
    if (!response.ok) await manejarErrorHttp(response, "Error al obtener los libros");
    return await response.json();
  }

  async obtenerPorId(id: string): Promise<Libro | null> {
    const response = await fetch(`${API_URL}${id}/`, {
      headers: await obtenerHeaders(),
    });
    if (response.status === 404) return null;
    if (!response.ok) await manejarErrorHttp(response, "Error al obtener el libro");
    return await response.json();
  }

  async guardar(libro: Libro): Promise<void> {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: await obtenerHeaders(),
      body: JSON.stringify(libro),
    });
    if (!response.ok) await manejarErrorHttp(response, "Error al guardar el libro");
  }

  async actualizar(libro: Libro): Promise<void> {
    const { id, ...datosSinId } = libro;
    const response = await fetch(`${API_URL}${id}/`, {
      method: "PUT",
      headers: await obtenerHeaders(),
      body: JSON.stringify(datosSinId),
    });
    if (!response.ok) await manejarErrorHttp(response, "Error al actualizar el libro");
  }

  async eliminar(id: string): Promise<void> {
    const response = await fetch(`${API_URL}${id}/`, {
      method: "DELETE",
      headers: await obtenerHeaders(),
    });
    if (!response.ok) await manejarErrorHttp(response, "Error al eliminar el libro");
  }
}