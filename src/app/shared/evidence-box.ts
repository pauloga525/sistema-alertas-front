import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { InsumoBajo, Prediccion } from '../core/models';

/**
 * Pegar el texto de evidencia del docente -> el modelo local predice si el insumo es válido para fase ->
 * el rol decide SÍ / NO (decisión final). Si decide NO, el insumo deja de contar y la fase se recalcula.
 */
@Component({
  selector: 'app-evidence-box',
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    DecimalPipe,
    DatePipe,
  ],
  template: ` @let li = low();
    <div class="box" [class.decided]="li.decision">
      <div class="head">
        <span class="val">{{ li.valor }}</span>
        <div class="ttl">
          <b>Aporte {{ li.aporte }} · Insumo {{ li.insumo }}</b>
          @if (li.alumno) {
            <span class="muted">{{ li.alumno }} · {{ li.curso }} · {{ li.asignatura }}</span>
          }
        </div>
        <span class="spacer"></span>
        @if (li.decision) {
          <span class="tag" [class.ok]="li.decision.valido" [class.bad]="!li.decision.valido">
            <mat-icon>{{ li.decision.valido ? 'check' : 'block' }}</mat-icon>{{
              li.decision.valido ? 'Cuenta para fase' : 'No cuenta para fase'
            }}
          </span>
          <span class="muted by">por {{ li.decision.por }}</span>
          @if (li.coincideConModelo === false) {
            <span class="tag violet">difiere del modelo</span>
          }
          @if (auth.isOperator() && !corrigiendo()) {
            <button mat-stroked-button class="fix" (click)="corregir()">
              <mat-icon>edit</mat-icon> Corregir decisión
            </button>
          }
        } @else {
          <span class="tag warn"><mat-icon>hourglass_top</mat-icon>Sin decisión</span>
        }
      </div>
      @if (!li.decision && auth.isOperator()) {
        <mat-form-field class="full" subscriptSizing="dynamic">
          <mat-label>Comentario / evidencia del docente</mat-label>
          <textarea
            matInput
            rows="2"
            [(ngModel)]="texto"
            placeholder="Ej.: No entregó el trabajo de investigación"
          ></textarea>
        </mat-form-field>
        <div class="row">
          <button
            mat-stroked-button
            [disabled]="texto.trim().length < 3 || busy()"
            (click)="analizar()"
          >
            <mat-icon>auto_awesome</mat-icon> Analizar con el modelo
          </button>
        </div>
        @if (busy()) {
          <mat-progress-bar mode="indeterminate" />
        }
      } @else if (li.evidencia) {
        <p class="ev">“{{ li.evidencia }}”</p>
      }
      @if (pred(); as p) {
        <div class="pred" [class.ok]="p.valido" [class.no]="!p.valido">
          <mat-icon>{{ p.valido ? 'check_circle' : 'cancel' }}</mat-icon>
          <div class="pbody">
            <div>
              <b>Sugerencia: {{ p.recomendacion }}</b>
            </div>
            <div class="conf">
              <span class="cbar"><i [style.width.%]="p.confianza * 100"></i></span>
              {{ p.confianza * 100 | number: '1.0-0' }}% de confianza · {{ p.fuente }}
              {{ p.modelVersion }}
            </div>
            @if (p.terminos.length) {
              <div class="terms">
                Palabras que influyeron:
                @for (t of p.terminos; track t.termino) {
                  <span [class.pos]="t.haciaValido" [class.neg]="!t.haciaValido">{{
                    t.termino
                  }}</span>
                }
              </div>
            }
          </div>
        </div>
      }
      @if (li.historialDecisiones?.length) {
        <details class="hist">
          <summary>Decisiones anteriores ({{ li.historialDecisiones!.length }})</summary>
          @for (h of li.historialDecisiones!; track $index) {
            <div class="h">
              <b>{{ h.valido ? 'Cuenta para fase' : 'No cuenta para fase' }}</b> · por {{ h.por }}
              {{ h.en | date: 'short' }} — corregida por {{ h.reemplazadaPor }}
              {{ h.reemplazadaEn | date: 'short' }}: “{{ h.motivo }}”
            </div>
          }
        </details>
      }
      @if (corrigiendo()) {
        <div class="fixbox">
          <b>Corregir la decisión</b>
          <span class="muted"
            >Actualmente: {{ li.decision!.valido ? 'cuenta' : 'no cuenta' }} para fase. Al cambiarla
            la fase de esta asignatura se recalcula y la decisión anterior queda en el
            historial.</span
          >
          <mat-form-field class="full" subscriptSizing="dynamic">
            <mat-label>Motivo de la corrección (obligatorio)</mat-label>
            <input
              matInput
              maxlength="500"
              [(ngModel)]="motivo"
              placeholder="Ej.: se marcó “no cuenta” por error; el alumno no entregó la tarea"
            />
          </mat-form-field>
        </div>
      }
      @if ((!li.decision || corrigiendo()) && auth.isOperator()) {
        <div class="decide">
          <span>¿Este insumo debe contar para la fase?</span>
          <div class="btns">
            @if (corrigiendo()) {
              <button mat-button (click)="corrigiendo.set(false)">Cancelar</button>
            }
            <button
              mat-flat-button
              class="btn-ok"
              [disabled]="busy() || (corrigiendo() && motivo.trim().length < 5)"
              (click)="decidir(true)"
            >
              <mat-icon>check</mat-icon> Sí, cuenta
            </button>
            <button
              mat-flat-button
              class="btn-bad"
              [disabled]="busy() || (corrigiendo() && motivo.trim().length < 5)"
              (click)="decidir(false)"
            >
              <mat-icon>block</mat-icon> No cuenta
            </button>
          </div>
        </div>
      }
    </div>`,
  styles: `
    .box {
      border: 1px solid var(--sat-border);
      border-radius: 14px;
      padding: 14px 16px;
      margin: 10px 0;
      background: #fff;
      box-shadow: var(--sat-shadow);
    }
    .box.decided {
      background: var(--sat-surface-2);
      box-shadow: none;
    }
    .head {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
    }
    .spacer {
      flex: 1;
    }
    .val {
      display: grid;
      place-items: center;
      min-width: 44px;
      height: 36px;
      padding: 0 6px;
      border-radius: 10px;
      background: var(--sat-bad-bg);
      color: var(--sat-bad);
      font-weight: 800;
      font-size: 15px;
    }
    .fix {
      font-size: 12px;
    }
    .fixbox {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 10px;
      padding: 10px 12px;
      border: 1px solid #f3cf8a;
      background: #fffdf7;
      border-radius: 10px;
      font-size: 13px;
    }
    .hist {
      margin-top: 8px;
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
    .ttl {
      display: flex;
      flex-direction: column;
      line-height: 1.35;
    }
    .by {
      font-size: 12px;
    }
    .full {
      width: 100%;
      margin-top: 12px;
    }
    .row {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 8px;
    }
    .pred {
      display: flex;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      margin-top: 10px;
      font-size: 13px;
    }
    .pred.ok {
      background: var(--sat-ok-bg);
      color: #175c2e;
    }
    .pred.no {
      background: var(--sat-bad-bg);
      color: #8e0f19;
    }
    .pbody {
      flex: 1;
    }
    .conf {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 4px;
      font-size: 12px;
    }
    .cbar {
      width: 90px;
      height: 6px;
      background: rgba(0, 0, 0, 0.08);
      border-radius: 6px;
      overflow: hidden;
    }
    .cbar i {
      display: block;
      height: 100%;
      background: currentColor;
    }
    .terms {
      margin-top: 6px;
      font-size: 12px;
    }
    .terms span {
      display: inline-block;
      margin: 2px;
      padding: 1px 8px;
      border-radius: 999px;
      font-size: 11.5px;
    }
    .pos {
      background: #c9efd5;
      color: #175c2e;
    }
    .neg {
      background: #f9cdd2;
      color: #8e0f19;
    }
    .ev {
      font-style: italic;
      color: var(--sat-muted);
      margin: 8px 0 0;
    }
    .decide {
      display: flex;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px dashed var(--sat-border);
    }
    .decide span {
      font-size: 13.5px;
      font-weight: 600;
    }
    .btns {
      display: flex;
      gap: 8px;
    }
    @media (max-width: 600px) {
      .btns {
        width: 100%;
      }
      .btns button {
        flex: 1;
      }
    }
  `,
})
export class EvidenceBox {
  private api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly low = input.required<InsumoBajo>();
  readonly decided = output<number>();
  readonly pred = signal<Prediccion | null>(null);
  readonly busy = signal(false);
  readonly corrigiendo = signal(false);
  texto = '';
  motivo = '';

  ngOnInit() {
    this.pred.set(this.low().prediccion);
    this.texto = this.low().evidencia ?? '';
  }

  analizar() {
    this.busy.set(true);
    this.api.analyze(this.low().id, this.texto).subscribe({
      next: (p) => {
        this.pred.set(p);
        this.busy.set(false);
      },
      error: () => this.busy.set(false),
    });
  }

  corregir() {
    this.motivo = '';
    this.corrigiendo.set(true);
  }

  decidir(valido: boolean) {
    this.busy.set(true);
    const motivo = this.corrigiendo() ? this.motivo.trim() : '';
    this.api.decide(this.low().id, valido, this.texto.trim() || undefined, motivo).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.corrigiendo.set(false);
        this.decided.emit(r.faseActual);
      },
      error: () => this.busy.set(false),
    });
  }
}
