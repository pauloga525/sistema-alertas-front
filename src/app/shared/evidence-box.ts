import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { DecimalPipe } from '@angular/common';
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
      @if (!li.decision && auth.isOperator()) {
        <div class="decide">
          <span>¿Este insumo debe contar para la fase?</span>
          <div class="btns">
            <button mat-flat-button class="btn-ok" [disabled]="busy()" (click)="decidir(true)">
              <mat-icon>check</mat-icon> Sí, cuenta
            </button>
            <button mat-flat-button class="btn-bad" [disabled]="busy()" (click)="decidir(false)">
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
  texto = '';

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

  decidir(valido: boolean) {
    this.busy.set(true);
    this.api.decide(this.low().id, valido, this.texto.trim() || undefined).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.decided.emit(r.faseActual);
      },
      error: () => this.busy.set(false),
    });
  }
}
