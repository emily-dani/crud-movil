import type { FotoArchivo, Libro } from "../entities/Libro";

export interface LibroRepository {
  guardar(libro: Libro, foto?: FotoArchivo | null): Promise<void>;
  obtenerTodos(): Promise<Libro[]>;
  obtenerPorId(id: string): Promise<Libro | null>;
  actualizar(libro: Libro, foto?: FotoArchivo | null): Promise<void>;
  eliminar(id: string): Promise<void>;
}