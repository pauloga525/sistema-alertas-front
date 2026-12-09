export type Rol = 'ADMIN' | 'RECTORADO' | 'VICERRECTORADO' | 'DECE' | 'DPEI';
export const OPERADORES: Rol[] = ['ADMIN', 'DPEI', 'VICERRECTORADO', 'DECE'];
export const ROLES: Rol[] = ['ADMIN', 'RECTORADO', 'VICERRECTORADO', 'DECE', 'DPEI'];
export interface UsuariosVariosRes {
  creados: string[];
  existentes: { email: string; rol: Rol }[];
  invalidos: string[];
}
export const ROL_LABEL: Record<Rol, string> = {
  ADMIN: 'Administrador',
  RECTORADO: 'Rectorado (solo lectura)',
  VICERRECTORADO: 'Vicerrectorado',
  DECE: 'DECE / Psicología',
  DPEI: 'DPEI',
};

export interface Usuario {
  email: string;
  nombre: string;
  rol: Rol;
}
export interface AuthConfig {
  env: 'dev' | 'prod';
  googleClientId: string;
  dominio: string;
  anioLectivo: string;
  baseDatos: string;
  devUsers?: Usuario[];
}

export type EstadoItem = 'PENDIENTE' | 'CUMPLIDA' | 'NO_CUMPLIDA' | 'NO_REALIZADO' | 'NO_APLICA';
export interface Adjunto {
  fileId: string;
  nombre: string;
  tipo: string;
}
export interface ItemFase {
  key: string;
  actor: string;
  descripcion: string;
  anexo: string;
  obligatorio: boolean;
  estado: EstadoItem;
  observacion: string;
  fechaEjecucion: string | null;
  confirmadoPor: string | null;
  confirmadoEn: string | null;
  adjuntos: Adjunto[];
  historial?: HistorialItem[];
}
export interface HistorialItem {
  estado: EstadoItem;
  observacion: string;
  fechaEjecucion: string | null;
  confirmadoPor: string | null;
  confirmadoEn: string | null;
  adjuntos: Adjunto[];
  reabiertoPor: string;
  reabiertoEn: string;
  motivo: string;
}
export interface Reapertura {
  por: string;
  en: string;
  motivo: string;
  items: string[];
}
export interface Fase {
  fase: number | 'cierre';
  alcanzadaEn: string;
  items: ItemFase[];
  vigente: boolean;
  completa: boolean;
  origen?: { aporte: number; insumo: number; valor: number };
  reaperturas?: Reapertura[];
}
export interface Insumo {
  n: number;
  valor: number;
}
export interface Nota {
  id: string;
  aporte: number;
  trimestre: number | null;
  insumos: Insumo[];
  nota: number | null;
  rp: number | null;
  profesor: string;
  asignatura?: string;
}
export interface Prediccion {
  valido: boolean;
  probabilidadValido: number;
  confianza: number;
  fuente: 'modelo' | 'reglas';
  terminos: { termino: string; peso: number; haciaValido: boolean }[];
  palabrasClave: string[];
  modelVersion: string;
  recomendacion: string;
}
export interface InsumoBajo {
  id: string;
  studentId: string;
  subjectId: string;
  aporte: number;
  insumo: number;
  valor: number;
  evidencia: string;
  prediccion: Prediccion | null;
  cuentaParaFase: boolean;
  coincideConModelo?: boolean | null;
  decision: { valido: boolean; por: string; en: string; comentario: string } | null;
  historialDecisiones?: {
    valido: boolean;
    por: string;
    en: string;
    reemplazadaPor: string;
    reemplazadaEn: string;
    motivo: string;
  }[];
  alumno?: string;
  curso?: string;
  asignatura?: string;
}
export interface Alerta {
  id: string;
  studentId: string;
  subjectId: string;
  anioLectivo: string;
  fase: number;
  totalBajos: number;
  excluidos: number;
  tipo: 'ANUAL' | 'MEDIO_ANIO';
  estado: 'PENDIENTE' | 'AL_DIA' | 'SIN_ALERTA';
  alumno: string;
  alumnoId: number;
  curso: string;
  cursoNombre: string;
  asignatura: string;
  docente: string;
  fases?: Record<string, Fase>;
  resumenFases?: Record<string, { completa: boolean; vigente: boolean }>;
  fasesVencidas: number[];
  inobservancia: number[];
  triggers?: { aporte: number; insumo: number; valor: number; fase: number }[];
  insumosBajos?: InsumoBajo[];
  notas?: Nota[];
}
export interface Page<T> {
  total: number;
  items: T[];
  retirados?: number;
}
export interface Representante {
  nombres: string;
  apellidos: string;
  cedula: string;
  telefonos: string[];
  email: string;
  representanteLegal: boolean;
}
export interface Alumno {
  id: string;
  alumnoId: number;
  cedula: string;
  nombreCompleto: string;
  email: string;
  anioLectivo?: string;
  estado?: 'ACTIVO' | 'RETIRADO';
  retiro?: { fecha: string; motivo: string; por?: string; origen: 'manual' | 'importacion' };
  curso: {
    nombre: string;
    codigo: string;
    etapa: string;
    subnivel?: string;
    grado: string;
    paralelo: string;
  };
  representantes?: Representante[];
  alertas?: Alerta[];
  notas?: Nota[];
}
export interface FilaCarga {
  idx: number;
  hoja: number;
  alumnoPdf: string;
  grupo: string;
  nota: number | null;
  insumos: Insumo[];
  rp: number | null;
  bajos: number[];
  studentId: string | null;
  alumnoBd: string | null;
  cursoBd: string | null;
  metodo: string;
  score: number;
  reemplaza: boolean;
}
export interface HojaCarga {
  idx: number;
  profesor: string;
  asignatura: string;
  aporte: number | null;
  etapa: string;
  curso: string;
  paginas: number[];
  omitida: string | null;
  tipoAsignatura: string | null;
  grupos: string[];
  advertencias: string[];
  filas: number;
  emparejados: number;
  insumosBajos: number;
}
export interface ResultadoCarga {
  guardados: number;
  omitidos: number;
  alumnosConAlerta: number;
  alumnos: number;
  asignaturas: number;
  avisos: string[];
  reemplazadas?: number;
  cambiadas?: number;
  aportes?: number[];
}
export interface Carga {
  id: string;
  archivo: string;
  paginas: number;
  profesor: string;
  asignatura: string;
  evaluacion: string;
  aporte: number | null;
  etapa: string;
  curso: string;
  hojas: HojaCarga[];
  advertencias: string[];
  estado: 'PREVIA' | 'PROCESADA' | 'ELIMINANDO';
  subidoPor: string;
  subidoEn: string;
  aportes?: number[];
  resumen: {
    hojas: number;
    hojasOmitidas: number;
    filas: number;
    emparejados: number;
    sinCoincidencia: number;
    insumosBajos: number;
    reemplazan?: number;
    otroParalelo?: number;
  };
  resultado?: ResultadoCarga;
}
export interface Dashboard {
  anioLectivo: string;
  alumnos: number;
  retirados?: number;
  alumnosConAlerta: number;
  alertas: number;
  porFase: Record<string, number>;
  porEstado: Record<string, number>;
  porCurso: { curso: string; alertas: number; faseMax: number }[];
  porAsignatura: { asignatura: string; alertas: number }[];
  conFasesVencidas: number;
  conInobservancia: number;
  evidenciasPendientes: number;
  cargas: number;
}
export interface Asignatura {
  id: string;
  nombre: string;
  tipo: 'ANUAL' | 'MEDIO_ANIO';
}
