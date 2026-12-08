/** Etiquetas y jerarquía de cursos: Nivel → Curso (grado) → Paralelo (con especialidad en Bachillerato). */

export type Nivel = 'PREP' | 'ELEM' | 'MEDIA' | 'SUP' | 'BACH';

export interface CursoInfo {
  codigo: string;
  nombre?: string;
  etapa: string;
  subnivel?: string;
  grado: string;
  paralelo: string;
  alumnos?: number;
}

export const NIVELES: { id: Nivel; label: string; icon: string }[] = [
  { id: 'PREP', label: 'Preparatoria', icon: 'child_care' },
  { id: 'ELEM', label: 'Básica Elemental', icon: 'toys' },
  { id: 'MEDIA', label: 'Básica Media', icon: 'auto_stories' },
  { id: 'SUP', label: 'Básica Superior', icon: 'science' },
  { id: 'BACH', label: 'Bachillerato', icon: 'school' },
];

const esBach = (c: CursoInfo) => /^BACH/i.test(c.etapa ?? '');

export function nivelDe(c: CursoInfo): Nivel | null {
  if (esBach(c)) return 'BACH';
  const s = (c.subnivel ?? '').toLowerCase();
  if (s.includes('preparatoria')) return 'PREP';
  if (s.includes('elemental')) return 'ELEM';
  if (s.includes('media')) return 'MEDIA';
  if (s.includes('superior')) return 'SUP';
  return null;
}

/** "8.º EGB" · "1.º Bachillerato" */
export function gradoLabel(c: CursoInfo): string {
  if (!c.grado) return c.nombre ?? c.codigo;
  return esBach(c) ? `${c.grado}.º Bachillerato` : `${c.grado}.º EGB`;
}

/** Sección sin el prefijo de la especialidad: "DS E1" → "E1"; "A" → "A". */
export function seccion(c: CursoInfo): string {
  const p = (c.paralelo ?? '').trim().split(/\s+/);
  return p[p.length - 1] ?? '';
}

/** "Paralelo A" · "Desarrollo de Software · E1" */
export function paraleloLabel(c: CursoInfo): string {
  return esBach(c) ? `${c.subnivel} · ${seccion(c)}` : `Paralelo ${seccion(c)}`;
}

/** Nombre corto completo: "8.º EGB · A" · "1.º Bach. · Desarrollo de Software E1" */
export function cursoLabel(c: CursoInfo): string {
  if (!c.grado) return c.nombre ?? c.codigo;
  return esBach(c)
    ? `${c.grado}.º Bach. · ${c.subnivel} ${seccion(c)}`
    : `${c.grado}.º EGB · ${seccion(c)}`;
}
