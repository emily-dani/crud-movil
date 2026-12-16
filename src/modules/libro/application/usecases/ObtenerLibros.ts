import type { Libro } from "../../domain/entities/Libro";
import type {
  LibroRepository,
  PaginaLibros,
} from "../../domain/ports/LibroRepository";

export class ObtenerLibros {
  constructor(private readonly repositorio: LibroRepository) {}

  async ejecutar(): Promise<Libro[]> {
    const libros = await this.repositorio.obtenerTodos();
    return [...libros].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }

  async ejecutarPaginado(pagina: number = 1, pageSize: number = 5): Promise<PaginaLibros> {
    if (this.repositorio.obtenerPaginado) {
      return await this.repositorio.obtenerPaginado(pagina, pageSize);
    }

    const todos = await this.ejecutar();
    const total = todos.length;
    const totalPaginas = Math.max(1, Math.ceil(total / pageSize));
    const paginaSegura = Math.min(Math.max(1, pagina), totalPaginas);
    const inicio = (paginaSegura - 1) * pageSize;

    return {
      items: todos.slice(inicio, inicio + pageSize),
      total,
      paginaActual: paginaSegura,
      totalPaginas,
      haySiguiente: paginaSegura < totalPaginas,
      hayAnterior: paginaSegura > 1,
    };
  }
}