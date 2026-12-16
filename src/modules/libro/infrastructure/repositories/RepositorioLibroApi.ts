import { cerrarSesion, obtenerToken } from "@/core/auth/authService";
import { router } from "expo-router";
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

async function ejecutarFetch(url: string, options?: RequestInit) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch {
    throw new Error("Sin conexión con el servidor. Verifica tu internet o intenta más tarde.");
  } finally {
    clearTimeout(timeoutId);
  }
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
    const headers = await obtenerHeaders();
    let todosLosLibros: Libro[] = [];
    let urlSiguiente: string | null = API_URL;

    while (urlSiguiente) {
      const response: Response = await ejecutarFetch(urlSiguiente, { headers });
      if (!response.ok) await manejarErrorHttp(response, "Error al obtener los libros");

      const data: any = await response.json();

      if (Array.isArray(data)) {
        // Compatibilidad si el endpoint devuelve un arreglo directo sin paginar
        todosLosLibros = data;
        break;
      } else {
        // Respuesta paginada de Django REST Framework: { count, next, previous, results }
        todosLosLibros = [...todosLosLibros, ...(data.results ?? [])];
        urlSiguiente = data.next;
      }
    }

    return todosLosLibros;
  }

  async obtenerPorId(id: string): Promise<Libro | null> {
    const response = await ejecutarFetch(`${API_URL}${id}/`, {
      headers: await obtenerHeaders(),
    });
    if (response.status === 404) return null;
    if (!response.ok) await manejarErrorHttp(response, "Error al obtener el libro");
    return await response.json();
  }

  async guardar(libro: Libro): Promise<void> {
    const response = await ejecutarFetch(API_URL, {
      method: "POST",
      headers: await obtenerHeaders(),
      body: JSON.stringify(libro),
    });
    if (!response.ok) await manejarErrorHttp(response, "Error al guardar el libro");
  }

  async actualizar(libro: Libro): Promise<void> {
    const { id, ...datosSinId } = libro;
    const response = await ejecutarFetch(`${API_URL}${id}/`, {
      method: "PUT",
      headers: await obtenerHeaders(),
      body: JSON.stringify(datosSinId),
    });
    if (!response.ok) await manejarErrorHttp(response, "Error al actualizar el libro");
  }

  async eliminar(id: string): Promise<void> {
    const response = await ejecutarFetch(`${API_URL}${id}/`, {
      method: "DELETE",
      headers: await obtenerHeaders(),
    });
    if (!response.ok) await manejarErrorHttp(response, "Error al eliminar el libro");
  }
}