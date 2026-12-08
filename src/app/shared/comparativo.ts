import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService } from '../core/api.service';
import { Comparativo, StatComp, Tendencia } from '../core/comparativo.models';
import { CursoInfo, Nivel } from './cursos';
import { CursoFiltro } from './curso-filtro';

/** Comparativo por asignatura entre aportes y trimestres de un nivel, curso o paralelo. */
@Component({
  selector: 'app-comparativo',
  imports: [DecimalPipe, MatButtonToggleModule, MatIconModule, MatTooltipModule, CursoFiltro],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <app-curso-filtro
      [cursos]="cursos()"
      [(nivel)]="nivel"
      [(grado)]="grado"
      [(curso)]="curso"
      (cambio)="load()"
    >
      <mat-button-toggle-group
        [value]="modo()"
        (change)="modo.set($event.value)"
        aria-label="Comparar por"
      >
        <mat-button-toggle value="aporte">Por aporte</mat-button-toggle>
        <mat-button-toggle value="trimestre">Por trimestre</mat-button-toggle>
      </mat-button-toggle-group>
    </app-curso-filtro>

    @if (data(); as d) {
      <p class="muted resumen">
        {{ d.alumnosConNotas }} de {{ d.alumnos }} alumnos con notas · celda = promedio de la nota
        de aporte; debajo, % de alumnos con promedio menor a {{ d.umbral }}.
        @if (modo() === 'trimestre') {
          Trimestre = promedio de sus 2 aportes (sin examen).
        }
      </p>
      @if (d.asignaturas.length) {
        <div class="table-wrap comp">
          <table class="data-table">
            <tr>
              <th class="asig">Asignatura</th>
              @for (k of columnas(); track k) {
                <th>{{ modo() === 'aporte' ? 'Aporte ' + k : 'Trimestre ' + k }}</th>
              }
            </tr>
            <tr class="total">
              <td class="asig"><b>Todas las asignaturas</b></td>
              @for (k of columnas(); track k) {
                <td class="cell">
                  @if (serie(d.total)[k]; as s) {
                    <span
                      class="v"
                      [class.low]="baja(s.promedio, d.umbral)"
                      [matTooltip]="tip(s)"
                      >{{ s.promedio | number: '1.2-2' }}</span
                    >
                    <mat-icon class="tr" [class]="s.tendencia ?? ''">{{
                      icono(s.tendencia)
                    }}</mat-icon>
                    <small class="pct" [class.alto]="(s.pctBajoUmbral ?? 0) >= 25"
                      >{{ s.pctBajoUmbral | number: '1.0-0' }}% &lt; {{ d.umbral }}</small
                    >
                  } @else {
                    <span class="muted">—</span>
                  }
                </td>
              }
            </tr>
            @for (a of d.asignaturas; track a.subjectId) {
              <tr>
                <td class="asig">
                  {{ a.asignatura }}
                  @if (a.tipo === 'MEDIO_ANIO') {
                    <span class="tag violet">medio año</span>
                  }
                </td>
                @for (k of columnas(); track k) {
                  <td class="cell">
                    @if (serie(a)[k]; as s) {
                      <span
                        class="v"
                        [class.low]="baja(s.promedio, d.umbral)"
                        [matTooltip]="tip(s)"
                        >{{ s.promedio | number: '1.2-2' }}</span
                      >
                      <mat-icon class="tr" [class]="s.tendencia ?? ''">{{
                        icono(s.tendencia)
                      }}</mat-icon>
                      <small class="pct" [class.alto]="(s.pctBajoUmbral ?? 0) >= 25"
                        >{{ s.pctBajoUmbral | number: '1.0-0' }}% &lt; {{ d.umbral }}</small
                      >
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                }
              </tr>
            }
          </table>
        </div>
      } @else {
        <p class="muted">No hay notas cargadas para esta selección.</p>
      }
    } @else {
      <p class="muted">Cargando comparativo…</p>
    }`,
  styles: `
    :host {
      display: block;
    }
    .resumen {
      font-size: 12.5px;
      margin: 2px 0 10px;
    }
    .comp {
      overflow-x: auto;
    }
    .comp table {
      min-width: 720px;
    }
    .comp th {
      text-align: center;
    }
    .comp .asig {
      text-align: left;
      min-width: 220px;
    }
    .comp td.asig .tag {
      margin-left: 6px;
    }
    .cell {
      text-align: center;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .v {
      font-weight: 700;
    }
    .v.low {
      color: var(--sat-bad);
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
    .pct {
      display: block;
      font-size: 11px;
      color: var(--sat-muted);
    }
    .pct.alto {
      color: var(--sat-bad);
      font-weight: 700;
    }
    tr.total td {
      background: #eef3fb;
      font-weight: 700;
    }
  `,
})
export class ComparativoCursos implements OnInit {
  private api = inject(ApiService);
  readonly cursos = signal<CursoInfo[]>([]);
  readonly nivel = signal<Nivel | null>(null);
  readonly grado = signal<string | null>(null);
  readonly curso = signal<string | null>(null);
  readonly modo = signal<'aporte' | 'trimestre'>('aporte');
  readonly data = signal<Comparativo | null>(null);

  readonly columnas = computed(() => {
    const d = this.data();
    if (!d) return [];
    if (this.modo() === 'aporte') return d.aportesCargados.map(String);
    return Object.keys(d.total.trimestres).sort();
  });

  ngOnInit() {
    this.api.cursos().subscribe((c) => this.cursos.set(c));
    this.load();
  }
  load() {
    this.data.set(null);
    this.api
      .comparativo({ nivel: this.nivel(), grado: this.grado(), curso: this.curso() })
      .subscribe((d) => this.data.set(d));
  }
  serie(x: { aportes: Record<string, StatComp>; trimestres: Record<string, StatComp> }) {
    return this.modo() === 'aporte' ? x.aportes : x.trimestres;
  }
  baja(v: number | null, umbral: number) {
    return v !== null && v < umbral;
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
  tip(s: StatComp) {
    const p = [`${s.alumnos} alumnos`, `${s.bajoUmbral} con promedio bajo el umbral`];
    if (s.insumosBajos !== undefined) p.push(`${s.insumosBajos} insumos bajos`);
    if (s.delta !== null && s.delta !== undefined)
      p.push(`${s.delta > 0 ? '+' : ''}${s.delta} vs. período anterior`);
    return p.join(' · ');
  }
}
