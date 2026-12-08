import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ApiService, downloadBlob } from '../core/api.service';
import { EmptyState } from '../shared/ui';
import { ComparativoCursos } from '../shared/comparativo';

interface Riesgo {
  studentId: string;
  curso: string;
  alumno: string;
  n: number;
  asignaturas: { asignatura: string; promedio: number }[];
}

@Component({
  selector: 'app-reports',
  imports: [MatButtonModule, MatIconModule, RouterLink, EmptyState, ComparativoCursos],
  template: ` <div class="page-head">
      <div class="titles">
        <h1>Reportes</h1>
        <p>
          Descargue la matriz de seguimiento, compare aportes y trimestres o revise a los
          estudiantes en riesgo múltiple.
        </p>
      </div>
    </div>
    <div class="grid-auto">
      <section class="panel rep">
        <span class="ic green"><mat-icon>table_view</mat-icon></span>
        <h2>Matriz de seguimiento</h2>
        <p>
          Todas las alertas del año con insumos &lt; 7, fase, estado y el checklist de cada fase
          (responsable, anexo, fecha y confirmación).
        </p>
        <div class="acts">
          <button mat-flat-button [disabled]="bajando()" (click)="excel()">
            <mat-icon>download</mat-icon> {{ bajando() ? 'Generando…' : 'Descargar Excel' }}
          </button>
          <a mat-button routerLink="/alertas">Filtrar antes de exportar</a>
        </div>
      </section>
      <section class="panel rep">
        <span class="ic red"><mat-icon>picture_as_pdf</mat-icon></span>
        <h2>Reporte individual</h2>
        <p>
          Desde la ficha de cada alumno: notas, insumos bajos con evidencia y decisión, y el estado
          de cada fase.
        </p>
        <div class="acts">
          <a mat-stroked-button routerLink="/alumnos"><mat-icon>groups</mat-icon> Ir a alumnos</a>
        </div>
      </section>
    </div>

    <div class="page-head sub">
      <div class="titles">
        <h1>Comparativo por aporte y trimestre</h1>
        <p>
          Compare el rendimiento de un nivel, curso o paralelo entre aportes y trimestres,
          asignatura por asignatura.
        </p>
      </div>
    </div>
    <section class="panel"><app-comparativo /></section>

    <div class="page-head sub">
      <div class="titles">
        <h1>
          Riesgo múltiple <span class="tag violet">{{ riesgo().length }}</span>
        </h1>
        <p>
          Promedio menor a 7 en dos o más asignaturas: base para la intervención de oficio del DECE
          y la Junta de Grado/Curso.
        </p>
      </div>
    </div>
    <div class="table-wrap">
      <table class="data-table stack">
        <tr>
          <th>Curso</th>
          <th>Alumno</th>
          <th>Asignaturas</th>
          <th>Detalle</th>
        </tr>
        @for (r of riesgo(); track r.studentId) {
          <tr>
            <td data-label="Curso">
              <span class="tag">{{ r.curso }}</span>
            </td>
            <td data-label="Alumno">
              <a [routerLink]="['/alumnos', r.studentId]"
                ><b>{{ r.alumno }}</b></a
              >
            </td>
            <td data-label="Asignaturas">
              <span class="tag bad">{{ r.n }}</span>
            </td>
            <td data-label="Detalle" class="det">
              @for (a of r.asignaturas; track a.asignatura) {
                <span class="chip"
                  >{{ a.asignatura }} <b>{{ a.promedio }}</b></span
                >
              }
            </td>
          </tr>
        } @empty {
          <tr>
            <td colspan="4" class="empty">
              <app-empty icon="verified" titulo="Ningún alumno en riesgo múltiple" />
            </td>
          </tr>
        }
      </table>
    </div>`,
  styles: `
    .rep {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .rep h2 {
      margin: 6px 0 0;
      font-size: 17px;
      font-weight: 800;
    }
    .rep p {
      margin: 0;
      color: var(--sat-muted);
      font-size: 13.5px;
      line-height: 1.5;
      flex: 1;
    }
    .ic {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
    }
    .ic.green {
      background: var(--sat-ok-bg);
      color: var(--sat-ok);
    }
    .ic.red {
      background: var(--sat-bad-bg);
      color: var(--sat-bad);
    }
    .acts {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 10px;
    }
    .sub {
      margin-top: 28px;
    }
    .sub h1 {
      font-size: 19px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .det {
      white-space: normal;
    }
    .chip {
      display: inline-block;
      background: var(--sat-bad-bg);
      color: #8e0f19;
      border-radius: 999px;
      padding: 3px 10px;
      margin: 2px;
      font-size: 12px;
    }
    @media (max-width: 760px) {
      .det {
        flex-wrap: wrap;
        justify-content: flex-end;
      }
    }
  `,
})
export class ReportsPage implements OnInit {
  private api = inject(ApiService);
  readonly riesgo = signal<Riesgo[]>([]);
  readonly bajando = signal(false);
  ngOnInit() {
    this.api.riesgoMultiple().subscribe((r) => this.riesgo.set(r));
  }
  excel() {
    this.bajando.set(true);
    this.api.alertsExcel({}).subscribe({
      next: (b) => {
        downloadBlob(b, 'matriz_alerta_temprana.xlsx');
        this.bajando.set(false);
      },
      error: () => this.bajando.set(false),
    });
  }
}
