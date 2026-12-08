import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { FASE_INFO, FaseChip } from '../shared/ui';

interface ItemRegla {
  key: string;
  actor: string;
  descripcion: string;
  anexo: string;
  obligatorio: boolean;
}
type Reglas = Record<'ANUAL' | 'MEDIO_ANIO', Record<string, ItemRegla[]>>;

/** Guía educativa de la Alerta Temprana de Bajos Resultados (ATBR). El checklist se lee del servidor. */
@Component({
  selector: 'app-guide',
  imports: [MatButtonModule, MatButtonToggleModule, MatIconModule, RouterLink, FaseChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <section class="hero">
      <div class="hero-text">
        <span class="kicker"><mat-icon>school</mat-icon> Guía de uso</span>
        <h1>Alerta Temprana de Bajos Resultados</h1>
        <p>
          Cada <b>insumo con nota menor a 7</b> hace avanzar al estudiante una fase en esa
          asignatura. Cada fase pide acciones concretas a docentes, DECE, Vicerrectorado y
          Rectorado. Este sistema calcula las fases y le ayuda a
          <b>registrar que cada acción se cumplió</b>.
        </p>
      </div>
      <div class="hero-ex" aria-label="Ejemplo de cálculo de fase">
        <small>Ejemplo · Matemática</small>
        <div class="ex-row">
          <span>Aporte 1</span>
          @for (v of ej1; track $index) {
            <i [class.bad]="v < 7">{{ v }}</i>
          }
        </div>
        <div class="ex-row">
          <span>Aporte 2</span>
          @for (v of ej2; track $index) {
            <i [class.bad]="v < 7">{{ v }}</i>
          }
        </div>
        <div class="ex-res">2 insumos &lt; 7 en el año → <app-fase [fase]="2" /></div>
      </div>
    </section>

    <h2 class="sec">El proceso en 4 pasos</h2>
    <ol class="steps">
      <li>
        <span class="n">1</span><mat-icon>upload_file</mat-icon><b>Cargar notas</b>
        <p>
          Suba el PDF que exporta la plataforma. El sistema reconoce alumnos, asignaturas e insumos.
        </p>
      </li>
      <li>
        <span class="n">2</span><mat-icon>fact_check</mat-icon><b>Revisar evidencias</b>
        <p>
          Si un insumo bajo no es académico (p. ej. “usó esfero negro”), márquelo como
          <i>No cuenta</i>.
        </p>
      </li>
      <li>
        <span class="n">3</span><mat-icon>checklist</mat-icon><b>Confirmar acciones</b>
        <p>
          En cada alerta, marque las acciones de la fase como Cumplida, No cumplida, No realizado o
          No aplica, con su anexo.
        </p>
      </li>
      <li>
        <span class="n">4</span><mat-icon>insights</mat-icon><b>Dar seguimiento</b>
        <p>Use el tablero y los reportes para ver pendientes, fases vencidas e inobservancias.</p>
      </li>
    </ol>

    <div class="rules grid-auto">
      <div class="rule ok">
        <mat-icon>check_circle</mat-icon>
        <div>
          <b>Cuenta para fase</b>
          <p>
            Insumos In1…In7 con nota menor a 7,00, acumulados en el año lectivo y por asignatura.
          </p>
        </div>
      </div>
      <div class="rule no">
        <mat-icon>block</mat-icon>
        <div>
          <b>No cuenta</b>
          <p>
            La nota de RP (recuperación pedagógica) y los insumos cuya evidencia se decidió como no
            académica.
          </p>
        </div>
      </div>
      <div class="rule info">
        <mat-icon>psychology</mat-icon>
        <div>
          <b>La decisión es humana</b>
          <p>
            El modelo local solo sugiere. Quien valida decide Sí / No y el sistema aprende de esas
            decisiones.
          </p>
        </div>
      </div>
    </div>

    <div class="sec-head">
      <h2 class="sec">Las fases y sus acciones</h2>
      <mat-button-toggle-group
        [value]="tipo()"
        (change)="tipo.set($event.value)"
        aria-label="Tipo de asignatura"
      >
        <mat-button-toggle value="ANUAL">Asignatura anual (6 fases)</mat-button-toggle>
        <mat-button-toggle value="MEDIO_ANIO">Medio año (5 fases)</mat-button-toggle>
      </mat-button-toggle-group>
    </div>
    <p class="muted">
      Haga clic en una fase para ver qué debe confirmarse. Los ítems
      <span class="tag">condicional</span> solo aplican si ocurre la situación descrita.
    </p>

    <div class="timeline" role="tablist">
      @for (k of fases(); track k) {
        <button
          role="tab"
          class="tl"
          [class.sel]="sel() === k"
          [attr.aria-selected]="sel() === k"
          (click)="sel.set(k)"
        >
          <span
            class="bubble"
            [style.background]="'var(--fase-' + k + ')'"
            [class.dark]="+k >= 5"
            >{{ k }}</span
          >
          <b>{{ info(k).titulo }}</b><small>{{ k }}.º insumo &lt; 7</small>
        </button>
      }
    </div>

    @if (sel(); as k) {
      <div class="panel phase">
        <div class="phase-head">
          <app-fase [fase]="+k" />
          <div>
            <b>{{ info(k).titulo }}</b> · <span class="muted">{{ info(k).quien }}</span>
            <p>{{ info(k).resumen }}</p>
          </div>
        </div>
        @if (items().length) {
          <ul class="items">
            @for (it of items(); track it.key) {
              <li>
                <span class="actor">{{ it.actor }}</span>
                <span class="d">{{ it.descripcion }}</span>
                <span class="meta">
                  @if (it.anexo) {
                    <span class="tag info">Anexo {{ it.anexo }}</span>
                  }
                  @if (!it.obligatorio) {
                    <span class="tag">condicional</span>
                  }
                </span>
              </li>
            }
          </ul>
        } @else {
          <p class="muted">Cargando checklist…</p>
        }
      </div>
    }

    <div class="grid-auto bottom">
      <div class="panel">
        <h3 class="panel-title"><mat-icon>warning_amber</mat-icon> Alertas especiales</h3>
        <dl class="gl">
          <dt><span class="tag warn">Fase vencida</span></dt>
          <dd>Pasaron más días de los configurados sin completar las acciones de la fase.</dd>
          <dt><span class="tag bad">Inobservancia</span></dt>
          <dd>
            El estudiante avanzó de fase sin que la anterior se completara. Vicerrectorado puede
            disponer la nulidad y el reinicio.
          </dd>
          <dt><span class="tag violet">Riesgo múltiple</span></dt>
          <dd>
            Promedio menor a 7 en dos o más asignaturas: intervención de oficio del DECE y Junta de
            Curso.
          </dd>
        </dl>
      </div>
      <div class="panel">
        <h3 class="panel-title"><mat-icon>menu_book</mat-icon> Glosario</h3>
        <dl class="gl">
          <dt>Insumo</dt>
          <dd>Cada actividad calificada (In1 a In7) dentro de un aporte.</dd>
          <dt>Aporte</dt>
          <dd>Periodo de evaluación; dos aportes forman un trimestre.</dd>
          <dt>PPFF</dt>
          <dd>Padres de familia o representantes.</dd>
          <dt>DECE / DPEI</dt>
          <dd>Departamento de Consejería Estudiantil / Departamento Pedagógico.</dd>
          <dt>Esemtia</dt>
          <dd>
            Plataforma de mensajería institucional donde se registran incidencias y convocatorias.
          </dd>
        </dl>
      </div>
    </div>

    <div class="cta">
      <a mat-flat-button routerLink="/alertas"><mat-icon>crisis_alert</mat-icon> Ir a alertas</a>
      <a mat-stroked-button routerLink="/dashboard">Volver al inicio</a>
    </div>`,
  styles: `
    .hero {
      display: grid;
      grid-template-columns: 1.6fr 1fr;
      gap: 24px;
      align-items: center;
      padding: 28px;
      border-radius: 20px;
      color: #fff;
      background:
        radial-gradient(circle at 90% 10%, rgba(229, 56, 59, 0.35), transparent 45%),
        linear-gradient(135deg, #0b3157, #164f86);
      box-shadow: var(--sat-shadow-lg);
    }
    .hero h1 {
      color: #fff;
      margin: 8px 0;
      font-size: 28px;
      font-weight: 800;
    }
    .hero p {
      color: #d6e2f2;
      line-height: 1.6;
      margin: 0;
      font-size: 14.5px;
    }
    .hero b {
      color: #fff;
    }
    .kicker {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #ffd166;
    }
    .kicker mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .hero-ex {
      background: #fff;
      color: var(--sat-text);
      border-radius: 16px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .hero-ex small {
      color: var(--sat-muted);
      font-weight: 700;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 0.05em;
    }
    .ex-row {
      display: flex;
      gap: 6px;
      align-items: center;
      font-size: 12px;
    }
    .ex-row span {
      width: 62px;
      color: var(--sat-muted);
    }
    .ex-row i {
      font-style: normal;
      width: 34px;
      text-align: center;
      padding: 4px 0;
      border-radius: 6px;
      background: #f1f4f9;
      font-weight: 600;
    }
    .ex-row i.bad {
      background: var(--sat-bad-bg);
      color: var(--sat-bad);
    }
    .ex-res {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
      border-top: 1px dashed var(--sat-border);
      padding-top: 8px;
    }
    .sec {
      font-size: 19px;
      font-weight: 800;
      margin: 32px 0 12px;
    }
    .steps {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 14px;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
      counter-reset: s;
    }
    .steps li {
      position: relative;
      background: #fff;
      border: 1px solid var(--sat-border);
      border-radius: 16px;
      padding: 18px;
      box-shadow: var(--sat-shadow);
    }
    .steps .n {
      position: absolute;
      top: 14px;
      right: 16px;
      font-size: 28px;
      font-weight: 800;
      color: #e6ecf5;
    }
    .steps mat-icon {
      color: var(--sat-navy-2);
      background: var(--sat-info-bg);
      border-radius: 10px;
      padding: 8px;
      width: 24px;
      height: 24px;
    }
    .steps b {
      display: block;
      margin: 10px 0 4px;
    }
    .steps p {
      margin: 0;
      font-size: 13px;
      color: var(--sat-muted);
      line-height: 1.5;
    }
    .rules {
      margin-top: 16px;
    }
    .rule {
      display: flex;
      gap: 12px;
      padding: 14px 16px;
      border-radius: 14px;
      border: 1px solid;
    }
    .rule p {
      margin: 2px 0 0;
      font-size: 13px;
      line-height: 1.5;
    }
    .rule.ok {
      background: var(--sat-ok-bg);
      border-color: #bfe5cb;
      color: #175c2e;
    }
    .rule.no {
      background: var(--sat-bad-bg);
      border-color: #f6c4c9;
      color: #8e0f19;
    }
    .rule.info {
      background: var(--sat-info-bg);
      border-color: #cddcfb;
      color: #163e8f;
    }
    .sec-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
      flex-wrap: wrap;
    }
    .sec-head .sec {
      margin-bottom: 0;
    }
    .timeline {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
      gap: 8px;
      margin: 12px 0;
      position: relative;
    }
    .tl {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 12px 6px;
      border-radius: 14px;
      border: 2px solid transparent;
      background: #fff;
      text-align: center;
      transition: all 0.15s;
      box-shadow: var(--sat-shadow);
    }
    .tl:hover {
      transform: translateY(-2px);
    }
    .tl.sel {
      border-color: var(--sat-navy-2);
      background: #f5f9ff;
    }
    .tl:focus-visible {
      outline: 3px solid #93b4f5;
    }
    .tl b {
      font-size: 13px;
    }
    .tl small {
      font-size: 11px;
      color: var(--sat-muted);
    }
    .bubble {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      font-weight: 800;
      color: #5a3a00;
    }
    .bubble.dark {
      color: #fff;
    }
    .phase-head {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }
    .phase-head p {
      margin: 4px 0 0;
      color: var(--sat-muted);
      font-size: 13.5px;
    }
    .items {
      list-style: none;
      margin: 14px 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .items li {
      display: grid;
      grid-template-columns: 150px 1fr auto;
      gap: 12px;
      align-items: center;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--sat-surface-2);
      border: 1px solid #edf1f7;
      font-size: 13.5px;
    }
    .actor {
      font-weight: 700;
      color: var(--sat-navy);
    }
    .meta {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .bottom {
      margin-top: 24px;
    }
    .gl {
      margin: 0;
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 8px 14px;
      font-size: 13.5px;
      align-items: baseline;
    }
    .gl dt {
      font-weight: 700;
    }
    .gl dd {
      margin: 0;
      color: #3d4a5c;
      line-height: 1.5;
    }
    .cta {
      display: flex;
      gap: 10px;
      justify-content: center;
      margin: 28px 0 8px;
      flex-wrap: wrap;
    }
    @media (max-width: 860px) {
      .hero {
        grid-template-columns: 1fr;
        padding: 20px;
      }
      .hero h1 {
        font-size: 22px;
      }
    }
    @media (max-width: 600px) {
      .items li {
        grid-template-columns: 1fr;
      }
      .meta {
        justify-content: flex-start;
      }
      .gl {
        grid-template-columns: 1fr;
      }
      .gl dd {
        margin-bottom: 6px;
      }
    }
  `,
})
export class GuidePage implements OnInit {
  private api = inject(ApiService);
  readonly ej1 = [8, 9.5, 6.5, 10];
  readonly ej2 = [7, 5, 8.2, 9];
  readonly tipo = signal<'ANUAL' | 'MEDIO_ANIO'>('ANUAL');
  readonly sel = signal<string>('1');
  private reglas = signal<Reglas | null>(null);
  readonly fases = computed(() =>
    this.tipo() === 'ANUAL' ? ['1', '2', '3', '4', '5', '6'] : ['1', '2', '3', '4', '5'],
  );
  readonly items = computed(() => this.reglas()?.[this.tipo()]?.[this.sel()] ?? []);

  ngOnInit() {
    this.api.rules().subscribe((r) => this.reglas.set(r));
  }
  info(k: string) {
    // En medio año las fases se adelantan (fase 1 ya pide compromiso, fase 2 deriva al DECE, …)
    const key = this.tipo() === 'MEDIO_ANIO' ? String(Math.min(+k + 1, 6)) : k;
    return FASE_INFO[key];
  }
}
