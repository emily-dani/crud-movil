import type { FotoArchivo, Libro } from "../entities/Libro";

export interface PaginaLibros {
  items: Libro[];
  total: number;
  paginaActual: number;
  totalPaginas: number;
  haySiguiente: boolean;
  hayAnterior: boolean;
}

export interface LibroRepository {
  guardar(libro: Libro, foto?: FotoArchivo | null): Promise<void>;
  obtenerTodos(): Promise<Libro[]>;
  obtenerPaginado?(pagina?: number, pageSize?: number): Promise<PaginaLibros>;
  obtenerPorId(id: string): Promise<Libro | null>;
  actualizar(libro: Libro, foto?: FotoArchivo | null): Promise<void>;
  eliminar(id: string): Promise<void>;
}