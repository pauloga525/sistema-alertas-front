import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { ApiService, downloadBlob } from '../core/api.service';
import { Alerta, Asignatura } from '../core/models';
import { CursoInfo, Nivel, nivelDe } from '../shared/cursos';
import { CursoFiltro, Plegables, agruparPorCurso } from '../shared/curso-filtro';
import { EmptyState, EstadoPipe, FaseChip, HelpTip } from '../shared/ui';

@Component({
  selector: 'app-alerts-list',
  imports: [
    FormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    CursoFiltro,
    FaseChip,
    EstadoPipe,
    HelpTip,
    EmptyState,
    DecimalPipe,
  ],
  template: ` <div class="page-head">
      <div class="titles">
        <h1>Alertas y fases</h1>
        <p>
          {{ total() | number }} alertas · organizadas por nivel, curso y paralelo. Cada fila es un
          alumno en una asignatura; haga clic para abrir su checklist.
        </p>
      </div>
      <div class="actions">
        <button mat-stroked-button (click)="excel()">
          <mat-icon>download</mat-icon> Exportar Excel
        </button>
      </div>
    </div>

    <app-help key="alertas" titulo="¿Qué significan los círculos del checklist?">
      <p>
        Cada círculo es una fase alcanzada: <span class="dot done">1</span> verde = todas sus
        acciones confirmadas, <span class="dot">2</span> rojo = faltan acciones.
        <span class="tag warn">vencida</span> indica que pasó el plazo;
        <span class="tag bad">inobservancia</span> que el alumno avanzó sin completar la fase
        anterior.
      </p>
    </app-help>

    <app-curso-filtro
      [cursos]="cursos()"
      [conteo]="false"
      [(nivel)]="nivel"
      [(grado)]="grado"
      [(curso)]="curso"
      (cambio)="load(1)"
    >
      <mat-form-field class="grow" subscriptSizing="dynamic"
        ><mat-label>Buscar alumno</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input
          matInput
          [(ngModel)]="f.q"
          (keyup.enter)="load(1)"
          placeholder="Apellido o nombre y Enter"
      /></mat-form-field>
    </app-curso-filtro>
    <div class="filters">
      <mat-form-field subscriptSizing="dynamic"
        ><mat-label>Fase</mat-label>
        <mat-select [(ngModel)]="f.fase" (selectionChange)="load(1)"
          ><mat-option [value]="null">Todas</mat-option>
          @for (x of [1, 2, 3, 4, 5, 6]; track x) {
            <mat-option [value]="x">Fase {{ x }}</mat-option>
          }
        </mat-select></mat-form-field
      >
      <mat-form-field class="grow" subscriptSizing="dynamic"
        ><mat-label>Asignatura</mat-label>
        <mat-select [(ngModel)]="f.asignatura" (selectionChange)="load(1)"
          ><mat-option [value]="null">Todas</mat-option>
          @for (a of asignaturas(); track a.id) {
            <mat-option [value]="a.nombre">{{ a.nombre }}</mat-option>
          }
        </mat-select></mat-form-field
      >
      <mat-form-field subscriptSizing="dynamic"
        ><mat-label>Estado</mat-label>
        <mat-select [(ngModel)]="f.estado" (selectionChange)="load(1)"
          ><mat-option [value]="null">Todos</mat-option>
          <mat-option value="PENDIENTE">Con pendientes</mat-option
          ><mat-option value="AL_DIA">Al día</mat-option>
        </mat-select></mat-form-field
      >
      <mat-checkbox [(ngModel)]="f.soloVencidas" (change)="load(1)"
        >Solo vencidas / inobservancia</mat-checkbox
      >
      @if (hayFiltros()) {
        <button mat-button (click)="limpiar()"><mat-icon>filter_alt_off</mat-icon> Limpiar</button>
      }
    </div>

    @if (grupos().length) {
      <div class="grupos-toolbar">
        <span class="muted"
          >{{ grupos().length }} {{ grupos().length === 1 ? 'paralelo' : 'paralelos' }} en esta
          página</span
        >
        <button mat-button (click)="pl.toggleTodos(claves())">
          <mat-icon>{{ pl.todos(claves()) ? 'unfold_more' : 'unfold_less' }}</mat-icon>
          {{ pl.todos(claves()) ? 'Mostrar todos' : 'Contraer todos' }}
        </button>
      </div>
    }
    @for (g of grupos(); track g.codigo) {
      <section class="grupo" [class.closed]="pl.cerrado(g.codigo)">
        <button
          type="button"
          class="ghead"
          (click)="pl.toggle(g.codigo)"
          [attr.aria-expanded]="!pl.cerrado(g.codigo)"
        >
          <mat-icon class="chev">expand_more</mat-icon>
          <span class="gic"><mat-icon>class</mat-icon></span>
          <span class="gt"
            ><b>{{ g.grupo }}</b
            ><span class="sub">{{ g.sub }}</span></span
          >
          <span class="tag warn"
            >{{ g.items.length }} {{ g.items.length === 1 ? 'alerta' : 'alertas' }}</span
          >
          <span class="tag"
            >{{ alumnosEn(g.items) }} {{ alumnosEn(g.items) === 1 ? 'alumno' : 'alumnos' }}</span
          >
        </button>
        @if (!pl.cerrado(g.codigo)) {
          <div class="table-wrap">
            <table class="data-table clickable stack">
              <tr>
                <th>Alumno</th>
                <th>Asignatura</th>
                <th>Docente</th>
                <th>Fase</th>
                <th>Checklist</th>
                <th>Estado</th>
                <th></th>
              </tr>
              @for (a of g.items; track a.id) {
                @let m = meta().get(a.id)!;
                <tr
                  (click)="open(a)"
                  (keyup.enter)="open(a)"
                  tabindex="0"
                  [class.cont]="!m.primero"
                  [class.sigue]="m.sigue"
                  [class.nuevo]="m.primero"
                >
                  <td data-label="Alumno" class="name">
                    @if (m.primero) {
                      {{ a.alumno }}
                      @if (m.n > 1) {
                        <small class="nasig">{{ m.n }} asignaturas</small>
                      }
                    }
                  </td>
                  <td data-label="Asignatura">
                    {{ a.asignatura }}
                    @if (a.tipo === 'MEDIO_ANIO') {
                      <span class="tag violet">medio año</span>
                    }
                  </td>
                  <td data-label="Docente" class="muted">{{ a.docente }}</td>
                  <td data-label="Fase"><app-fase [fase]="a.fase" /></td>
                  <td data-label="Checklist" class="dots">
                    @for (k of keys(a); track k) {
                      <span
                        class="dot"
                        [class.done]="a.resumenFases![k].completa"
                        [title]="
                          'Fase ' + k + (a.resumenFases![k].completa ? ' completa' : ' pendiente')
                        "
                        >{{ k === 'cierre' ? 'C' : k }}</span
                      >
                    }
                  </td>
                  <td data-label="Estado">
                    <span
                      class="tag"
                      [class.ok]="a.estado === 'AL_DIA'"
                      [class.warn]="a.estado === 'PENDIENTE'"
                      >{{ a.estado | estado }}</span
                    >
                    @if (a.fase === 0 && a.excluidos) {
                      <span
                        class="tag violet"
                        title="Se decidió que estos insumos no cuentan; abra la alerta para revisarlos"
                        >{{ a.excluidos }} insumo(s) excluido(s)</span
                      >
                    }
                    @if (a.inobservancia.length) {
                      <span class="tag bad">inobservancia F{{ a.inobservancia.join(',') }}</span>
                    } @else if (a.fasesVencidas.length) {
                      <span class="tag warn">vencida F{{ a.fasesVencidas.join(',') }}</span>
                    }
                  </td>
                  <td data-label="" class="go"><mat-icon>chevron_right</mat-icon></td>
                </tr>
              }
            </table>
          </div>
        }
      </section>
    } @empty {
      <div class="panel">
        @if (cargando()) {
          <p class="muted">Cargando…</p>
        } @else {
          <app-empty
            icon="search_off"
            titulo="No hay alertas con estos filtros"
            texto="Pruebe quitando algún filtro."
          />
        }
      </div>
    }
    <mat-paginator
      [length]="total()"
      [pageSize]="50"
      [pageIndex]="page() - 1"
      (page)="pg($event)"
    />`,
  styles: `
    .name {
      font-weight: 600;
    }
    /* Un alumno con varias asignaturas se lee como un solo bloque: nombre una vez, sin líneas internas. */
    .nasig {
      display: block;
      margin-top: 2px;
      font-size: 11.5px;
      font-weight: 500;
      color: var(--sat-muted);
    }
    tr.sigue td {
      border-bottom-color: transparent;
    }
    tr.cont td {
      padding-top: 4px;
    }
    tr.sigue td {
      padding-bottom: 4px;
    }
    tr.nuevo:not(:nth-child(2)) td {
      border-top: 1px solid var(--sat-border);
    }
    @media (max-width: 760px) {
      tr.cont td.name {
        display: none !important;
      }
      tr.sigue {
        border-bottom: 1px dashed #e3e8f0 !important;
      }
    }
    .dots {
      white-space: nowrap;
    }
    .dot {
      display: inline-grid;
      place-items: center;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: var(--sat-bad-bg);
      color: var(--sat-bad);
      font-size: 11px;
      margin-right: 3px;
      font-weight: 700;
      border: 1px solid #f6c4c9;
    }
    .dot.done {
      background: var(--sat-ok-bg);
      color: var(--sat-ok);
      border-color: #bfe5cb;
    }
    td .tag + .tag {
      margin-left: 4px;
    }
    .go mat-icon {
      color: #9aa8bc;
    }
    tr:focus-visible {
      outline: 3px solid #93b4f5;
      outline-offset: -3px;
    }
    @media (max-width: 760px) {
      .go {
        display: none !important;
      }
    }
  `,
})
export class AlertsListPage implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  // filtros iniciales desde query params (enlaces del tablero)
  readonly fase = input<string>();
  readonly cursoQ = input<string | undefined>(undefined, { alias: 'curso' });
  readonly asignatura = input<string>();
  readonly estado = input<string>();
  readonly soloVencidas = input<string>();

  readonly items = signal<Alerta[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly cargando = signal(false);
  readonly cursos = signal<CursoInfo[]>([]);
  readonly asignaturas = signal<Asignatura[]>([]);
  readonly nivel = signal<Nivel | null>(null);
  readonly grado = signal<string | null>(null);
  readonly curso = signal<string | null>(null);
  readonly pl = new Plegables();
  f: {
    q: string;
    fase: number | null;
    asignatura: string | null;
    estado: string | null;
    soloVencidas: boolean;
  } = { q: '', fase: null, asignatura: null, estado: null, soloVencidas: false };

  private readonly porCodigo = computed(() => new Map(this.cursos().map((c) => [c.codigo, c])));
  readonly grupos = computed(() => agruparPorCurso(this.items(), (a) => a.curso, this.porCodigo()));
  readonly claves = computed(() => this.grupos().map((g) => g.codigo));
  /** Por alerta: si es la primera fila del alumno en su bloque, si le sigue otra del mismo alumno y cuántas tiene. */
  readonly meta = computed(() => {
    const m = new Map<string, { primero: boolean; sigue: boolean; n: number }>();
    for (const g of this.grupos()) {
      const cuenta = new Map<string, number>();
      for (const a of g.items) cuenta.set(a.studentId, (cuenta.get(a.studentId) ?? 0) + 1);
      g.items.forEach((a, i) =>
        m.set(a.id, {
          primero: i === 0 || g.items[i - 1].studentId !== a.studentId,
          sigue: i < g.items.length - 1 && g.items[i + 1].studentId === a.studentId,
          n: cuenta.get(a.studentId)!,
        }),
      );
    }
    return m;
  });

  ngOnInit() {
    this.f.fase = this.fase() ? Number(this.fase()) : null;
    this.f.asignatura = this.asignatura() ?? null;
    this.f.estado = this.estado() ?? null;
    this.f.soloVencidas = this.soloVencidas() === 'true';
    this.curso.set(this.cursoQ() ?? null);
    this.api.cursos().subscribe((c) => {
      this.cursos.set(c);
      // Si llega un curso desde el tablero, se ubica su nivel y grado en el filtro.
      const info = this.curso() ? c.find((x) => x.codigo === this.curso()) : undefined;
      if (info) {
        this.nivel.set(nivelDe(info));
        this.grado.set(info.grado);
      }
    });
    this.api.subjects().subscribe((s) => this.asignaturas.set(s));
    this.load(1);
  }

  private filtros() {
    return { ...this.f, nivel: this.nivel(), grado: this.grado(), curso: this.curso() };
  }
  load(p: number) {
    this.page.set(p);
    this.cargando.set(true);
    this.api.alerts({ ...this.filtros(), page: p, size: 50 }).subscribe({
      next: (r) => {
        this.items.set(r.items);
        this.total.set(r.total);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }
  hayFiltros() {
    const f = this.f;
    return !!(
      f.q ||
      f.fase ||
      this.nivel() ||
      this.curso() ||
      f.asignatura ||
      f.estado ||
      f.soloVencidas
    );
  }
  limpiar() {
    this.f = { q: '', fase: null, asignatura: null, estado: null, soloVencidas: false };
    this.nivel.set(null);
    this.grado.set(null);
    this.curso.set(null);
    this.load(1);
  }
  pg(e: PageEvent) {
    this.load(e.pageIndex + 1);
  }
  alumnosEn(items: Alerta[]) {
    return new Set(items.map((a) => a.studentId)).size;
  }
  keys(a: Alerta) {
    return Object.keys(a.resumenFases ?? {})
      .filter((k) => a.resumenFases![k].vigente)
      .sort((x, y) => (x === 'cierre' ? 1 : y === 'cierre' ? -1 : +x - +y));
  }
  open(a: Alerta) {
    this.router.navigate(['/alertas', a.id]);
  }
  excel() {
    this.api
      .alertsExcel(this.filtros())
      .subscribe((b) => downloadBlob(b, 'matriz_alerta_temprana.xlsx'));
  }
}
