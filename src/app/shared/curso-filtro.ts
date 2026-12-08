import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { CursoInfo, NIVELES, Nivel, gradoLabel, nivelDe, paraleloLabel } from './cursos';

/**
 * Filtro jerárquico Nivel → Curso → Paralelo (con especialidad en Bachillerato).
 * Los filtros adicionales de cada página se proyectan dentro de la misma fila.
 */
@Component({
  selector: 'app-curso-filtro',
  imports: [DecimalPipe, FormsModule, MatFormFieldModule, MatIconModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div class="niveles" role="tablist" aria-label="Nivel">
      <button
        type="button"
        role="tab"
        class="nv"
        [class.on]="!nivel()"
        [attr.aria-selected]="!nivel()"
        (click)="setNivel(null)"
      >
        <mat-icon>apps</mat-icon><span>Todos</span>
        @if (conteo()) {
          <b>{{ totalGeneral() | number }}</b>
        }
      </button>
      @for (n of niveles(); track n.id) {
        <button
          type="button"
          role="tab"
          class="nv"
          [class.on]="nivel() === n.id"
          [attr.aria-selected]="nivel() === n.id"
          (click)="setNivel(n.id)"
        >
          <mat-icon>{{ n.icon }}</mat-icon><span>{{ n.label }}</span>
          @if (conteo()) {
            <b>{{ n.alumnos | number }}</b>
          }
        </button>
      }
    </div>
    <div class="filters">
      <mat-form-field subscriptSizing="dynamic"
        ><mat-label>Curso</mat-label>
        <mat-select [ngModel]="grado()" (ngModelChange)="setGrado($event)" [disabled]="!nivel()">
          <mat-option [value]="null">Todos</mat-option>
          @for (g of grados(); track g.grado) {
            <mat-option [value]="g.grado"
              >{{ g.label }}
              @if (conteo()) {
                ({{ g.alumnos }})
              }
            </mat-option>
          }
        </mat-select>
        @if (!nivel()) {
          <mat-hint>Elija primero un nivel</mat-hint>
        }
      </mat-form-field>
      <mat-form-field class="par" subscriptSizing="dynamic"
        ><mat-label>{{ nivel() === 'BACH' ? 'Especialidad y paralelo' : 'Paralelo' }}</mat-label>
        <mat-select [ngModel]="curso()" (ngModelChange)="setCurso($event)" [disabled]="!grado()">
          <mat-option [value]="null">Todos</mat-option>
          @for (c of paralelos(); track c.codigo) {
            <mat-option [value]="c.codigo"
              >{{ par(c) }}
              @if (conteo()) {
                ({{ c.alumnos }})
              }
            </mat-option>
          }
        </mat-select>
      </mat-form-field>
      <ng-content />
    </div>`,
  styles: `
    :host {
      display: block;
    }
    .niveles {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .nv {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-radius: 12px;
      border: 1px solid var(--sat-border);
      background: #fff;
      font: inherit;
      font-size: 13.5px;
      font-weight: 600;
      color: var(--sat-text);
      cursor: pointer;
      transition: all 0.15s;
    }
    .nv mat-icon {
      font-size: 19px;
      width: 19px;
      height: 19px;
      color: var(--sat-muted);
    }
    .nv b {
      font-size: 12px;
      font-weight: 700;
      background: var(--sat-surface-2);
      color: var(--sat-muted);
      border-radius: 999px;
      padding: 1px 8px;
    }
    .nv:hover {
      border-color: var(--sat-blue);
    }
    .nv.on {
      background: var(--sat-navy);
      border-color: var(--sat-navy);
      color: #fff;
    }
    .nv.on mat-icon {
      color: #fff;
    }
    .nv.on b {
      background: rgba(255, 255, 255, 0.18);
      color: #fff;
    }
    .filters mat-form-field {
      min-width: 190px;
    }
    .filters .par {
      min-width: 270px;
    }
    @media (max-width: 760px) {
      .filters mat-form-field,
      .filters .par {
        min-width: 100%;
      }
    }
  `,
})
export class CursoFiltro {
  readonly cursos = input.required<CursoInfo[]>();
  /** Mostrar el número de alumnos en cada opción. */
  readonly conteo = input(true);
  readonly nivel = model<Nivel | null>(null);
  readonly grado = model<string | null>(null);
  readonly curso = model<string | null>(null);
  /** Se emite cuando el usuario cambia cualquiera de los tres niveles. */
  readonly cambio = output<void>();

  readonly totalGeneral = computed(() => this.cursos().reduce((s, c) => s + (c.alumnos ?? 0), 0));
  readonly niveles = computed(() =>
    NIVELES.map((n) => ({
      ...n,
      alumnos: this.cursos()
        .filter((c) => nivelDe(c) === n.id)
        .reduce((s, c) => s + (c.alumnos ?? 0), 0),
    })).filter((n) => n.alumnos > 0),
  );
  readonly grados = computed(() => {
    const m = new Map<string, { grado: string; label: string; alumnos: number }>();
    for (const c of this.cursos().filter((x) => nivelDe(x) === this.nivel())) {
      const g = m.get(c.grado) ?? { grado: c.grado, label: gradoLabel(c), alumnos: 0 };
      g.alumnos += c.alumnos ?? 0;
      m.set(c.grado, g);
    }
    return [...m.values()];
  });
  readonly paralelos = computed(() =>
    this.cursos().filter((c) => nivelDe(c) === this.nivel() && c.grado === this.grado()),
  );

  setNivel(n: Nivel | null) {
    this.nivel.set(n);
    this.grado.set(null);
    this.curso.set(null);
    this.cambio.emit();
  }
  setGrado(g: string | null) {
    this.grado.set(g);
    this.curso.set(null);
    this.cambio.emit();
  }
  setCurso(c: string | null) {
    this.curso.set(c);
    this.cambio.emit();
  }
  par(c: CursoInfo) {
    return paraleloLabel(c);
  }
}

/** Agrupa una lista ya ordenada por curso en bloques consecutivos. */
export interface GrupoCurso<T> {
  codigo: string;
  grupo: string;
  sub: string;
  n: number | null;
  items: T[];
}

export function agruparPorCurso<T>(
  items: T[],
  codigoDe: (x: T) => string,
  cursos: Map<string, CursoInfo>,
  fallback?: (x: T) => CursoInfo,
): GrupoCurso<T>[] {
  const out: GrupoCurso<T>[] = [];
  for (const it of items) {
    const codigo = codigoDe(it);
    let g = out[out.length - 1];
    if (!g || g.codigo !== codigo) {
      const info = cursos.get(codigo) ?? fallback?.(it);
      g = info
        ? {
            codigo,
            grupo: gradoLabel(info),
            sub: paraleloLabel(info),
            n: info.alumnos ?? null,
            items: [],
          }
        : { codigo, grupo: codigo, sub: '', n: null, items: [] };
      out.push(g);
    }
    g.items.push(it);
  }
  return out;
}

/** Estado de bloques contraídos, compartido por las páginas con grupos plegables. */
export class Plegables {
  private readonly cerrados = new Set<string>();
  version = 0;
  cerrado(k: string) {
    return this.cerrados.has(k);
  }
  toggle(k: string) {
    if (!this.cerrados.delete(k)) this.cerrados.add(k);
    this.version++;
  }
  todos(keys: string[]) {
    return keys.length > 0 && keys.every((k) => this.cerrados.has(k));
  }
  toggleTodos(keys: string[]) {
    const cerrar = !this.todos(keys);
    for (const k of keys) {
      if (cerrar) this.cerrados.add(k);
      else this.cerrados.delete(k);
    }
    this.version++;
  }
}
