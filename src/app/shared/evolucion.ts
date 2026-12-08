import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService } from '../core/api.service';
import {
  AporteEvo,
  AsignaturaEvo,
  Evolucion,
  Tendencia,
  TrimestreEvo,
  VersionNota,
} from '../core/comparativo.models';
import { cursoLabel } from './cursos';
import { FaseChip } from './ui';

/** Columnas en orden cronológico: A1 A2 T1 A3 A4 T2 A5 A6 T3. */
const COLS: ({ k: 'a'; n: number } | { k: 't'; n: number })[] = [
  { k: 'a', n: 1 },
  { k: 'a', n: 2 },
  { k: 't', n: 1 },
  { k: 'a', n: 3 },
  { k: 'a', n: 4 },
  { k: 't', n: 2 },
  { k: 'a', n: 5 },
  { k: 'a', n: 6 },
  { k: 't', n: 3 },
];

@Component({
  selector: 'app-evolucion',
  imports: [DatePipe, DecimalPipe, MatButtonModule, MatIconModule, MatTooltipModule, FaseChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @if (evo(); as e) {
      <div class="banner info">
        <mat-icon>info</mat-icon>
        <div>
          Cada celda compara con el período anterior (<mat-icon class="mini up"
            >trending_up</mat-icon
          >
          mejora, <mat-icon class="mini down">trending_down</mat-icon> baja). <b>T1–T3</b> es el
          <b>promedio de los 2 aportes</b> del trimestre: la nota trimestral oficial (con examen) se
          calculará cuando se carguen los exámenes.
        </div>
      </div>

      @if (e.asignaturas.length) {
        <div class="table-wrap evo">
          <table class="data-table">
            <tr>
              <th class="asig">Asignatura</th>
              @for (c of cols; track $index) {
                <th
                  [class.tri]="c.k === 't'"
                  [matTooltip]="
                    c.k === 't'
                      ? 'Promedio de A' + (2 * c.n - 1) + ' y A' + 2 * c.n
                      : 'Aporte ' + c.n
                  "
                >
                  {{ c.k === 'a' ? 'A' + c.n : 'T' + c.n }}
                </th>
              }
              <th class="tri anio">Año</th>
            </tr>
            @for (s of e.asignaturas; track s.subjectId) {
              <tr>
                <td class="asig">
                  <b>{{ s.asignatura }}</b>
                  @if (s.tipo === 'MEDIO_ANIO') {
                    <span class="tag violet">medio año</span>
                  }
                </td>
                @for (c of cols; track $index) {
                  @if (c.k === 'a') {
                    @let a = ap(s, c.n);
                    <td class="cell" [class.na]="!a?.cargado" [class.low]="baja(a?.nota, e.umbral)">
                      @if (a?.cargado) {
                        <span class="v" [matTooltip]="tipAporte(a!)">
                          @if (a!.nota !== null && a!.nota !== undefined) {
                            {{ a!.nota | number: '1.2-2' }}
                          } @else {
                            —
                          }
                        </span>
                        <mat-icon class="tr" [class]="a!.tendencia ?? ''">{{
                          icono(a!.tendencia)
                        }}</mat-icon>
                        @if (a!.bajos) {
                          <span class="nb" [matTooltip]="a!.bajos + ' insumo(s) < ' + e.umbral">{{
                            a!.bajos
                          }}</span>
                        }
                        @if (a!.versiones) {
                          <button
                            class="hist"
                            type="button"
                            (click)="verVersiones(s, a!.aporte)"
                            [matTooltip]="'Corregida ' + a!.versiones + ' vez/veces: ver historial'"
                            aria-label="Ver historial de cambios"
                          >
                            <mat-icon>history</mat-icon>
                          </button>
                        }
                      } @else {
                        <span class="muted">·</span>
                      }
                    </td>
                  } @else {
                    @let t = tri(s, c.n);
                    <td
                      class="cell tri"
                      [class.na]="!t?.cargados"
                      [class.low]="baja(t?.promedioAportes, e.umbral)"
                    >
                      @if (t?.cargados) {
                        <span class="v" [matTooltip]="tipTri(t!)">{{
                          t!.promedioAportes | number: '1.2-2'
                        }}</span>
                        <mat-icon class="tr" [class]="t!.tendencia ?? ''">{{
                          icono(t!.tendencia)
                        }}</mat-icon>
                        @if (!t!.completo) {
                          <small class="parcial">parcial</small>
                        }
                      } @else {
                        <span class="muted">—</span>
                      }
                    </td>
                  }
                }
                <td class="cell tri anio" [class.low]="baja(s.anual.promedioAportes, e.umbral)">
                  <span class="v">{{ s.anual.promedioAportes | number: '1.2-2' }}</span>
                  @if (s.anual.fase) {
                    <app-fase [fase]="s.anual.fase" />
                  }
                </td>
              </tr>
            }
          </table>
        </div>
        <p class="leyenda muted">
          <span class="nb">2</span> insumos menores a {{ e.umbral }} en ese aporte ·
          <mat-icon class="mini">history</mat-icon> la nota se corrigió al volver a subir el aporte
          · las celdas rojas están bajo {{ e.umbral }}.
        </p>
      } @else {
        <p class="muted">Aún no hay notas cargadas para este alumno.</p>
      }

      @if (versiones(); as v) {
        <section class="panel versiones">
          <div class="vh">
            <h3 class="panel-title">
              <mat-icon>history</mat-icon> Historial de correcciones · {{ v.titulo }}
            </h3>
            <button mat-icon-button (click)="versiones.set(null)" aria-label="Cerrar historial">
              <mat-icon>close</mat-icon>
            </button>
          </div>
          @for (x of v.items; track x.id) {
            <div class="ver">
              <span class="tag">A{{ x.aporte }}</span>
              <span
                ><b>{{ x.anterior.nota ?? '—' }}</b> → <b>{{ x.nuevo.nota ?? '—' }}</b></span
              >
              <span class="muted">{{ cambiosInsumos(x) }}</span>
              <span class="muted quien"
                >{{ x.reemplazadoEn | date: 'd MMM y, HH:mm' }} · {{ x.reemplazadoPor }}</span
              >
            </div>
          } @empty {
            <p class="muted">Sin correcciones registradas.</p>
          }
        </section>
      }

      <h3 class="sec">Comparación entre años lectivos</h3>
      @if (e.anios.length > 1) {
        <div class="anios">
          @for (y of e.anios; track y.anioLectivo) {
            <div class="anio-card" [class.actual]="y.actual">
              <div class="ay">
                <b>{{ y.anioLectivo }}</b>
                @if (y.actual) {
                  <span class="tag info">actual</span>
                }
              </div>
              <div class="muted">{{ curso(y) }}</div>
              <div class="big">
                {{ y.resumen.promedioAportes | number: '1.2-2' }}
                @if (y.tendencia) {
                  <mat-icon class="tr" [class]="y.tendencia">{{ icono(y.tendencia) }}</mat-icon>
                }
              </div>
              <small class="muted">promedio de aportes</small>
              <div class="mini-stats">
                <span>{{ y.resumen.bajos }} insumos &lt; {{ e.umbral }}</span>
                <span
                  >{{ y.resumen.asignaturasBajoUmbral }}/{{ y.resumen.asignaturas }} asignaturas
                  bajo {{ e.umbral }}</span
                >
                <span>Fase máx. {{ y.resumen.faseMax }}</span>
              </div>
            </div>
          }
        </div>
      } @else {
        <p class="muted">
          Solo hay datos de {{ e.anioLectivo }}. Cuando se cargue otro año lectivo, aquí se
          comparará el rendimiento año contra año.
        </p>
      }
    } @else {
      <p class="muted">Cargando evolución…</p>
    }`,
  styles: `
    :host {
      display: block;
    }
    .banner {
      margin-bottom: 12px;
    }
    .mini {
      font-size: 16px;
      width: 16px;
      height: 16px;
      vertical-align: -3px;
    }
    .mini.up {
      color: var(--sat-ok);
    }
    .mini.down {
      color: var(--sat-bad);
    }
    .evo {
      overflow-x: auto;
    }
    .evo table {
      min-width: 860px;
    }
    .evo th {
      text-align: center;
    }
    .evo th.asig,
    .evo td.asig {
      text-align: left;
      min-width: 200px;
    }
    .evo td.asig .tag {
      margin-left: 6px;
    }
    th.tri {
      background: #e6eefb;
      color: var(--sat-navy);
    }
    .cell {
      text-align: center;
      white-space: nowrap;
      position: relative;
      font-variant-numeric: tabular-nums;
    }
    .cell.tri {
      background: #f3f7fd;
      font-weight: 700;
    }
    .cell.anio {
      background: #e6eefb;
    }
    .cell.low .v {
      color: var(--sat-bad);
      font-weight: 800;
    }
    .cell.na {
      color: #b6c0cf;
    }
    .tr {
      font-size: 16px;
      width: 16px;
      height: 16px;
      vertical-align: -3px;
      margin-left: 2px;
      color: #a8b3c4;
    }
    .tr.mejora {
      color: var(--sat-ok);
    }
    .tr.empeora {
      color: var(--sat-bad);
    }
    .tr.igual {
      color: #a8b3c4;
    }
    .nb {
      display: inline-grid;
      place-items: center;
      min-width: 17px;
      height: 17px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--sat-bad-bg);
      color: var(--sat-bad);
      font-size: 10.5px;
      font-weight: 800;
      margin-left: 3px;
      vertical-align: 1px;
    }
    .parcial {
      display: block;
      font-size: 10px;
      font-weight: 600;
      color: var(--sat-muted);
    }
    .hist {
      border: 0;
      background: none;
      padding: 0;
      margin-left: 2px;
      cursor: pointer;
      color: var(--sat-violet, #6d28d9);
      vertical-align: -3px;
    }
    .hist mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }
    .cell app-fase {
      display: block;
      margin-top: 3px;
    }
    .leyenda {
      font-size: 12px;
      margin: 6px 2px 0;
    }
    .versiones {
      margin-top: 14px;
    }
    .vh {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .ver {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      align-items: center;
      padding: 8px 0;
      border-bottom: 1px solid #eef1f6;
      font-size: 13px;
    }
    .ver:last-child {
      border-bottom: 0;
    }
    .ver .quien {
      margin-left: auto;
      font-size: 12px;
    }
    .sec {
      margin: 22px 0 10px;
    }
    .anios {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 12px;
    }
    .anio-card {
      background: #fff;
      border: 1px solid var(--sat-border);
      border-radius: 14px;
      padding: 14px 16px;
    }
    .anio-card.actual {
      border-color: var(--sat-blue);
      box-shadow: 0 0 0 1px var(--sat-blue) inset;
    }
    .ay {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .big {
      font-size: 26px;
      font-weight: 800;
      margin-top: 6px;
      color: var(--sat-navy);
    }
    .mini-stats {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-top: 8px;
      font-size: 12.5px;
    }
  `,
})
export class EvolucionAlumno implements OnInit {
  private api = inject(ApiService);
  readonly studentId = input.required<string>();
  readonly evo = signal<Evolucion | null>(null);
  readonly versiones = signal<{ titulo: string; items: VersionNota[] } | null>(null);
  readonly cols = COLS;

  ngOnInit() {
    this.api.evolucion(this.studentId()).subscribe((e) => this.evo.set(e));
  }

  ap(s: AsignaturaEvo, n: number) {
    return s.aportes.find((a) => a.aporte === n);
  }
  tri(s: AsignaturaEvo, n: number) {
    return s.trimestres.find((t) => t.trimestre === n);
  }
  baja(v: number | null | undefined, umbral: number) {
    return v !== null && v !== undefined && v < umbral;
  }
  icono(t: Tendencia | undefined) {
    return t === 'mejora'
      ? 'trending_up'
      : t === 'empeora'
        ? 'trending_down'
        : t === 'igual'
          ? 'trending_flat'
          : '';
  }
  tipAporte(a: AporteEvo) {
    const partes = [`Aporte ${a.aporte}: nota ${a.nota ?? '—'}`];
    if (a.delta !== null && a.delta !== undefined)
      partes.push(`${a.delta > 0 ? '+' : ''}${a.delta} vs. aporte anterior`);
    if (a.insumosBajos?.length)
      partes.push('Bajos: ' + a.insumosBajos.map((i) => `In${i.n} ${i.valor}`).join(', '));
    if (a.fase) partes.push(`Fase al cierre: ${a.fase}`);
    if (a.profesor) partes.push(a.profesor);
    return partes.join(' · ');
  }
  tipTri(t: TrimestreEvo) {
    const partes = [`Trimestre ${t.trimestre}: promedio de aportes ${t.promedioAportes ?? '—'}`];
    if (!t.completo) partes.push('solo 1 de 2 aportes cargado');
    if (t.delta !== null && t.delta !== undefined)
      partes.push(`${t.delta > 0 ? '+' : ''}${t.delta} vs. trimestre anterior`);
    partes.push(`${t.bajos ?? 0} insumo(s) bajo(s)`, `fase ${t.fase ?? 0}`);
    return partes.join(' · ');
  }
  verVersiones(s: AsignaturaEvo, aporte: number) {
    this.api
      .versiones(this.studentId(), { subjectId: s.subjectId, aporte })
      .subscribe((items) =>
        this.versiones.set({ titulo: `${s.asignatura} · aporte ${aporte}`, items }),
      );
  }
  cambiosInsumos(v: VersionNota) {
    const antes = new Map((v.anterior.insumos ?? []).map((i) => [i.n, i.valor]));
    const cambios = (v.nuevo.insumos ?? [])
      .filter((i) => antes.get(i.n) !== i.valor)
      .map((i) => `In${i.n}: ${antes.get(i.n) ?? '—'} → ${i.valor}`);
    return cambios.length ? cambios.join(' · ') : 'insumos sin cambios';
  }
  curso(y: { curso: Parameters<typeof cursoLabel>[0] }) {
    return y.curso ? cursoLabel(y.curso) : '';
  }
}
