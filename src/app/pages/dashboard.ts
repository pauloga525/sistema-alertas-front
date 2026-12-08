import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Dashboard } from '../core/models';
import { EmptyState, FASE_INFO, FaseChip, HelpTip } from '../shared/ui';

@Component({
  selector: 'app-dashboard',
  imports: [
    DecimalPipe,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    RouterLink,
    FaseChip,
    HelpTip,
    EmptyState,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div class="page-head">
      <div class="titles">
        <h1>{{ saludo() }}, {{ nombre() }} 👋</h1>
        <p>
          Resumen del año lectivo {{ d()?.anioLectivo ?? '' }} · {{ d()?.cargas ?? 0 }} plantillas
          de notas procesadas
        </p>
      </div>
      <div class="actions">
        @if (auth.isOperator()) {
          <a mat-flat-button routerLink="/cargar"><mat-icon>upload_file</mat-icon> Cargar notas</a>
        }
        <a mat-stroked-button routerLink="/alertas"
          ><mat-icon>crisis_alert</mat-icon> Ver alertas</a
        >
      </div>
    </div>

    <app-help key="dashboard" titulo="¿Cómo leer este tablero?">
      <p>
        Cada <b>insumo menor a 7</b> sube al estudiante una fase en esa asignatura (la RP no
        cuenta). Las tarjetas muestran <b>qué requiere su atención hoy</b>; haga clic en cualquiera
        para ver la lista filtrada. ¿Primera vez? Revise la <a routerLink="/guia">guía de fases</a>.
      </p>
    </app-help>

    @if (d(); as d) {
      <div class="kpis">
        <a class="kpi" routerLink="/alumnos">
          <span class="ic blue"><mat-icon>groups</mat-icon></span>
          <span class="n">{{ d.alumnosConAlerta | number }}</span>
          <span class="l">alumnos con alerta</span>
          <span class="bar"><i [style.width.%]="pctAlumnos()"></i></span>
          <small>{{ pctAlumnos() | number: '1.0-0' }}% de {{ d.alumnos | number }} alumnos</small>
        </a>
        <a class="kpi" routerLink="/alertas" [queryParams]="{ estado: 'PENDIENTE' }">
          <span class="ic amber"><mat-icon>pending_actions</mat-icon></span>
          <span class="n">{{ d.porEstado['PENDIENTE'] || 0 | number }}</span>
          <span class="l">alertas con acciones pendientes</span>
          <small>Acciones de fase aún sin confirmar</small>
        </a>
        <a
          class="kpi"
          [class.alarm]="d.conFasesVencidas > 0"
          routerLink="/alertas"
          [queryParams]="{ soloVencidas: true }"
        >
          <span class="ic orange"><mat-icon>schedule</mat-icon></span>
          <span class="n">{{ d.conFasesVencidas | number }}</span>
          <span class="l">con fases vencidas</span>
          <small>Superaron el plazo sin completarse</small>
        </a>
        <a
          class="kpi"
          [class.alarm]="d.conInobservancia > 0"
          routerLink="/alertas"
          [queryParams]="{ soloVencidas: true }"
        >
          <span class="ic red"><mat-icon>gpp_maybe</mat-icon></span>
          <span class="n">{{ d.conInobservancia | number }}</span>
          <span class="l">con inobservancia</span>
          <small>Avanzaron sin cumplir la fase previa</small>
        </a>
      </div>

      <div class="grid">
        <section class="panel fases">
          <h2 class="panel-title"><mat-icon>stairs</mat-icon> Alertas por fase</h2>
          @for (f of fases; track f) {
            <a
              class="frow"
              routerLink="/alertas"
              [queryParams]="{ fase: f }"
              [matTooltip]="info(f)"
              matTooltipPosition="above"
            >
              <app-fase [fase]="f" />
              <span class="fbar"
                ><i
                  [style.width.%]="pct(d.porFase[f] || 0)"
                  [style.background]="'var(--fase-' + f + ')'"
                ></i
              ></span>
              <b>{{ d.porFase[f] || 0 | number }}</b>
            </a>
          }
          <p class="muted foot">Pase el cursor sobre una fase para recordar qué implica.</p>
        </section>

        <section class="panel">
          <h2 class="panel-title"><mat-icon>school</mat-icon> Cursos con más alertas</h2>
          @for (c of d.porCurso; track c.curso; let i = $index) {
            <a class="rank" routerLink="/alertas" [queryParams]="{ curso: c.curso }">
              <span class="pos">{{ i + 1 }}</span><span class="name">{{ c.curso }}</span>
              <span class="cnt">{{ c.alertas }}</span><app-fase [fase]="c.faseMax" />
            </a>
          } @empty {
            <app-empty icon="celebration" titulo="Sin alertas registradas" />
          }
        </section>

        <section class="panel">
          <h2 class="panel-title"><mat-icon>menu_book</mat-icon> Asignaturas con más alertas</h2>
          @for (a of d.porAsignatura; track a.asignatura; let i = $index) {
            <a class="rank" routerLink="/alertas" [queryParams]="{ asignatura: a.asignatura }">
              <span class="pos">{{ i + 1 }}</span><span class="name">{{ a.asignatura }}</span
              ><span class="cnt">{{ a.alertas }}</span>
            </a>
          } @empty {
            <app-empty icon="celebration" titulo="Sin alertas registradas" />
          }
        </section>
      </div>
    } @else {
      <div class="kpis">
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <div class="kpi sk"></div>
        }
      </div>
    }`,
  styles: `
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }
    .kpi {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 18px;
      border-radius: 16px;
      background: #fff;
      border: 1px solid var(--sat-border);
      color: var(--sat-text);
      text-decoration: none;
      box-shadow: var(--sat-shadow);
      transition:
        transform 0.15s,
        box-shadow 0.15s;
    }
    .kpi:hover {
      transform: translateY(-2px);
      box-shadow: var(--sat-shadow-lg);
    }
    .kpi.alarm {
      border-color: #f6c4c9;
      background: linear-gradient(180deg, #fff, #fff6f6);
    }
    .ic {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      margin-bottom: 8px;
    }
    .ic.blue {
      background: var(--sat-info-bg);
      color: var(--sat-info);
    }
    .ic.amber {
      background: #fff4cc;
      color: #9a6700;
    }
    .ic.violet {
      background: var(--sat-violet-bg);
      color: var(--sat-violet);
    }
    .ic.orange {
      background: #ffe8d6;
      color: #b54708;
    }
    .ic.red {
      background: var(--sat-bad-bg);
      color: var(--sat-bad);
    }
    .n {
      font-size: 30px;
      font-weight: 800;
      line-height: 1.1;
      letter-spacing: -0.02em;
    }
    .l {
      font-weight: 600;
      font-size: 13.5px;
    }
    .kpi small {
      color: var(--sat-muted);
      font-size: 12px;
      margin-top: 4px;
    }
    .kpi .bar {
      height: 6px;
      background: #eef1f6;
      border-radius: 6px;
      overflow: hidden;
      margin-top: 8px;
    }
    .kpi .bar i {
      display: block;
      height: 100%;
      background: var(--sat-blue);
      border-radius: 6px;
    }
    .kpi.sk {
      height: 150px;
      background: linear-gradient(90deg, #eef2f7, #f7f9fc, #eef2f7);
      background-size: 200% 100%;
      animation: sh 1.2s infinite;
    }
    @keyframes sh {
      to {
        background-position: -200% 0;
      }
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
      gap: 16px;
    }
    .frow {
      display: grid;
      grid-template-columns: 86px 1fr 48px;
      align-items: center;
      gap: 12px;
      padding: 7px 6px;
      border-radius: 10px;
      text-decoration: none;
      color: inherit;
    }
    .frow:hover {
      background: var(--sat-surface-2);
    }
    .frow b {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .fbar {
      height: 12px;
      background: #eef1f6;
      border-radius: 8px;
      overflow: hidden;
    }
    .fbar i {
      display: block;
      height: 100%;
      border-radius: 8px;
      min-width: 2px;
    }
    .foot {
      margin: 10px 0 0;
    }
    .rank {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 9px 6px;
      border-bottom: 1px solid #eef1f6;
      text-decoration: none;
      color: inherit;
      font-size: 13.5px;
    }
    .rank:last-child {
      border-bottom: 0;
    }
    .rank:hover {
      background: var(--sat-surface-2);
    }
    .pos {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: 8px;
      background: #eef1f6;
      font-size: 11.5px;
      font-weight: 800;
      color: var(--sat-muted);
    }
    .name {
      flex: 1;
      font-weight: 600;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cnt {
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class DashboardPage implements OnInit {
  private api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly d = signal<Dashboard | null>(null);
  readonly fases = ['1', '2', '3', '4', '5', '6'];
  private max = computed(() => Math.max(1, ...Object.values(this.d()?.porFase ?? {})));
  readonly pctAlumnos = computed(() => {
    const d = this.d();
    return d && d.alumnos ? (d.alumnosConAlerta / d.alumnos) * 100 : 0;
  });
  readonly nombre = computed(() => (this.auth.user()?.nombre || '').split(' ')[0] || 'bienvenido');
  readonly saludo = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  });
  pct(n: number) {
    return (n / this.max()) * 100;
  }
  info(f: string) {
    const i = FASE_INFO[f];
    return `${i.titulo}: ${i.resumen}`;
  }
  ngOnInit() {
    this.api.dashboard().subscribe((d) => this.d.set(d));
  }
}
