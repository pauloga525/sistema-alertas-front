import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AnioLectivo {
  codigo: string;
  anioInicio: number;
  mesInicio: number;
  mesFin: number;
  estado: 'ABIERTO' | 'CERRADO';
  vigente: boolean;
  creadoEn?: string;
  creadoPor?: string;
  cerradoEn?: string;
  cerradoPor?: string;
  resumen?: {
    alumnos: number;
    retirados: number;
    notas: number;
    cargas: number;
    cargasPendientes: number;
    alertas: number;
  };
  resumenCierre?: AnioLectivo['resumen'];
}

export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const KEY = 'sat_anio';

/** Año lectivo que se está consultando. Todas las pantallas muestran solo los datos de ese año. */
@Injectable({ providedIn: 'root' })
export class AnioService {
  private http = inject(HttpClient);
  private u = `${environment.apiUrl}/school-years`;

  readonly anios = signal<AnioLectivo[]>([]);
  readonly vigente = signal<string | null>(null);
  readonly seleccionado = signal<string | null>(sessionStorage.getItem(KEY));
  readonly actual = computed(
    () => this.anios().find((a) => a.codigo === this.seleccionado()) ?? null,
  );
  readonly cerrado = computed(() => this.actual()?.estado === 'CERRADO');
  readonly esVigente = computed(
    () => !!this.seleccionado() && this.seleccionado() === this.vigente(),
  );

  async cargar(resumen = false): Promise<AnioLectivo[]> {
    const r = await firstValueFrom(
      this.http.get<{ vigente: string; anios: AnioLectivo[] }>(this.u, { params: { resumen } }),
    );
    this.anios.set(r.anios);
    this.vigente.set(r.vigente);
    if (!r.anios.some((a) => a.codigo === this.seleccionado())) this.elegir(r.vigente);
    return r.anios;
  }

  elegir(codigo: string | null) {
    if (codigo) sessionStorage.setItem(KEY, codigo);
    else sessionStorage.removeItem(KEY);
    this.seleccionado.set(codigo);
  }

  rango(a: AnioLectivo): string {
    return `${MESES[a.mesInicio - 1]} ${a.anioInicio} – ${MESES[a.mesFin - 1]} ${a.anioInicio + 1}`;
  }

  crear(mesInicio: number, mesFin: number, anioInicio?: number) {
    return this.http.post<AnioLectivo>(this.u, { mesInicio, mesFin, anioInicio });
  }
  editar(codigo: string, mesInicio: number, mesFin: number) {
    return this.http.patch<AnioLectivo>(`${this.u}/${codigo}`, { mesInicio, mesFin });
  }
  cerrar(codigo: string, confirmar: string) {
    return this.http.post<AnioLectivo>(`${this.u}/${codigo}/cerrar`, { confirmar });
  }
}
