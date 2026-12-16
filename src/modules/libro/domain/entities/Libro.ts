export interface FotoArchivo {
  uri: string;
  name: string;
  type: string;
}

export interface Libro {
  id: string;
  nombre: string;
  descripcion?: string;
  categoria?: string;
  ubicacion?: string;
  usuario_id?: string;
  foto?: string | null;
}