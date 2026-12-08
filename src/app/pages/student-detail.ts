import { Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AnioService } from '../core/anio.service';
import { AuthService } from '../core/auth.service';
import { ApiService, openBlob } from '../core/api.service';
import { Alumno, Nota } from '../core/models';
import { EmptyState, EstadoPipe, FaseChip } from '../shared/ui';
import { cursoLabel } from '../shared/cursos';
import { EvolucionAlumno } from '../shared/evolucion';

@Component({
  selector: 'app-student-detail',
  imports: [
    MatButtonModule,
    MatIconModule,
    RouterLink,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    FaseChip,
    EstadoPipe,
    EmptyState,
    EvolucionAlumno,
  ],
  template: ` @if (s(); as s) {
      <a class="back-link" routerLink="/alumnos"><mat-icon>arrow_back</mat-icon> Alumnos</a>
      <section class="panel hero">
        <span class="avatar">{{ ini(s.nombreCompleto) }}</span>
        <div class="info">
          <h1>
            {{ s.nombreCompleto }}
            @if (s.estado === 'RETIRADO') {
              <span class="tag warn">Retirado</span>
            }
          </h1>
          <div class="sub">
            <span [title]="s.curso.nombre"><mat-icon>school</mat-icon>{{ curso(s) }}</span>
            <span><mat-icon>badge</mat-icon>{{ s.cedula }}</span>
            @if (s.email) {
              <span><mat-icon>mail</mat-icon>{{ s.email }}</span>
            }
            <span><mat-icon>event</mat-icon>Año lectivo {{ s.anioLectivo }}</span>
          </div>
        </div>
        @if (auth.isAdmin() && !cerrado()) {
          @if (s.estado === 'RETIRADO') {
            <button mat-stroked-button (click)="estado('ACTIVO')">
              <mat-icon>person_add</mat-icon> Reactivar
            </button>
          } @else {
            <button mat-stroked-button (click)="retirando.set(!retirando())">
              <mat-icon>person_remove</mat-icon> Marcar retirado
            </button>
          }
        }
        <button mat-flat-button (click)="pdf()">
          <mat-icon>picture_as_pdf</mat-icon> Reporte PDF
        </button>
      </section>
      @if (s.estado === 'RETIRADO') {
        <div class="banner warn">
          <mat-icon>person_off</mat-icon>
          <div>
            Alumno retirado el {{ s.retiro?.fecha }}
            @if (s.retiro?.motivo) {
              · {{ s.retiro!.motivo }}
            }
            . Sus notas, alertas y tareas confirmadas se conservan como historial.
          </div>
        </div>
      }
      @if (s.anioLectivo && s.anioLectivo !== anio.seleccionado()) {
        <div class="banner info">
          <mat-icon>info</mat-icon>
          <div>
            Esta ficha corresponde al año lectivo <b>{{ s.anioLectivo }}</b>; en la barra superior
            tiene seleccionado {{ anio.seleccionado() }}.
          </div>
        </div>
      }
      @if (retirando()) {
        <section class="panel retiro">
          <b>Marcar como retirado</b>
          <p class="muted">
            El alumno no se borra: se conservan sus notas, alertas y tareas. Se puede reactivar
            mientras el año esté abierto.
          </p>
          <div class="row">
            <mat-form-field subscriptSizing="dynamic" class="grow"
              ><mat-label>Motivo (opcional)</mat-label><input matInput [(ngModel)]="motivo"
            /></mat-form-field>
            <button mat-flat-button (click)="estado('RETIRADO')">Confirmar retiro</button>
            <button mat-button (click)="retirando.set(false)">Cancelar</button>
          </div>
        </section>
      }

      <div class="cols">
        <section class="panel">
          <h2 class="panel-title"><mat-icon>crisis_alert</mat-icon> Alertas por asignatura</h2>
          @for (a of conFase(); track a.id) {
            <a class="al" [routerLink]="['/alertas', a.id]">
              <app-fase [fase]="a.fase" />
              <div class="t">
                <b>{{ a.asignatura }}</b>
                <small
                  >{{ a.totalBajos }} insumo(s) &lt; 7
                  @if (a.excluidos) {
                    · {{ a.excluidos }} excluido(s) por evidencia
                  }
                </small>
              </div>
              <span
                class="tag"
                [class.ok]="a.estado === 'AL_DIA'"
                [class.warn]="a.estado === 'PENDIENTE'"
                >{{ a.estado | estado }}</span
              >
              <mat-icon class="go">chevron_right</mat-icon>
            </a>
          } @empty {
            <app-empty
              icon="sentiment_satisfied"
              titulo="Sin alertas"
              texto="Este estudiante no tiene insumos menores a 7 que cuenten para fase."
            />
          }
        </section>

        <section class="panel">
          <h2 class="panel-title"><mat-icon>family_restroom</mat-icon> Representantes</h2>
          @for (r of s.representantes; track r.cedula) {
            <div class="rep">
              <b>{{ r.nombres }} {{ r.apellidos }}</b>
              @if (r.representanteLegal) {
                <span class="tag info">Representante legal</span>
              }
              @if (r.telefonos.length) {
                <div class="muted"><mat-icon>call</mat-icon>{{ r.telefonos.join(', ') }}</div>
              }
              @if (r.email) {
                <div class="muted"><mat-icon>mail</mat-icon>{{ r.email }}</div>
              }
            </div>
          } @empty {
            <p class="muted">Sin datos de representantes.</p>
          }
        </section>
      </div>

      <div class="vista">
        <h2>Notas</h2>
        <div class="seg" role="tablist" aria-label="Vista de notas">
          <button
            type="button"
            role="tab"
            [class.on]="vista() === 'evolucion'"
            [attr.aria-selected]="vista() === 'evolucion'"
            (click)="vista.set('evolucion')"
          >
            <mat-icon>insights</mat-icon> Evolución
          </button>
          <button
            type="button"
            role="tab"
            [class.on]="vista() === 'detalle'"
            [attr.aria-selected]="vista() === 'detalle'"
            (click)="vista.set('detalle')"
          >
            <mat-icon>table_rows</mat-icon> Insumos por aporte
          </button>
        </div>
      </div>
      @if (vista() === 'evolucion') {
        <app-evolucion [studentId]="id()" />
      } @else {
        @for (g of porAsignatura(); track g.asignatura) {
          <div class="table-wrap notas">
            <div class="asig">{{ g.asignatura }}</div>
            <table class="data-table center compact">
              <tr>
                <th>Aporte</th>
                <th>Nota</th>
                @for (i of cols; track i) {
                  <th>In{{ i }}</th>
                }
                <th>RP</th>
                <th>Docente</th>
              </tr>
              @for (n of g.notas; track n.id) {
                <tr>
                  <td>
                    <b>{{ n.aporte }}</b>
                  </td>
                  <td>{{ n.nota }}</td>
                  @for (i of cols; track i) {
                    <td [class.low]="v(n, i) !== null && v(n, i)! < 7">{{ v(n, i) }}</td>
                  }
                  <td class="muted">{{ n.rp }}</td>
                  <td class="muted doc">{{ n.profesor }}</td>
                </tr>
              }
            </table>
          </div>
        } @empty {
          <div class="panel"><app-empty icon="description" titulo="Sin notas cargadas" /></div>
        }
      }
    } @else {
      <div class="panel"><p class="muted">Cargando ficha…</p></div>
    }`,
  styles: `
    .hero {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    h1 .tag {
      vertical-align: middle;
      margin-left: 6px;
      font-size: 12px;
    }
    .banner {
      margin-bottom: 16px;
    }
    .retiro {
      margin-bottom: 16px;
    }
    .retiro p {
      margin: 4px 0 10px;
    }
    .row {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
    }
    .grow {
      flex: 1;
      min-width: 220px;
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      border-radius: 18px;
      background: linear-gradient(135deg, var(--sat-navy-2), var(--sat-blue));
      color: #fff;
      font-weight: 800;
      font-size: 19px;
    }
    .info {
      flex: 1;
      min-width: 220px;
    }
    h1 {
      margin: 0;
      font-size: 21px;
      font-weight: 800;
    }
    .sub {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      color: var(--sat-muted);
      font-size: 13px;
      margin-top: 4px;
    }
    .sub span,
    .rep .muted {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .sub mat-icon,
    .rep mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }
    .cols {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 16px;
    }
    .al {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 6px;
      border-bottom: 1px solid #eef1f6;
      text-decoration: none;
      color: inherit;
      border-radius: 8px;
    }
    .al:last-child {
      border-bottom: 0;
    }
    .al:hover {
      background: var(--sat-surface-2);
    }
    .al .t {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .al small {
      color: var(--sat-muted);
      font-size: 12px;
    }
    .go {
      color: #9aa8bc;
    }
    .rep {
      padding: 10px 0;
      border-bottom: 1px solid #eef1f6;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .rep:last-child {
      border-bottom: 0;
    }
    .rep .tag {
      align-self: flex-start;
      margin-top: 2px;
    }
    .notas {
      margin-bottom: 12px;
    }
    .asig {
      padding: 10px 14px;
      font-weight: 700;
      border-bottom: 1px solid var(--sat-border);
      background: #fff;
    }
    .doc {
      text-align: left !important;
      font-size: 12px;
    }
    .vista {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin: 22px 0 12px;
    }
    .vista h2 {
      margin: 0;
      font-size: 18px;
      font-weight: 800;
    }
    .seg {
      display: inline-flex;
      background: #e9eef6;
      border-radius: 12px;
      padding: 3px;
      gap: 2px;
    }
    .seg button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 0;
      background: none;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      padding: 7px 14px;
      border-radius: 9px;
      cursor: pointer;
      color: var(--sat-muted);
    }
    .seg button mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .seg button.on {
      background: #fff;
      color: var(--sat-navy);
      box-shadow: 0 1px 3px rgba(13, 59, 102, 0.15);
    }
    @media (max-width: 900px) {
      .cols {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class StudentDetailPage {
  private api = inject(ApiService);
  readonly id = input.required<string>();
  readonly s = signal<Alumno | null>(null);
  readonly cols = [1, 2, 3, 4, 5, 6, 7];
  readonly vista = signal<'evolucion' | 'detalle'>('evolucion');
  readonly conFase = computed(() => (this.s()?.alertas ?? []).filter((a) => a.fase > 0));
  readonly porAsignatura = computed(() => {
    const m = new Map<string, Nota[]>();
    for (const n of this.s()?.notas ?? [])
      m.set(n.asignatura ?? '', [...(m.get(n.asignatura ?? '') ?? []), n]);
    return [...m.entries()].map(([asignatura, notas]) => ({ asignatura, notas }));
  });
  readonly auth = inject(AuthService);
  readonly anio = inject(AnioService);
  readonly retirando = signal(false);
  readonly cerrado = computed(
    () => this.anio.anios().find((a) => a.codigo === this.s()?.anioLectivo)?.estado === 'CERRADO',
  );
  motivo = '';
  ngOnInit() {
    this.api.student(this.id()).subscribe((s) => this.s.set(s));
  }
  estado(e: 'ACTIVO' | 'RETIRADO') {
    this.api.setStudentStatus(this.id(), e, this.motivo).subscribe((r) => {
      this.s.update((s) => (s ? { ...s, estado: r.estado, retiro: r.retiro } : s));
      this.retirando.set(false);
      this.motivo = '';
    });
  }
  v(n: Nota, i: number) {
    return n.insumos.find((x) => x.n === i)?.valor ?? null;
  }
  ini(n: string) {
    const p = n.replace(',', ' ').trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p[2]?.[0] ?? p[1]?.[0] ?? '')).toUpperCase();
  }
  curso(s: Alumno) {
    return cursoLabel(s.curso);
  }
  pdf() {
    this.api.studentPdf(this.id()).subscribe((b) => openBlob(b));
  }
}
