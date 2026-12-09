import { Component, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { ApiService, openBlob } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Alerta, Fase, ItemFase } from '../core/models';
import { EvidenceBox } from '../shared/evidence-box';
import { EstadoPipe, FaseChip, HelpTip } from '../shared/ui';

@Component({
  selector: 'app-alert-detail',
  imports: [
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    RouterLink,
    FaseChip,
    EstadoPipe,
    EvidenceBox,
    HelpTip,
  ],
  template: ` @if (a(); as a) {
      <a class="back-link" routerLink="/alertas"><mat-icon>arrow_back</mat-icon> Alertas y fases</a>
      <section class="hero panel">
        <div class="who">
          <span class="avatar">{{ iniciales(a.alumno) }}</span>
          <div>
            <h1>
              <a [routerLink]="['/alumnos', a.studentId]">{{ a.alumno }}</a>
            </h1>
            <div class="sub">
              <span><mat-icon>school</mat-icon>{{ a.cursoNombre }}</span>
              <span
                ><mat-icon>menu_book</mat-icon><b>{{ a.asignatura }}</b
                >&nbsp;<span class="tag" [class.violet]="a.tipo === 'MEDIO_ANIO'">{{
                  a.tipo | estado
                }}</span></span
              >
              <span><mat-icon>person</mat-icon>{{ a.docente }}</span>
            </div>
          </div>
        </div>
        <div class="status">
          <app-fase [fase]="a.fase" />
          <span
            class="tag"
            [class.ok]="a.estado === 'AL_DIA'"
            [class.warn]="a.estado === 'PENDIENTE'"
            >{{ a.estado | estado }}</span
          >
        </div>
        <div class="stepper" aria-label="Progreso de fases">
          @for (n of escala(a); track n) {
            @let ph = a.fases?.[n];
            <div
              class="st"
              [class.reached]="!!ph && ph.vigente"
              [class.done]="!!ph && ph.completa && ph.vigente"
              [class.cur]="+n === a.fase"
            >
              <span class="c">
                @if (ph && ph.completa && ph.vigente) {
                  <mat-icon>check</mat-icon>
                } @else {
                  {{ n }}
                }
              </span>
              <small>Fase {{ n }}</small>
            </div>
          }
        </div>
      </section>

      @if (a.inobservancia.length) {
        <div class="banner danger">
          <mat-icon>gpp_maybe</mat-icon>
          <div>
            <b>Inobservancia.</b> La(s) fase(s) {{ a.inobservancia.join(', ') }} no se completaron y
            el estudiante ya avanzó. Vicerrectorado puede disponer la nulidad y el reinicio desde
            ese punto.
          </div>
        </div>
      } @else if (a.fasesVencidas.length) {
        <div class="banner warn">
          <mat-icon>schedule</mat-icon>
          <div>
            Fase(s) {{ a.fasesVencidas.join(', ') }} sin completar dentro del plazo configurado.
          </div>
        </div>
      }

      <h3>Notas registradas</h3>
      <div class="table-wrap">
        <table class="data-table center compact">
          <tr>
            <th>Aporte</th>
            <th>Trim.</th>
            <th>Nota</th>
            @for (i of cols; track i) {
              <th>In{{ i }}</th>
            }
            <th>RP</th>
          </tr>
          @for (g of a.notas; track g.id) {
            <tr>
              <td>
                <b>{{ g.aporte }}</b>
              </td>
              <td>{{ g.trimestre }}</td>
              <td>{{ g.nota }}</td>
              @for (i of cols; track i) {
                <td [class.low]="val(g.insumos, i) !== null && val(g.insumos, i)! < 7">
                  {{ val(g.insumos, i) }}
                </td>
              }
              <td class="muted">{{ g.rp }}</td>
            </tr>
          }
        </table>
      </div>
      <p class="muted legend">
        <span class="sw"></span> Insumo menor a 7 · la columna RP no cuenta para fase.
      </p>

      @if (a.insumosBajos?.length) {
        <h3>Insumos menores a 7 y su evidencia</h3>
        <app-help key="evidencia" titulo="¿Para qué sirve la evidencia?">
          <p>
            Pegue el comentario del docente que justifica la nota. El modelo sugiere si el motivo es
            <b>académico</b> (cuenta para fase) o no (p. ej. “usó esfero negro”).
            <b>Usted decide</b>: si elige “No cuenta”, el insumo se excluye y la fase se recalcula.
          </p>
        </app-help>
        @for (li of a.insumosBajos; track li.id) {
          <app-evidence-box [low]="li" (decided)="reload()" />
        }
      }

      <h3>Checklist de acciones por fase</h3>
      <mat-accordion multi class="acc">
        @for (k of faseKeys(a); track k) {
          @let ph = a.fases![k];
          <mat-expansion-panel [expanded]="!ph.completa && ph.vigente" [class.old]="!ph.vigente">
            <mat-expansion-panel-header>
              <mat-panel-title
                ><app-fase [fase]="k === 'cierre' ? 'cierre' : +k" />
                @if (ph.origen) {
                  <small class="orig"
                    >Aporte {{ ph.origen.aporte }} · In{{ ph.origen.insumo }} =
                    {{ ph.origen.valor }}</small
                  >
                }
              </mat-panel-title>
              <mat-panel-description>
                <span class="prog"
                  ><i [style.width.%]="(done(ph) / ph.items.length) * 100"></i
                ></span>
                <span class="cnt">{{ done(ph) }}/{{ ph.items.length }}</span>
                @if (!ph.vigente) {
                  <span class="tag">anulada</span>
                } @else if (ph.completa) {
                  <span class="tag ok">Completa</span>
                } @else {
                  <span class="tag bad">Pendiente</span>
                }
              </mat-panel-description>
            </mat-expansion-panel-header>
            <p class="muted reached">
              Alcanzada el {{ ph.alcanzadaEn | date: 'longDate' }}
              @if (!ph.vigente) {
                · anulada porque el insumo que la originó fue excluido
              }
            </p>
            @for (r of ph.reaperturas ?? []; track $index) {
              <div class="reap">
                <mat-icon>history</mat-icon>
                <span
                  ><b>Fase vuelta a analizar</b> el {{ r.en | date: 'short' }} por {{ r.por }} ·
                  {{ r.items.length }} acción(es) regresaron a pendiente · “{{ r.motivo }}”</span
                >
              </div>
            }
            @if (auth.isOperator() && ph.vigente && confirmadas(ph).length) {
              @if (reabriendo() === k) {
                <div class="form reabrir" role="group" aria-label="Volver a analizar la fase">
                  <b>Volver a analizar la fase</b>
                  <p class="muted">
                    Use esto cuando una acción se reportó como realizada por error. Las acciones
                    marcadas regresan a <b>Pendiente</b> y deben confirmarse de nuevo. La
                    confirmación anterior (quién, cuándo, observación y anexos) queda en el
                    historial.
                  </p>
                  @for (it of confirmadas(ph); track it.key) {
                    <mat-checkbox
                      [checked]="selReabrir.has(it.key)"
                      (change)="toggleReabrir(it.key, $event.checked)"
                      >{{ it.actor }} — {{ it.descripcion }}
                      <span class="tag">{{ it.estado | estado }}</span></mat-checkbox
                    >
                  }
                  <mat-form-field subscriptSizing="dynamic"
                    ><mat-label>Motivo (obligatorio)</mat-label
                    ><textarea
                      matInput
                      rows="2"
                      maxlength="500"
                      [(ngModel)]="motivoReabrir"
                      placeholder="Ej.: el docente reportó la incidencia como registrada, pero no consta en Esemtia"
                    ></textarea>
                  </mat-form-field>
                  <div class="row">
                    <span class="spacer"></span>
                    <button mat-button (click)="reabriendo.set(null)">Cancelar</button>
                    <button
                      mat-flat-button
                      class="warn-btn"
                      [disabled]="
                        guardando() || motivoReabrir.trim().length < 5 || !selReabrir.size
                      "
                      (click)="reabrir(k)"
                    >
                      <mat-icon>restart_alt</mat-icon> Volver a analizar ({{ selReabrir.size }})
                    </button>
                  </div>
                </div>
              } @else {
                <button mat-stroked-button class="reabrir-btn" (click)="abrirReabrir(k, ph)">
                  <mat-icon>restart_alt</mat-icon> Volver a analizar fase
                </button>
              }
            }
            @for (it of ph.items; track it.key) {
              <div
                class="item"
                [class.done]="it.estado === 'CUMPLIDA' || it.estado === 'NO_APLICA'"
                [class.fail]="it.estado === 'NO_CUMPLIDA'"
                [class.skip]="it.estado === 'NO_REALIZADO'"
              >
                <span class="state"
                  ><mat-icon>{{ icono(it.estado) }}</mat-icon></span
                >
                <div class="desc">
                  <div class="who2">
                    <span class="actor">{{ it.actor }}</span>
                    @if (it.anexo) {
                      <span class="tag info">Anexo {{ it.anexo }}</span>
                    }
                    @if (!it.obligatorio) {
                      <span class="tag">condicional</span>
                    }
                  </div>
                  <div class="txt">{{ it.descripcion }}</div>
                  @if (it.confirmadoPor) {
                    <div class="meta">
                      {{ it.estado | estado }} · ejecutado {{ it.fechaEjecucion || '—' }} ·
                      confirmado por {{ it.confirmadoPor }} {{ it.confirmadoEn | date: 'short' }}
                      @if (it.observacion) {
                        · “{{ it.observacion }}”
                      }
                    </div>
                  }
                  @for (f of it.adjuntos; track f.fileId) {
                    <button mat-button class="adj" (click)="verAdjunto(f.fileId)">
                      <mat-icon>attach_file</mat-icon>{{ f.nombre }}
                    </button>
                  }
                  @if (it.historial?.length) {
                    <details class="hist">
                      <summary>Confirmaciones anteriores ({{ it.historial!.length }})</summary>
                      @for (h of it.historial!; track $index) {
                        <div class="h">
                          <div>
                            <b>{{ h.estado | estado }}</b> · ejecutado
                            {{ h.fechaEjecucion || '—' }} · confirmado por
                            {{ h.confirmadoPor || '—' }}
                            {{ h.confirmadoEn | date: 'short' }}
                            @if (h.observacion) {
                              · “{{ h.observacion }}”
                            }
                          </div>
                          <div class="muted">
                            Reabierto por {{ h.reabiertoPor }} el
                            {{ h.reabiertoEn | date: 'short' }}: “{{ h.motivo }}”
                          </div>
                          @for (f of h.adjuntos; track f.fileId) {
                            <button mat-button class="adj" (click)="verAdjunto(f.fileId)">
                              <mat-icon>attach_file</mat-icon>{{ f.nombre }}
                            </button>
                          }
                        </div>
                      }
                    </details>
                  }
                  @if (editing() === k + '/' + it.key) {
                    <div class="form">
                      <mat-button-toggle-group
                        [(ngModel)]="form.estado"
                        aria-label="Estado de la acción"
                        class="estado-tg"
                      >
                        <mat-button-toggle value="CUMPLIDA">Cumplida</mat-button-toggle>
                        <mat-button-toggle value="NO_CUMPLIDA">No cumplida</mat-button-toggle>
                        <mat-button-toggle value="NO_REALIZADO">No realizado</mat-button-toggle>
                        <mat-button-toggle value="NO_APLICA">No aplica</mat-button-toggle>
                        <mat-button-toggle value="PENDIENTE">Pendiente</mat-button-toggle>
                      </mat-button-toggle-group>
                      <div class="row">
                        <mat-form-field subscriptSizing="dynamic"
                          ><mat-label>Fecha de ejecución</mat-label
                          ><input matInput type="date" [(ngModel)]="form.fechaEjecucion"
                        /></mat-form-field>
                        <mat-form-field class="obs" subscriptSizing="dynamic"
                          ><mat-label>Observación (opcional)</mat-label
                          ><input matInput [(ngModel)]="form.observacion"
                        /></mat-form-field>
                      </div>
                      <div class="row">
                        <button mat-stroked-button (click)="file.click()">
                          <mat-icon>attach_file</mat-icon>
                          {{ archivo?.name || 'Adjuntar anexo (PDF o imagen)' }}
                        </button>
                        <input
                          #file
                          type="file"
                          hidden
                          accept="application/pdf,image/*"
                          (change)="archivo = $any($event.target).files[0]"
                        />
                        <span class="spacer"></span>
                        <button mat-button (click)="editing.set(null)">Cancelar</button>
                        <button mat-flat-button [disabled]="guardando()" (click)="guardar(k, it)">
                          <mat-icon>save</mat-icon> Guardar
                        </button>
                      </div>
                    </div>
                  }
                </div>
                @if (auth.isOperator() && ph.vigente && editing() !== k + '/' + it.key) {
                  <button mat-stroked-button class="act" (click)="editar(k, it)">
                    {{ it.confirmadoPor ? 'Actualizar' : 'Confirmar' }}
                  </button>
                }
              </div>
            }
          </mat-expansion-panel>
        } @empty {
          <div class="panel">
            <p class="muted">Este alumno no tiene fases alcanzadas en esta asignatura.</p>
          </div>
        }
      </mat-accordion>
    } @else {
      <div class="panel"><p class="muted">Cargando alerta…</p></div>
    }`,
  styles: `
    .hero {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 16px;
      align-items: center;
    }
    .who {
      display: flex;
      gap: 14px;
      align-items: center;
      min-width: 0;
    }
    .avatar {
      flex: none;
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      border-radius: 16px;
      background: linear-gradient(135deg, var(--sat-navy-2), var(--sat-blue));
      color: #fff;
      font-weight: 800;
      font-size: 18px;
    }
    h1 {
      margin: 0;
      font-size: 21px;
      font-weight: 800;
    }
    h1 a {
      color: inherit;
      text-decoration: none;
    }
    h1 a:hover {
      text-decoration: underline;
    }
    .sub {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      color: var(--sat-muted);
      font-size: 13px;
      margin-top: 4px;
    }
    .sub > span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .sub mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }
    .status {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .stepper {
      grid-column: 1 / -1;
      display: flex;
      margin-top: 4px;
    }
    .st {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      position: relative;
      color: var(--sat-muted);
    }
    .st::before {
      content: '';
      position: absolute;
      top: 15px;
      left: -50%;
      width: 100%;
      height: 3px;
      background: #e3e8f0;
      z-index: 0;
    }
    .st:first-child::before {
      display: none;
    }
    .st.reached::before {
      background: #f2a65a;
    }
    .c {
      position: relative;
      z-index: 1;
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #eef1f6;
      font-weight: 800;
      font-size: 13px;
      border: 2px solid #fff;
      box-shadow: 0 0 0 1px #e3e8f0;
    }
    .c mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .st.reached .c {
      background: var(--sat-bad-bg);
      color: var(--sat-bad);
      box-shadow: 0 0 0 1px #f6c4c9;
    }
    .st.done .c {
      background: var(--sat-ok);
      color: #fff;
      box-shadow: 0 0 0 1px var(--sat-ok);
    }
    .st.cur .c {
      box-shadow: 0 0 0 4px #fcd9a8;
    }
    .st small {
      font-size: 11px;
      font-weight: 600;
    }
    .legend {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 8px 0 0;
    }
    .sw {
      width: 12px;
      height: 12px;
      border-radius: 3px;
      background: var(--sat-bad-bg);
      border: 1px solid #f6c4c9;
    }
    .acc {
      display: block;
    }
    :host ::ng-deep .acc .mat-expansion-panel {
      border-radius: 14px !important;
      margin-bottom: 10px;
      border: 1px solid var(--sat-border);
      box-shadow: var(--sat-shadow) !important;
    }
    mat-panel-title {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .orig {
      color: var(--sat-muted);
      font-size: 12px;
      font-weight: 500;
    }
    mat-panel-description {
      justify-content: flex-end;
      align-items: center;
      gap: 10px;
      flex-grow: 0;
    }
    .prog {
      width: 90px;
      height: 6px;
      border-radius: 6px;
      background: #eef1f6;
      overflow: hidden;
    }
    .prog i {
      display: block;
      height: 100%;
      background: var(--sat-ok);
    }
    .cnt {
      font-weight: 700;
      font-size: 12px;
      color: var(--sat-text);
    }
    .reached {
      margin: 0 0 8px;
    }
    .item {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      padding: 12px;
      border: 1px solid #f6c4c9;
      background: #fffafa;
      margin: 8px 0;
      border-radius: 12px;
    }
    .item.done {
      border-color: #bfe5cb;
      background: #f6fcf8;
    }
    .item.fail {
      border-color: #f0a3aa;
      background: #fff3f4;
    }
    .state mat-icon {
      color: #e58b93;
    }
    .item.done .state mat-icon {
      color: var(--sat-ok);
    }
    .item.fail .state mat-icon {
      color: var(--sat-bad);
    }
    .item.skip {
      border-color: #f3cf8a;
      background: #fffaf0;
    }
    .item.skip .state mat-icon {
      color: var(--sat-warn);
    }
    .desc {
      flex: 1;
      min-width: 0;
    }
    .who2 {
      display: flex;
      gap: 6px;
      align-items: center;
      flex-wrap: wrap;
    }
    .actor {
      font-weight: 800;
      color: var(--sat-navy);
      font-size: 13px;
    }
    .txt {
      margin-top: 4px;
      line-height: 1.5;
      font-size: 13.5px;
    }
    .meta {
      font-size: 12px;
      color: var(--sat-muted);
      margin-top: 6px;
    }
    .adj {
      font-size: 12px;
    }
    .act {
      flex: none;
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 12px;
      padding: 12px;
      background: #fff;
      border-radius: 10px;
      border: 1px solid var(--sat-border);
    }
    .row {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
    }
    .obs {
      flex: 1;
      min-width: 220px;
    }
    .estado-tg {
      flex-wrap: wrap;
      align-self: flex-start;
    }
    .old {
      opacity: 0.6;
    }
    .reap {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      font-size: 12.5px;
      color: #8a5a00;
      background: #fffaf0;
      border: 1px solid #f3cf8a;
      border-radius: 10px;
      padding: 8px 10px;
      margin: 0 0 8px;
    }
    .reap mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      flex: none;
    }
    .reabrir-btn {
      margin-bottom: 4px;
    }
    .reabrir {
      border-color: #f3cf8a;
      background: #fffdf7;
    }
    .reabrir p {
      margin: 0;
      font-size: 13px;
    }
    .warn-btn:not([disabled]) {
      background: var(--sat-warn);
      color: #fff;
    }
    .hist {
      margin-top: 6px;
      font-size: 12px;
    }
    .hist summary {
      cursor: pointer;
      color: var(--sat-blue);
      font-weight: 600;
    }
    .hist .h {
      border-left: 3px solid var(--sat-border);
      padding: 4px 0 4px 10px;
      margin: 6px 0;
    }
    @media (max-width: 760px) {
      .hero {
        grid-template-columns: 1fr;
      }
      .st small {
        display: none;
      }
      mat-panel-description .prog {
        display: none;
      }
      .item {
        flex-wrap: wrap;
      }
      .act {
        width: 100%;
      }
    }
  `,
})
export class AlertDetailPage {
  private api = inject(ApiService);
  private snack = inject(MatSnackBar);
  readonly auth = inject(AuthService);
  readonly id = input.required<string>();
  readonly a = signal<Alerta | null>(null);
  readonly editing = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly cols = [1, 2, 3, 4, 5, 6, 7];
  readonly reabriendo = signal<string | null>(null);
  selReabrir = new Set<string>();
  motivoReabrir = '';
  form = { estado: 'CUMPLIDA', observacion: '', fechaEjecucion: '' as string | null };
  archivo: File | null = null;

  ngOnInit() {
    this.reload();
  }
  reload() {
    this.api.alert(this.id()).subscribe((a) => this.a.set(a));
  }

  faseKeys(a: Alerta) {
    return Object.keys(a.fases ?? {}).sort((x, y) =>
      x === 'cierre' ? 1 : y === 'cierre' ? -1 : +x - +y,
    );
  }
  escala(a: Alerta) {
    const max = a.tipo === 'MEDIO_ANIO' ? 5 : 6;
    return Array.from({ length: Math.max(max, a.fase) }, (_, i) => String(i + 1));
  }
  done(ph: Fase) {
    return ph.items.filter((i) => i.estado === 'CUMPLIDA' || i.estado === 'NO_APLICA').length;
  }
  val(ins: { n: number; valor: number }[], n: number) {
    return ins.find((i) => i.n === n)?.valor ?? null;
  }
  icono(e: string) {
    return e === 'CUMPLIDA'
      ? 'check_circle'
      : e === 'NO_APLICA'
        ? 'remove_circle_outline'
        : e === 'NO_CUMPLIDA'
          ? 'cancel'
          : e === 'NO_REALIZADO'
            ? 'do_not_disturb_on'
            : 'radio_button_unchecked';
  }
  iniciales(n: string) {
    const p = n.replace(',', ' ').trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p[2]?.[0] ?? p[1]?.[0] ?? '')).toUpperCase();
  }

  editar(k: string, it: ItemFase) {
    this.form = {
      estado: it.estado === 'PENDIENTE' ? 'CUMPLIDA' : it.estado,
      observacion: it.observacion ?? '',
      fechaEjecucion: it.fechaEjecucion ?? new Date().toISOString().slice(0, 10),
    };
    this.archivo = null;
    this.editing.set(k + '/' + it.key);
  }

  guardar(k: string, it: ItemFase) {
    this.guardando.set(true);
    this.api.confirmItem(this.id(), k, it.key, this.form, this.archivo).subscribe({
      next: () => {
        this.guardando.set(false);
        this.editing.set(null);
        this.snack.open('Acción registrada', 'OK', { duration: 2500 });
        this.reload();
      },
      error: () => this.guardando.set(false),
    });
  }

  confirmadas(ph: Fase) {
    return ph.items.filter((i) => i.estado !== 'PENDIENTE');
  }
  abrirReabrir(k: string, ph: Fase) {
    this.selReabrir = new Set(this.confirmadas(ph).map((i) => i.key));
    this.motivoReabrir = '';
    this.editing.set(null);
    this.reabriendo.set(k);
  }
  toggleReabrir(key: string, on: boolean) {
    const s = new Set(this.selReabrir);
    if (on) s.add(key);
    else s.delete(key);
    this.selReabrir = s;
  }
  reabrir(k: string) {
    this.guardando.set(true);
    this.api.reopenPhase(this.id(), k, this.motivoReabrir.trim(), [...this.selReabrir]).subscribe({
      next: () => {
        this.guardando.set(false);
        this.reabriendo.set(null);
        this.snack.open('Fase reabierta: las acciones quedaron pendientes', 'OK', {
          duration: 3000,
        });
        this.reload();
      },
      error: () => this.guardando.set(false),
    });
  }

  verAdjunto(fid: string) {
    this.api.file(fid).subscribe((b) => openBlob(b));
  }
}
