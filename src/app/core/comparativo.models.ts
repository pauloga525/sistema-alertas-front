/** Tipos de las comparaciones aporte → trimestre → año lectivo. */
import { CursoInfo } from '../shared/cursos';

export type Tendencia = 'mejora' | 'empeora' | 'igual' | null;

export interface AporteEvo {
  aporte: number;
  cargado: boolean;
  nota?: number | null;
  bajos?: number;
  insumosBajos?: { n: number; valor: number }[];
  rp?: number | null;
  profesor?: string;
  fase?: number;
  delta?: number | null;
  tendencia?: Tendencia;
  tendenciaBajos?: Tendencia;
  versiones?: number;
}
export interface TrimestreEvo {
  trimestre: number;
  cargados: number;
  completo?: boolean;
  promedioAportes?: number | null;
  bajos?: number;
  fase?: number;
  delta?: number | null;
  tendencia?: Tendencia;
}
export interface AsignaturaEvo {
  subjectId: string;
  asignatura: string;
  tipo: 'ANUAL' | 'MEDIO_ANIO';
  aportes: AporteEvo[];
  trimestres: TrimestreEvo[];
  anual: { promedioAportes: number | null; bajos: number; fase: number; aportesCargados: number };
}
export interface ResumenAnio {
  promedioAportes: number | null;
  bajos: number;
  faseMax: number;
  asignaturasBajoUmbral: number;
  asignaturas: number;
}
export interface AnioEvo {
  anioLectivo: string;
  studentId: string;
  curso: CursoInfo;
  actual: boolean;
  resumen: ResumenAnio;
  asignaturas: {
    asignatura: string;
    promedioAportes: number | null;
    bajos: number;
    fase: number;
  }[];
  delta: number | null;
  tendencia: Tendencia;
}
export interface Evolucion {
  anioLectivo: string;
  umbral: number;
  asignaturas: AsignaturaEvo[];
  resumen: ResumenAnio;
  anios: AnioEvo[];
  notaTrimestralPendiente: boolean;
}
export interface VersionNota {
  id: string;
  subjectId: string;
  aporte: number;
  cambios: string[];
  anterior: {
    nota: number | null;
    insumos: { n: number; valor: number }[];
    rp: number | null;
    profesor: string;
  };
  nuevo: {
    nota: number | null;
    insumos: { n: number; valor: number }[];
    rp: number | null;
    profesor: string;
  };
  reemplazadoPor: string;
  reemplazadoEn: string;
}
export interface StatComp {
  promedio: number | null;
  alumnos: number;
  bajoUmbral: number;
  pctBajoUmbral: number | null;
  insumosBajos?: number;
  delta?: number | null;
  tendencia?: Tendencia;
}
export interface Comparativo {
  anioLectivo: string;
  umbral: number;
  alumnos: number;
  alumnosConNotas: number;
  aportesCargados: number[];
  asignaturas: {
    subjectId: string;
    asignatura: string;
    tipo: string;
    aportes: Record<string, StatComp>;
    trimestres: Record<string, StatComp>;
  }[];
  total: { aportes: Record<string, StatComp>; trimestres: Record<string, StatComp> };
  notaTrimestralPendiente: boolean;
}
