import { cerrarSesion, obtenerToken } from "@/core/auth/authService";
import { router } from "expo-router";
import { Platform } from "react-native";
import type { FotoArchivo, Libro } from "../../domain/entities/Libro";
import type {
  LibroRepository,
  PaginaLibros,
} from "../../domain/ports/LibroRepository";

const BASE_SERVER = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/api\/?$/, "");
const API_URL = `${process.env.EXPO_PUBLIC_API_URL}/libros/`;

async function obtenerHeaders(): Promise<HeadersInit> {
  const token = await obtenerToken();
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function normalizarLibro(raw: any): Libro {
  let fotoUrl = raw.foto ?? undefined;
  if (fotoUrl && typeof fotoUrl === "string" && fotoUrl.startsWith("/")) {
    fotoUrl = `${BASE_SERVER}${fotoUrl}`;
  }
  return {
    ...raw,
    id: String(raw.id),
    foto: fotoUrl,
  };
}

async function enviarMultipart(
  url: string,
  method: "POST" | "PUT",
  datos: Omit<Libro, "id">,
  fotoArchivo: FotoArchivo
): Promise<void> {
  const token = await obtenerToken();
  const formData = new FormData();
  formData.append("nombre", datos.nombre ?? "");
  formData.append("descripcion", datos.descripcion ?? "");
  formData.append("categoria", datos.categoria ?? "");
  formData.append("ubicacion", datos.ubicacion ?? "");

  if (Platform.OS === "web") {
    const resp = await fetch(fotoArchivo.uri);
    const blob = await resp.blob();
    formData.append("foto", blob, fotoArchivo.name || "libro.jpg");
  } else {
    const uriLimpia =
      Platform.OS === "android" &&
      !fotoArchivo.uri.startsWith("file://") &&
      !fotoArchivo.uri.startsWith("content://")
        ? `file://${fotoArchivo.uri}`
        : fotoArchivo.uri;

    formData.append("foto", {
      uri: uriLimpia,
      name: fotoArchivo.name || `libro-${Date.now()}.jpg`,
      type: fotoArchivo.type || "image/jpeg",
    } as any);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.timeout = 20000;
    xhr.setRequestHeader("Accept", "application/json");
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.onload = async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else if (xhr.status === 401) {
        await cerrarSesion();
        router.replace("/login" as any);
        reject(new Error("Sesión expirada. Inicia sesión nuevamente."));
      } else {
        reject(new Error(`Servidor respondió ${xhr.status}: ${xhr.responseText}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error(`Error de red al conectar con ${url}`));
    };

    xhr.ontimeout = () => {
      reject(new Error("Tiempo de espera agotado al subir la imagen."));
    };

    xhr.send(formData);
  });
}

async function ejecutarFetch(url: string, options?: RequestInit) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err: any) {
    throw new Error(err?.message || "Sin conexión con el servidor.");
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
  const detalle = await response.text().catch(() => "");
  throw new Error(detalle ? `${mensajeDefecto}: ${detalle}` : mensajeDefecto);
}

export class RepositorioLibroApi implements LibroRepository {
  async obtenerPaginado(pagina: number = 1, pageSize: number = 5): Promise<PaginaLibros> {
    const headers = await obtenerHeaders();
    const response = await ejecutarFetch(`${API_URL}?page=${pagina}`, { headers });
    if (!response.ok) await manejarErrorHttp(response, "Error al obtener los libros");

    const data: any = await response.json();

    if (Array.isArray(data)) {
      const items = data.map(normalizarLibro);
      return {
        items,
        total: items.length,
        paginaActual: 1,
        totalPaginas: 1,
        haySiguiente: false,
        hayAnterior: false,
      };
    }

    const total = data.count ?? 0;
    return {
      items: (data.results ?? []).map(normalizarLibro),
      total,
      paginaActual: pagina,
      totalPaginas: Math.max(1, Math.ceil(total / pageSize)),
      haySiguiente: Boolean(data.next),
      hayAnterior: Boolean(data.previous),
    };
  }

  async obtenerTodos(): Promise<Libro[]> {
    const headers = await obtenerHeaders();
    let todosLosLibros: Libro[] = [];
    let urlSiguiente: string | null = API_URL;

    while (urlSiguiente) {
      const response: Response = await ejecutarFetch(urlSiguiente, { headers });
      if (!response.ok) await manejarErrorHttp(response, "Error al obtener los libros");

      const data: any = await response.json();

      if (Array.isArray(data)) {
        todosLosLibros = data.map(normalizarLibro);
        break;
      } else {
        const pagina = (data.results ?? []).map(normalizarLibro);
        todosLosLibros = [...todosLosLibros, ...pagina];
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
    const data = await response.json();
    return normalizarLibro(data);
  }

  async guardar(libro: Libro, fotoArchivo?: FotoArchivo | null): Promise<void> {
    const { id, ...datosSinId } = libro;
    if (fotoArchivo) {
      await enviarMultipart(API_URL, "POST", datosSinId, fotoArchivo);
      return;
    }

    const response = await ejecutarFetch(API_URL, {
      method: "POST",
      headers: await obtenerHeaders(),
      body: JSON.stringify(datosSinId),
    });
    if (!response.ok) await manejarErrorHttp(response, "Error al guardar el libro");
  }

  async actualizar(libro: Libro, fotoArchivo?: FotoArchivo | null): Promise<void> {
    const { id, ...datosSinId } = libro;
    if (fotoArchivo) {
      await enviarMultipart(`${API_URL}${id}/`, "PUT", datosSinId, fotoArchivo);
      return;
    }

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