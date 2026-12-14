import { ActualizarLibro } from "./application/usecases/ActualizarLibro";
import { CrearLibro } from "./application/usecases/CrearLibro";
import { EliminarLibro } from "./application/usecases/EliminarLibro";
import { ObtenerLibroPorId } from "./application/usecases/ObtenerLibroPorId";
import { ObtenerLibros } from "./application/usecases/ObtenerLibros";
import { RepositorioLibroApi } from "./infrastructure/repositories/RepositorioLibroApi";

// Único lugar donde se decide qué implementación concreta se usa.
const repositorio = new RepositorioLibroApi();

export const crearLibro = new CrearLibro(repositorio);
export const obtenerLibros = new ObtenerLibros(repositorio);
export const obtenerLibroPorId = new ObtenerLibroPorId(repositorio);
export const actualizarLibro = new ActualizarLibro(repositorio);
export const eliminarLibro = new EliminarLibro(repositorio);