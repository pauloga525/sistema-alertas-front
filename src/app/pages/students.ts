import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { AnioService } from '../core/anio.service';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Alumno } from '../core/models';
import { CursoInfo, Nivel } from '../shared/cursos';
import { CursoFiltro, Plegables, agruparPorCurso } from '../shared/curso-filtro';
import { EmptyState } from '../shared/ui';

@Component({
  selector: 'app-students',
  imports: [
    DecimalPipe,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    CursoFiltro,
    EmptyState,
  ],
  template: ` <div class="page-head">
      <div class="titles">
        <h1>Alumnos</h1>
        <p>
          {{ total() | number }} estudiantes en {{ anio.seleccionado() }}
          @if (retirados()) {
            ({{ retirados() | number }} retirados)
          }
          · organizados por nivel, curso y paralelo. Abra una ficha para ver notas, alertas y
          representantes.
        </p>
      </div>
    </div>

    <app-curso-filtro
      [cursos]="cursos()"
      [(nivel)]="nivel"
      [(grado)]="grado"
      [(curso)]="curso"
      (cambio)="load(1)"
    >
      <mat-form-field class="grow" subscriptSizing="dynamic"
        ><mat-label>Nombre o cédula</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input
          matInput
          [(ngModel)]="q"
          (keyup.enter)="load(1)"
          placeholder="Escriba y presione Enter"
      /></mat-form-field>
      <mat-form-field class="est" subscriptSizing="dynamic"
        ><mat-label>Estado</mat-label>
        <mat-select [(ngModel)]="estado" (selectionChange)="load(1)">
          <mat-option value="">Todos</mat-option><mat-option value="ACTIVO">Activos</mat-option
          ><mat-option value="RETIRADO">Retirados</mat-option>
        </mat-select></mat-form-field
      >
      @if (nivel() || q || estado) {
        <button mat-button (click)="limpiar()"><mat-icon>filter_alt_off</mat-icon> Limpiar</button>
      }
    </app-curso-filtro>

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
          <span class="tag info">{{ g.n ?? g.items.length }} alumnos</span>
          @if (g.n !== null && g.n !== g.items.length) {
            <span class="tag">{{ g.items.length }} en esta página</span>
          }
        </button>
        @if (!pl.cerrado(g.codigo)) {
          <div class="table-wrap">
            <table class="data-table clickable stack">
              <tr>
                <th>Alumno</th>
                <th>Cédula</th>
                <th>Correo</th>
                <th></th>
              </tr>
              @for (a of g.items; track a.id) {
                <tr
                  (click)="open(a)"
                  (keyup.enter)="open(a)"
                  tabindex="0"
                  [class.ret]="a.estado === 'RETIRADO'"
                >
                  <td data-label="Alumno" class="name">
                    <span class="av">{{ ini(a.nombreCompleto) }}</span>{{ a.nombreCompleto }}
                    @if (a.estado === 'RETIRADO') {
                      <span class="tag warn" [title]="a.retiro?.motivo ?? ''">Retirado</span>
                    }
                  </td>
                  <td data-label="Cédula">{{ a.cedula }}</td>
                  <td data-label="Correo" class="muted">{{ a.email }}</td>
                  <td data-label="" class="go"><mat-icon>chevron_right</mat-icon></td>
                </tr>
              }
            </table>
          </div>
        }
      </section>
    } @empty {
      <div class="panel">
        <app-empty
          icon="person_search"
          titulo="Sin resultados"
          texto="Revise el nombre o cambie el nivel, curso o paralelo."
        />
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
    .name .tag {
      margin-left: 8px;
    }
    .ret td {
      color: var(--sat-muted);
    }
    .est {
      width: 150px;
    }
    .av {
      display: inline-grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 9px;
      background: var(--sat-info-bg);
      color: var(--sat-info);
      font-size: 11px;
      font-weight: 800;
      margin-right: 10px;
      vertical-align: middle;
    }
    .go mat-icon {
      color: #9aa8bc;
    }
    @media (max-width: 760px) {
      .av,
      .go {
        display: none !important;
      }
    }
  `,
})
export class StudentsPage implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  readonly items = signal<Alumno[]>([]);
  readonly total = signal(0);
  readonly retirados = signal(0);
  readonly anio = inject(AnioService);
  estado = '';
  readonly page = signal(1);
  readonly cursos = signal<CursoInfo[]>([]);
  readonly nivel = signal<Nivel | null>(null);
  readonly grado = signal<string | null>(null);
  readonly curso = signal<string | null>(null);
  readonly pl = new Plegables();
  q = '';

  private readonly porCodigo = computed(() => new Map(this.cursos().map((c) => [c.codigo, c])));
  readonly grupos = computed(() =>
    agruparPorCurso(
      this.items(),
      (a) => a.curso.codigo,
      this.porCodigo(),
      (a) => a.curso,
    ),
  );
  readonly claves = computed(() => this.grupos().map((g) => g.codigo));

  ngOnInit() {
    this.api.cursos().subscribe((c) => this.cursos.set(c));
    this.load(1);
  }
  load(page: number) {
    this.page.set(page);
    this.api
      .students({
        q: this.q,
        estado: this.estado,
        nivel: this.nivel(),
        grado: this.grado(),
        curso: this.curso(),
        page,
        size: 50,
      })
      .subscribe((r) => {
        this.items.set(r.items);
        this.total.set(r.total);
        this.retirados.set(r.retirados ?? 0);
      });
  }
  limpiar() {
    this.q = '';
    this.estado = '';
    this.nivel.set(null);
    this.grado.set(null);
    this.curso.set(null);
    this.load(1);
  }
  pg(e: PageEvent) {
    this.load(e.pageIndex + 1);
  }
  open(s: Alumno) {
    this.router.navigate(['/alumnos', s.id]);
  }
  ini(n: string) {
    const p = n.replace(',', ' ').trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p[2]?.[0] ?? p[1]?.[0] ?? '')).toUpperCase();
  }
}
