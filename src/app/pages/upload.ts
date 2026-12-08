import { Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, map, switchMap } from 'rxjs';
import { AnioService } from '../core/anio.service';
import { ApiService } from '../core/api.service';
import { Alumno, Carga, FilaCarga, HojaCarga, ResultadoCarga } from '../core/models';
import { HelpTip } from '../shared/ui';
import { AuthService } from '../core/auth.service';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CursoInfo, gradoLabel, paraleloLabel } from '../shared/cursos';

type Vista = 'atencion' | 'bajos' | 'sin' | 'otro' | 'todas';
type SinCoincidencia = {
  alumnoPdf: string;
  filas: number;
  asignaturas: number;
  curso: string;
  grupos: string[];
  primeraFila: number;
};
const PAGE = 200;

@Component({
  selector: 'app-upload',
  imports: [
    FormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTooltipModule,
    RouterLink,
    DatePipe,
    HelpTip,
  ],
  template: ` <div class="page-head">
      <div class="titles">
        <h1>Cargar notas</h1>
        <p>
          Suba el PDF de calificaciones exportado de la plataforma. Las notas se guardan en el año
          lectivo <b>{{ anio.seleccionado() }}</b>. Podrá revisarlo antes de guardar.
        </p>
      </div>
    </div>
    <ol class="wizard" aria-label="Pasos de la carga">
      <li [class.on]="!carga() && !resultado()" [class.done]="!!carga() || !!resultado()">
        <span>1</span>Subir PDF
      </li>
      <li [class.on]="!!carga()" [class.done]="!!resultado() && !carga()"><span>2</span>Revisar</li>
      <li [class.on]="!!resultado() && !carga()" [class.done]="!!resultado() && !carga()">
        <span>3</span>Guardar y calcular fases
      </li>
    </ol>

    @if (!carga()) {
      @if (anio.cerrado()) {
        <div class="banner warn">
          <mat-icon>lock</mat-icon>
          <div>
            El año lectivo <b>{{ anio.seleccionado() }}</b> está cerrado: no se pueden subir ni
            corregir notas. Sus datos quedan como historial de consulta.
            @if (anio.vigente(); as v) {
              Para cargar notas cambie al año <b>{{ v }}</b> en la barra superior.
            }
          </div>
        </div>
      } @else {
        <div
          class="drop"
          [class.over]="over()"
          (dragover)="$event.preventDefault(); over.set(true)"
          (dragleave)="over.set(false)"
          (drop)="drop($event)"
        >
          <span class="dic"
            ><mat-icon>{{ busy() ? 'hourglass_top' : 'cloud_upload' }}</mat-icon></span
          >
          @if (busy()) {
            <b>Leyendo el PDF…</b>
            <p>Un PDF grande (todo Bachillerato, ~1.500 páginas) tarda unos 15 segundos.</p>
            <mat-progress-bar mode="indeterminate" />
          } @else {
            <b>Arrastre aquí el PDF</b>
            <p>Puede contener todo un curso: varias asignaturas, profesores y paralelos.</p>
            <button mat-flat-button (click)="input.click()">
              <mat-icon>folder_open</mat-icon> Seleccionar archivo
            </button>
          }
          <input #input type="file" accept="application/pdf" hidden (change)="pick($event)" />
        </div>
      }

      @if (resultado(); as r) {
        <div class="banner ok res">
          <mat-icon>task_alt</mat-icon>
          <div>
            <b
              >Notas guardadas{{
                r.aportes && r.aportes.length > 1 ? ' (aportes ' + r.aportes.join(' y ') + ')' : ''
              }}.</b
            >
            {{ r.guardados }} registros ({{ r.alumnos }} alumnos, {{ r.asignaturas }} asignaturas) ·
            {{ r.omitidos }} filas omitidas · <b>{{ r.alumnosConAlerta }}</b> alumnos con alerta.
            @if (r.reemplazadas) {
              <div>
                ↻ {{ r.reemplazadas }} notas de este aporte ya existían y se reemplazaron;
                {{ r.cambiadas }} cambiaron y su versión anterior quedó en el historial del alumno.
              </div>
            }
            @for (a of r.avisos; track $index) {
              <div class="warn">⚠ {{ a }}</div>
            }
          </div>
          <a mat-flat-button routerLink="/alertas">Ver alertas</a>
        </div>
      }

      <h3>Últimas cargas</h3>
      <div class="table-wrap">
        <table class="data-table stack">
          <tr>
            <th>Fecha</th>
            <th>Archivo</th>
            <th>Asignatura</th>
            <th>Curso</th>
            <th>Aporte</th>
            <th>Profesor</th>
            <th>Estado</th>
            <th>Resultado</th>
            @if (esAdmin()) {
              <th></th>
            }
          </tr>
          @for (u of historial(); track u.id) {
            <tr [class.borrando]="confirmando() === u.id">
              <td data-label="Fecha">{{ u.subidoEn | date: 'short' }}</td>
              <td data-label="Archivo" class="file" [title]="u.archivo">{{ u.archivo }}</td>
              <td data-label="Asignatura">{{ u.asignatura }}</td>
              <td data-label="Curso">{{ u.curso }}</td>
              <td data-label="Aporte">
                {{ u.aportes?.length ? u.aportes!.join(', ') : u.aporte }}
              </td>
              <td data-label="Profesor" class="muted">{{ u.profesor }}</td>
              <td data-label="Estado">
                <span
                  class="tag"
                  [class.ok]="u.estado === 'PROCESADA'"
                  [class.warn]="u.estado === 'PREVIA'"
                  >{{
                    u.estado === 'PREVIA'
                      ? 'Sin guardar'
                      : u.estado === 'ELIMINANDO'
                        ? 'Eliminando…'
                        : 'Guardada'
                  }}</span
                >
              </td>
              <td data-label="Resultado">
                @if (u.resultado) {
                  {{ u.resultado.guardados }} guardados · {{ u.resultado.alumnosConAlerta }} con
                  alerta
                }
              </td>
              @if (esAdmin()) {
                <td data-label="" class="acc">
                  @if (confirmando() === u.id) {
                    <div
                      class="confirm"
                      role="alertdialog"
                      [attr.aria-label]="'Confirmar eliminación de ' + u.archivo"
                    >
                      <span>{{
                        u.estado === 'PROCESADA'
                          ? '¿Eliminar este PDF? Sus notas se quitarán (o volverán a la versión anterior) y se recalcularán las fases.'
                          : '¿Eliminar esta carga sin guardar?'
                      }}</span>
                      <button
                        mat-flat-button
                        class="btn-bad"
                        [disabled]="eliminando()"
                        (click)="eliminar(u)"
                      >
                        {{ eliminando() ? 'Eliminando…' : 'Sí, eliminar' }}
                      </button>
                      <button mat-button [disabled]="eliminando()" (click)="confirmando.set(null)">
                        Cancelar
                      </button>
                    </div>
                  } @else {
                    <button
                      mat-icon-button
                      class="del"
                      [disabled]="u.estado === 'ELIMINANDO'"
                      (click)="confirmando.set(u.id)"
                      matTooltip="Eliminar PDF (solo administrador)"
                      [attr.aria-label]="'Eliminar ' + u.archivo"
                    >
                      <mat-icon>delete</mat-icon>
                    </button>
                  }
                </td>
              }
            </tr>
          } @empty {
            <tr>
              <td [attr.colspan]="esAdmin() ? 9 : 8" class="empty">Aún no se han cargado notas.</td>
            </tr>
          }
        </table>
      </div>
    } @else {
      @let c = carga()!;
      <div class="panel">
        <div class="meta">
          <div>
            <mat-icon>description</mat-icon><b>{{ c.archivo }}</b
            >&nbsp;<span class="muted">({{ c.paginas }} págs.)</span>
          </div>
          <div><mat-icon>school</mat-icon>{{ c.etapa }} · {{ c.curso }}</div>
          <div><mat-icon>event</mat-icon>{{ c.evaluacion }}</div>
        </div>
        <div class="form">
          @if (aportesPdf().length > 1) {
            <div class="multi">
              <mat-icon>layers</mat-icon>
              <div>
                <b>Este PDF trae los aportes {{ aportesPdf().join(' y ') }}.</b><br />
                Cada hoja se guardará en su propio aporte. El selector solo se usa si alguna hoja no
                indica su aporte.
              </div>
            </div>
          }
          <mat-form-field subscriptSizing="dynamic"
            ><mat-label>{{
              aportesPdf().length > 1 ? 'Aporte (hojas sin aporte)' : 'Aporte'
            }}</mat-label>
            <mat-select [(ngModel)]="aporte">
              @for (a of [1, 2, 3, 4, 5, 6]; track a) {
                <mat-option [value]="a">Aporte {{ a }} (T{{ tri(a) }})</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <div class="stats">
            <span class="stat"
              ><b>{{ c.resumen.hojas }}</b> hojas</span
            >
            <span class="stat"
              ><b>{{ c.resumen.filas }}</b> filas</span
            >
            <span class="stat ok"
              ><b>{{ c.resumen.emparejados }}</b> emparejadas</span
            >
            @if (c.resumen.sinCoincidencia) {
              <button
                type="button"
                class="stat bad link"
                [class.on]="panelSin()"
                (click)="toggleSin()"
                [attr.aria-expanded]="panelSin()"
                matTooltip="Ver quiénes no se encontraron en la base"
              >
                <b>{{ c.resumen.sinCoincidencia }}</b> sin coincidencia
                <mat-icon>{{ panelSin() ? 'expand_less' : 'expand_more' }}</mat-icon>
              </button>
            } @else {
              <span class="stat"><b>0</b> sin coincidencia</span>
            }
            <button
              type="button"
              class="stat bad link"
              (click)="verFilas('bajos')"
              matTooltip="Ver filas con insumos menores a 7"
            >
              <b>{{ c.resumen.insumosBajos }}</b> insumos &lt; 7
            </button>
            @if (c.resumen.otroParalelo) {
              <button
                type="button"
                class="stat warn link"
                (click)="verFilas('otro')"
                matTooltip="Ver alumnos encontrados en otro curso o paralelo"
              >
                <b>{{ c.resumen.otroParalelo }}</b> en otro paralelo
              </button>
            }
            @if (c.resumen.reemplazan) {
              <span class="stat warn"
                ><b>{{ c.resumen.reemplazan }}</b> reemplazan notas guardadas</span
              >
            }
          </div>
        </div>
        @if (panelSin()) {
          <div class="sinpanel" role="region" aria-label="Alumnos sin coincidencia">
            <div class="sinhead">
              <b>{{ sinLista().length }} alumnos no encontrados en la base</b>
              <span class="muted"
                >· cada uno aparece en varias asignaturas; al asignarlo o registrarlo se resuelven
                todas sus filas</span
              >
            </div>
            <table class="data-table compact">
              <tr>
                <th>Alumno (como viene en el PDF)</th>
                <th>Curso</th>
                <th>Paralelo</th>
                <th>Asignaturas</th>
                <th>Filas</th>
                <th></th>
              </tr>
              @for (a of sinLista(); track a.alumnoPdf) {
                <tr>
                  <td>
                    <b>{{ a.alumnoPdf }}</b>
                  </td>
                  <td>{{ a.curso }}</td>
                  <td>{{ a.grupos.join(', ') }}</td>
                  <td>{{ a.asignaturas }}</td>
                  <td>{{ a.filas }}</td>
                  <td>
                    <button mat-button (click)="verFilas('sin')">
                      <mat-icon>person_search</mat-icon> Asignar o registrar
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty ok-text">Todos los alumnos están emparejados ✔</td>
                </tr>
              }
            </table>
          </div>
        }
        @for (w of c.advertencias; track $index) {
          <p class="warn">⚠ {{ w }}</p>
        }
      </div>

      <app-help key="carga-revision" titulo="¿Qué debo revisar antes de guardar?">
        <ol>
          <li>Confirme que el <b>aporte</b> es el correcto.</li>
          <li>
            Desmarque las <b>hojas</b> que no quiera guardar (las que no tienen insumos se omiten
            solas).
          </li>
          <li>
            En <b>Requieren revisión</b>, asigne los alumnos que el sistema no encontró, regístrelos
            si son nuevos (<mat-icon class="inl">person_add</mat-icon>) o exclúyalos con el botón
            <mat-icon class="inl">block</mat-icon>.
          </li>
        </ol>
      </app-help>

      <h3>Hojas del PDF</h3>
      <p class="muted hint">
        Cada hoja es una asignatura de un profesor. Profesor y asignatura vienen del encabezado de
        la hoja; las notas son solo las filas de alumnos.
      </p>
      <div class="table-wrap">
        <table class="data-table hojas">
          <tr>
            <th>Guardar</th>
            <th>Asignatura</th>
            <th>Aporte</th>
            <th>Profesor</th>
            <th>Paralelos</th>
            <th>Págs.</th>
            <th>Filas</th>
            <th>Sin coincidencia</th>
            <th>Insumos &lt; 7</th>
            <th></th>
          </tr>
          @for (h of hojasValidas(); track h.idx) {
            <tr
              [class.excl]="!!h.omitida || excluidas().has(h.idx)"
              [class.sel]="hojaSel() === h.idx"
            >
              <td>
                @if (h.omitida) {
                  —
                } @else {
                  <mat-checkbox
                    [checked]="!excluidas().has(h.idx)"
                    (change)="toggleHoja(h)"
                    [aria-label]="'Guardar ' + h.asignatura"
                  />
                }
              </td>
              <td>
                <b>{{ h.asignatura }}</b>
                @if (h.tipoAsignatura === 'MEDIO_ANIO') {
                  <span class="tag violet">medio año</span>
                }
              </td>
              <td>{{ h.aporte ?? aporte ?? '—' }}</td>
              <td class="muted">{{ h.profesor || '—' }}</td>
              <td>{{ h.grupos.join(', ') }}</td>
              <td>{{ h.paginas[0] }}–{{ h.paginas[1] }}</td>
              @if (h.omitida) {
                <td colspan="3">
                  <i class="muted">No se guarda: {{ h.omitida }}</i>
                </td>
                <td></td>
              } @else {
                <td>{{ h.filas }}</td>
                <td [class.bad]="h.filas - h.emparejados > 0">{{ h.filas - h.emparejados }}</td>
                <td>{{ h.insumosBajos }}</td>
                <td><button mat-button (click)="verHoja(h.idx)">Ver filas</button></td>
              }
            </tr>
          }
        </table>
      </div>
      @if (hojasOmitidas().length) {
        <details class="omitidas">
          <summary>
            <mat-icon>visibility_off</mat-icon> {{ hojasOmitidas().length }} hojas sin notas de
            insumos, no se guardan <span class="muted">({{ omitidasTxt() }})</span>
          </summary>
          <table class="data-table compact">
            <tr>
              <th>Asignatura</th>
              <th>Profesor</th>
              <th>Págs.</th>
              <th>Motivo</th>
            </tr>
            @for (h of hojasOmitidas(); track h.idx) {
              <tr>
                <td>{{ h.asignatura || '—' }}</td>
                <td class="muted">{{ h.profesor || '—' }}</td>
                <td>{{ h.paginas[0] }}–{{ h.paginas[1] }}</td>
                <td>
                  <i class="muted">{{ h.omitida }}</i>
                </td>
              </tr>
            }
          </table>
        </details>
      }

      <div class="filtros" id="filas">
        <h3>Filas</h3>
        <mat-form-field subscriptSizing="dynamic" class="hoja-sel"
          ><mat-label>Hoja</mat-label>
          <mat-select [value]="hojaSel()" (valueChange)="hojaSel.set($event)">
            <mat-option [value]="null">Todas las hojas</mat-option>
            @for (h of hojasValidas(); track h.idx) {
              <mat-option [value]="h.idx"
                >{{ h.asignatura }} · {{ h.profesor }} ({{ h.grupos.join(', ') }})</mat-option
              >
            }
          </mat-select>
        </mat-form-field>
        <mat-button-toggle-group
          [value]="vista()"
          (change)="vista.set($event.value)"
          aria-label="Filas a mostrar"
        >
          <mat-button-toggle value="atencion">Requieren revisión</mat-button-toggle>
          <mat-button-toggle value="sin">Sin coincidencia</mat-button-toggle>
          <mat-button-toggle value="otro">En otro paralelo</mat-button-toggle>
          <mat-button-toggle value="bajos">Con insumos &lt; 7</mat-button-toggle>
          <mat-button-toggle value="todas">Todas</mat-button-toggle>
        </mat-button-toggle-group>
        <span class="tag info">{{ filasVista().total }} filas</span>
        @if (filasVista().total > PAGE) {
          <span class="pager">
            <button
              mat-icon-button
              [disabled]="pagina() === 0"
              (click)="pagina.set(pagina() - 1)"
              aria-label="Anterior"
            >
              <mat-icon>chevron_left</mat-icon>
            </button>
            {{ pagina() * PAGE + 1 }}–{{ min((pagina() + 1) * PAGE, filasVista().total) }}
            <button
              mat-icon-button
              [disabled]="(pagina() + 1) * PAGE >= filasVista().total"
              (click)="pagina.set(pagina() + 1)"
              aria-label="Siguiente"
            >
              <mat-icon>chevron_right</mat-icon>
            </button>
          </span>
        }
        @if (cargandoFilas()) {
          <small class="muted">cargando…</small>
        }
      </div>
      <div class="table-wrap">
        <table class="data-table compact prev">
          <tr>
            <th>#</th>
            <th>Asignatura</th>
            <th>Alumno (PDF)</th>
            <th>Par.</th>
            <th>Alumno en BD</th>
            <th>Nota</th>
            @for (i of cols; track i) {
              <th>In{{ i }}</th>
            }
            <th>RP</th>
            <th></th>
          </tr>
          @for (f of filasVista().items; track f.idx) {
            <tr [class.nomatch]="!asignado(f)" [class.excl]="excluido(f)">
              <td class="muted">{{ f.idx + 1 }}</td>
              <td class="small">{{ c.hojas[f.hoja].asignatura }}</td>
              <td>{{ f.alumnoPdf }}</td>
              <td>{{ f.grupo }}</td>
              <td>
                @if (asignado(f); as a) {
                  {{ a.nombre }}
                  <small class="muted"
                    >({{ a.curso }} · {{ f.metodo
                    }}{{ f.score < 100 ? ' ' + f.score + '%' : '' }})</small
                  >
                  @if (f.reemplaza) {
                    <small class="warn">reemplaza notas existentes</small>
                  }
                } @else if (!excluido(f)) {
                  <mat-form-field class="search" subscriptSizing="dynamic">
                    <input
                      matInput
                      placeholder="Buscar alumno…"
                      (input)="buscar(f, $any($event.target).value)"
                      aria-label="Buscar alumno en la base"
                    />
                  </mat-form-field>
                  @for (s of sugerencias()[f.idx] ?? []; track s.id) {
                    <button mat-stroked-button class="sug" (click)="asignar(f, s)">
                      {{ s.nombreCompleto }} · {{ s.curso.codigo }}
                    </button>
                  }
                  @if (registro()?.fila !== f.idx) {
                    <button
                      mat-button
                      class="reg-btn"
                      (click)="abrirRegistro(f)"
                      matTooltip="El alumno no existe en la base: créelo con los datos del PDF"
                    >
                      <mat-icon>person_add</mat-icon> Registrar alumno
                    </button>
                  } @else {
                    @let r = registro()!;
                    <form class="reg" (ngSubmit)="registrar(f)" aria-label="Registrar alumno nuevo">
                      <b>Nuevo alumno</b>
                      <mat-form-field subscriptSizing="dynamic"
                        ><mat-label>Apellidos</mat-label>
                        <input matInput name="ap" [(ngModel)]="r.apellidos" required
                      /></mat-form-field>
                      <mat-form-field subscriptSizing="dynamic"
                        ><mat-label>Nombres</mat-label>
                        <input matInput name="nom" [(ngModel)]="r.nombres" required
                      /></mat-form-field>
                      <mat-form-field subscriptSizing="dynamic"
                        ><mat-label>Curso y paralelo</mat-label>
                        <mat-select name="curso" [(ngModel)]="r.cursoCodigo" required>
                          @for (k of cursos(); track k.codigo) {
                            <mat-option [value]="k.codigo">{{ cursoTxt(k) }}</mat-option>
                          }
                        </mat-select></mat-form-field
                      >
                      <mat-form-field subscriptSizing="dynamic"
                        ><mat-label>Cédula (opcional)</mat-label>
                        <input matInput name="ced" [(ngModel)]="r.cedula"
                      /></mat-form-field>
                      <mat-form-field subscriptSizing="dynamic"
                        ><mat-label>Código Esemtia (opcional)</mat-label>
                        <input matInput name="cod" type="number" [(ngModel)]="r.alumnoId"
                      /></mat-form-field>
                      <small class="muted"
                        >Se vinculará en todas las asignaturas de este PDF donde aparece con el
                        mismo nombre.</small
                      >
                      <div class="reg-acc">
                        <button
                          mat-flat-button
                          type="submit"
                          [disabled]="
                            registrando() ||
                            !r.apellidos.trim() ||
                            !r.nombres.trim() ||
                            !r.cursoCodigo
                          "
                        >
                          {{ registrando() ? 'Registrando…' : 'Registrar' }}
                        </button>
                        <button mat-button type="button" (click)="registro.set(null)">
                          Cancelar
                        </button>
                      </div>
                    </form>
                  }
                } @else {
                  <i class="muted">excluida</i>
                }
              </td>
              <td>{{ f.nota }}</td>
              @for (i of cols; track i) {
                <td [class.low]="valor(f, i) !== null && valor(f, i)! < 7">{{ valor(f, i) }}</td>
              }
              <td class="muted">{{ f.rp }}</td>
              <td>
                <button
                  mat-icon-button
                  [title]="excluido(f) ? 'Incluir' : 'Excluir'"
                  [attr.aria-label]="excluido(f) ? 'Incluir fila' : 'Excluir fila'"
                  (click)="toggle(f)"
                >
                  <mat-icon>{{ excluido(f) ? 'undo' : 'block' }}</mat-icon>
                </button>
              </td>
            </tr>
          } @empty {
            @if (!cargandoFilas()) {
              <tr>
                <td colspan="15" class="empty ok-text">Nada que revisar en esta vista ✔</td>
              </tr>
            }
          }
        </table>
      </div>

      <div class="actions">
        @if (busy()) {
          <span class="small"
            >Guardando notas y recalculando fases… puede tardar unos segundos.</span
          >
        }
        <span class="spacer"></span>
        <button mat-button [disabled]="busy()" (click)="descartar()">Descartar</button>
        <button
          mat-flat-button
          [disabled]="busy() || (faltaAporte() && !aporte) || hojasAGuardar() === 0"
          (click)="confirmar()"
        >
          <mat-icon>save</mat-icon> Guardar {{ hojasAGuardar() }} hojas y calcular fases
        </button>
        @if (busy()) {
          <mat-progress-bar mode="indeterminate" />
        }
      </div>
    }`,
  styles: `
    .wizard {
      list-style: none;
      display: flex;
      gap: 8px;
      padding: 0;
      margin: 0 0 18px;
      flex-wrap: wrap;
    }
    .wizard li {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px 6px 6px;
      border-radius: 999px;
      background: #fff;
      border: 1px solid var(--sat-border);
      color: var(--sat-muted);
      font-weight: 600;
      font-size: 13px;
    }
    .wizard span {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #eef1f6;
      font-size: 12px;
      font-weight: 800;
    }
    .wizard li.on {
      border-color: var(--sat-navy-2);
      color: var(--sat-navy);
    }
    .wizard li.on span {
      background: var(--sat-navy-2);
      color: #fff;
    }
    .wizard li.done span {
      background: var(--sat-ok);
      color: #fff;
    }
    .drop {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      text-align: center;
      padding: 44px 20px;
      border: 2px dashed #b9c8de;
      border-radius: 20px;
      background: #fff;
      transition: all 0.15s;
    }
    .drop.over {
      background: #eef4ff;
      border-color: var(--sat-blue);
      transform: scale(1.01);
    }
    .drop p {
      margin: 0 0 8px;
      color: var(--sat-muted);
    }
    .drop b {
      font-size: 17px;
    }
    .drop mat-progress-bar {
      max-width: 360px;
    }
    .dic {
      display: grid;
      place-items: center;
      width: 64px;
      height: 64px;
      border-radius: 20px;
      background: var(--sat-info-bg);
      color: var(--sat-info);
    }
    .dic mat-icon {
      font-size: 34px;
      width: 34px;
      height: 34px;
    }
    .res {
      align-items: center;
      flex-wrap: wrap;
    }
    .res > div {
      flex: 1;
      min-width: 220px;
    }
    .file {
      max-width: 220px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .meta {
      display: flex;
      gap: 8px 24px;
      flex-wrap: wrap;
      margin-bottom: 14px;
      font-size: 13.5px;
    }
    .meta > div {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .meta mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: var(--sat-navy-2);
    }
    .form {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
    }
    .stats {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .stat {
      padding: 6px 12px;
      border-radius: 10px;
      background: var(--sat-surface-2);
      border: 1px solid var(--sat-border);
      font-size: 12.5px;
    }
    .stat b {
      font-size: 14px;
      margin-right: 2px;
    }
    .stat.ok {
      background: var(--sat-ok-bg);
      border-color: #bfe5cb;
      color: var(--sat-ok);
    }
    .stat.bad {
      background: var(--sat-bad-bg);
      border-color: #f6c4c9;
      color: var(--sat-bad);
    }
    .stat.warn {
      background: var(--sat-warn-bg);
      border-color: #f7dfa6;
      color: var(--sat-warn);
    }
    .prev td:nth-child(n + 6) {
      text-align: center;
    }
    .hojas tr.sel {
      background: #eef4ff;
    }
    .nomatch {
      background: #fffaeb;
    }
    .excl {
      opacity: 0.45;
    }
    td.bad {
      color: var(--sat-bad);
      font-weight: 700;
    }
    .warn {
      color: var(--sat-warn);
      font-size: 12.5px;
      display: block;
    }
    .search {
      width: 220px;
    }
    .sug {
      margin: 2px;
      font-size: 11px;
    }
    .small {
      font-size: 12px;
      color: var(--sat-muted);
    }
    .hoja-sel {
      min-width: 260px;
    }
    .pager {
      display: inline-flex;
      align-items: center;
      font-size: 12px;
    }
    .filtros {
      display: flex;
      gap: 12px 16px;
      align-items: center;
      flex-wrap: wrap;
      margin: 24px 0 10px;
    }
    .filtros h3 {
      margin: 0;
    }
    .actions {
      position: sticky;
      bottom: 0;
      z-index: 2;
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 16px -8px 0;
      padding: 12px 8px;
      background: rgba(244, 246, 251, 0.94);
      backdrop-filter: blur(8px);
      border-top: 1px solid var(--sat-border);
      flex-wrap: wrap;
    }
    .actions mat-progress-bar {
      flex-basis: 100%;
    }
    .inl {
      font-size: 16px;
      width: 16px;
      height: 16px;
      vertical-align: -3px;
    }
    .reg-btn {
      font-size: 12px;
      margin-top: 2px;
    }
    .reg {
      display: grid;
      grid-template-columns: repeat(2, minmax(150px, 1fr));
      gap: 8px;
      padding: 12px;
      margin-top: 6px;
      min-width: 340px;
      border: 1px solid var(--sat-border);
      border-radius: 12px;
      background: #fff;
      text-align: left;
    }
    .reg b,
    .reg small,
    .reg-acc {
      grid-column: 1/-1;
    }
    .reg-acc {
      display: flex;
      gap: 8px;
    }
    .multi {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      flex-basis: 100%;
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--sat-info-bg);
      color: var(--sat-info);
      font-size: 13px;
    }
    button.stat {
      font: inherit;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      transition:
        box-shadow 0.15s,
        transform 0.15s;
    }
    button.stat:hover,
    button.stat.on {
      box-shadow: 0 0 0 2px currentColor inset;
    }
    button.stat:focus-visible {
      outline: 2px solid var(--sat-blue);
      outline-offset: 2px;
    }
    button.stat mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .sinpanel {
      margin-top: 12px;
      padding: 12px;
      border: 1px solid #f6c4c9;
      border-radius: 12px;
      background: #fffafa;
    }
    .sinhead {
      margin-bottom: 8px;
      font-size: 13px;
    }
    .hint {
      margin: -4px 0 10px;
      font-size: 12.5px;
    }
    .omitidas {
      margin: 10px 0 0;
      padding: 8px 12px;
      border: 1px dashed var(--sat-border);
      border-radius: 12px;
      background: var(--sat-surface-2);
      font-size: 13px;
    }
    .omitidas summary {
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      color: var(--sat-muted);
      font-weight: 600;
    }
    .omitidas summary mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .omitidas table {
      margin-top: 8px;
    }
    .acc {
      width: 1%;
      white-space: nowrap;
    }
    .del {
      color: #9aa8bc;
    }
    .del:hover {
      color: var(--sat-bad);
    }
    tr.borrando td {
      background: #fff5f6;
    }
    .confirm {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      white-space: normal;
      max-width: 460px;
      font-size: 12.5px;
      color: var(--sat-bad);
    }
  `,
})
export class UploadPage implements OnInit {
  readonly anio = inject(AnioService);
  private api = inject(ApiService);
  private snack = inject(MatSnackBar);
  private auth = inject(AuthService);
  readonly esAdmin = this.auth.isAdmin;
  readonly confirmando = signal<string | null>(null);
  readonly eliminando = signal(false);
  readonly carga = signal<Carga | null>(null);
  readonly busy = signal(false);
  readonly over = signal(false);
  readonly historial = signal<Carga[]>([]);
  readonly resultado = signal<ResultadoCarga | null>(null);
  readonly sugerencias = signal<Partial<Record<number, Alumno[]>>>({});
  readonly excluidas = signal<Set<number>>(new Set());
  readonly hojaSel = signal<number | null>(null);
  readonly vista = signal<Vista>('atencion');
  readonly cols = [1, 2, 3, 4, 5, 6, 7];
  readonly PAGE = PAGE;
  readonly pagina = signal(0);
  readonly cargandoFilas = signal(false);
  readonly filasVista = signal<{ total: number; items: FilaCarga[] }>({ total: 0, items: [] });
  min = Math.min;
  aporte: number | null = null;
  private manual = signal<Record<string, { id: string | null; nombre?: string; curso?: string }>>(
    {},
  );
  private search$ = new Subject<{ f: FilaCarga; q: string }>();
  readonly cursos = signal<CursoInfo[]>([]);
  readonly registro = signal<{
    fila: number;
    apellidos: string;
    nombres: string;
    cursoCodigo: string;
    cedula: string;
    alumnoId: number | null;
  } | null>(null);
  readonly registrando = signal(false);
  readonly panelSin = signal(false);
  readonly sinLista = signal<SinCoincidencia[]>([]);

  readonly hojasValidas = computed(() => (this.carga()?.hojas ?? []).filter((h) => !h.omitida));
  readonly hojasOmitidas = computed(() => (this.carga()?.hojas ?? []).filter((h) => !!h.omitida));
  readonly omitidasTxt = computed(() =>
    [...new Set(this.hojasOmitidas().map((h) => h.asignatura || 'sin asignatura'))].join(', '),
  );
  readonly aportesPdf = computed(() =>
    [
      ...new Set(
        this.hojasValidas()
          .map((h) => h.aporte)
          .filter((a): a is number => !!a),
      ),
    ].sort(),
  );
  /** Solo hace falta elegir aporte si alguna hoja a guardar no lo trae en su encabezado. */
  readonly faltaAporte = computed(() =>
    this.hojasValidas().some((h) => !h.aporte && !this.excluidas().has(h.idx)),
  );
  readonly hojasAGuardar = computed(
    () => this.hojasValidas().filter((h) => !this.excluidas().has(h.idx)).length,
  );

  constructor() {
    // Las filas se piden paginadas al servidor (un PDF de Bachillerato trae ~27.000 filas).
    effect(() => {
      this.hojaSel();
      this.vista();
      this.excluidas();
      untracked(() => this.pagina.set(0));
    });
    effect(() => {
      const c = this.carga(),
        hoja = this.hojaSel(),
        vista = this.vista(),
        ex = this.excluidas(),
        pag = this.pagina();
      if (!c) {
        this.filasVista.set({ total: 0, items: [] });
        return;
      }
      this.cargandoFilas.set(true);
      this.api
        .uploadRows(c.id, { vista, hoja, excluir: [...ex], skip: pag * PAGE, limit: PAGE })
        .subscribe({
          next: (r) => {
            this.filasVista.set(r);
            this.cargandoFilas.set(false);
          },
          error: () => this.cargandoFilas.set(false),
        });
    });
  }

  ngOnInit() {
    this.loadHist();
    this.search$
      .pipe(
        debounceTime(300),
        switchMap(({ f, q }) =>
          this.api.students({ q, size: 6 }).pipe(map((r) => ({ idx: f.idx, items: r.items }))),
        ),
      )
      .subscribe(({ idx, items }) => this.sugerencias.update((s) => ({ ...s, [idx]: items })));
  }

  tri(a: number) {
    return Math.ceil(a / 2);
  }
  loadHist() {
    this.api.uploads().subscribe((h) => this.historial.set(h));
  }
  eliminar(u: Carga) {
    this.eliminando.set(true);
    const req =
      u.estado === 'PROCESADA' ? this.api.deleteUpload(u.id) : this.api.discardUpload(u.id);
    req.subscribe({
      next: (r: any) => {
        this.eliminando.set(false);
        this.confirmando.set(null);
        this.loadHist();
        const msg =
          r && u.estado === 'PROCESADA'
            ? `PDF eliminado: ${r.eliminadas} notas quitadas, ${r.restauradas} restauradas; fases recalculadas (${r.recalculados} asignaturas de alumnos)`
            : 'Carga eliminada';
        this.snack.open(msg, 'OK', { duration: 5000 });
      },
      error: () => this.eliminando.set(false), // el interceptor ya muestra el motivo
    });
  }
  drop(e: DragEvent) {
    e.preventDefault();
    this.over.set(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) this.send(f);
  }
  pick(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f) this.send(f);
    input.value = '';
  }

  send(file: File) {
    this.busy.set(true);
    this.resultado.set(null);
    this.api.upload(file).subscribe({
      next: (c) => {
        this.carga.set(c);
        this.aporte = c.aporte;
        this.manual.set({});
        this.excluidas.set(new Set());
        this.hojaSel.set(null);
        this.vista.set('atencion');
        this.busy.set(false);
        this.panelSin.set(false);
      },
      error: () => this.busy.set(false),
    });
  }

  toggleHoja(h: HojaCarga) {
    this.excluidas.update((s) => {
      const n = new Set(s);
      if (n.has(h.idx)) n.delete(h.idx);
      else n.add(h.idx);
      return n;
    });
  }
  verHoja(idx: number) {
    this.hojaSel.set(idx);
    this.vista.set('todas');
  }

  valor(f: FilaCarga, n: number): number | null {
    return f.insumos.find((i) => i.n === n)?.valor ?? null;
  }
  excluido(f: FilaCarga) {
    const m = this.manual()[f.idx];
    return !!m && m.id === null;
  }
  asignado(f: FilaCarga): { nombre: string; curso: string } | null {
    const m = this.manual()[f.idx];
    if (m) return m.id ? { nombre: m.nombre!, curso: m.curso! } : null;
    return f.studentId ? { nombre: f.alumnoBd!, curso: f.cursoBd! } : null;
  }
  toggle(f: FilaCarga) {
    this.manual.update((m) => {
      const c = { ...m };
      if (this.excluido(f)) delete c[f.idx];
      else c[f.idx] = { id: null };
      return c;
    });
  }
  buscar(f: FilaCarga, q: string) {
    if (q.length >= 3) this.search$.next({ f, q });
  }
  asignar(f: FilaCarga, s: Alumno) {
    this.manual.update((m) => ({
      ...m,
      [f.idx]: { id: s.id, nombre: s.nombreCompleto, curso: s.curso.codigo },
    }));
  }

  toggleSin() {
    if (this.panelSin()) {
      this.panelSin.set(false);
      return;
    }
    this.cargarSin();
    this.panelSin.set(true);
  }
  private cargarSin() {
    const c = this.carga();
    if (c) this.api.sinCoincidencia(c.id).subscribe((l) => this.sinLista.set(l));
  }
  /** Filtra la tabla de filas y la lleva a la vista. */
  verFilas(v: Vista) {
    this.hojaSel.set(null);
    this.vista.set(v);
    setTimeout(() =>
      document.getElementById('filas')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }
  cursoTxt(k: CursoInfo) {
    return `${gradoLabel(k)} · ${paraleloLabel(k)}`;
  }
  abrirRegistro(f: FilaCarga) {
    const [ap, nom] = f.alumnoPdf.split(',').map((x) => x.trim());
    const h = this.carga()!.hojas[f.hoja];
    const abrir = (cs: CursoInfo[]) => {
      // Curso sugerido: el grado de la hoja y el paralelo de la fila.
      const g = (f.grupo || '').toUpperCase();
      const sug = cs.find(
        (k) =>
          k.grado === String(h.curso).trim() && (k.paralelo === g || k.paralelo.endsWith(' ' + g)),
      );
      this.registro.set({
        fila: f.idx,
        apellidos: ap ?? '',
        nombres: nom ?? '',
        cursoCodigo: sug?.codigo ?? '',
        cedula: '',
        alumnoId: null,
      });
    };
    if (this.cursos().length) abrir(this.cursos());
    else
      this.api.cursos().subscribe((cs) => {
        this.cursos.set(cs);
        abrir(cs);
      });
  }
  registrar(f: FilaCarga) {
    const r = this.registro(),
      c = this.carga();
    if (!r || !c) return;
    this.registrando.set(true);
    this.api.registrarAlumno(c.id, { ...r, alumnoId: r.alumnoId || null }).subscribe({
      next: (res) => {
        this.registrando.set(false);
        this.registro.set(null);
        this.snack.open(
          `${res.alumno.nombreCompleto} registrado y vinculado en ${res.filasVinculadas} asignatura(s)`,
          'OK',
          { duration: 5000 },
        );
        this.api.getUpload(c.id).subscribe((u) => this.carga.set(u)); // refresca contadores y filas
        if (this.panelSin()) this.cargarSin();
      },
      error: (e) => {
        this.registrando.set(false);
        if (e?.status === 404 && /Carga/.test(e?.error?.detail ?? '')) this.previaPerdida();
      },
    });
  }

  /** La vista previa ya no existe en el servidor (fue descartada en otra pestaña o por otro usuario). */
  private previaPerdida() {
    this.carga.set(null);
    this.registro.set(null);
    this.panelSin.set(false);
    this.loadHist();
    this.snack.open(
      'Esta vista previa ya no existe (fue descartada). No se guardó nada: vuelva a subir el PDF.',
      'OK',
      { duration: 8000 },
    );
  }

  confirmar() {
    const c = this.carga()!;
    const asignaciones: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(this.manual())) asignaciones[k] = v.id;
    this.busy.set(true);
    this.api
      .confirmUpload(c.id, {
        aporte: this.aporte ?? this.aportesPdf()[0] ?? 1,
        asignaciones,
        excluirHojas: [...this.excluidas()],
      })
      .subscribe({
        next: (r) => {
          this.resultado.set(r);
          this.carga.set(null);
          this.busy.set(false);
          this.loadHist();
          this.snack.open('Notas guardadas', 'OK', { duration: 3000 });
        },
        error: (e) => {
          this.busy.set(false);
          if (e?.status === 404) this.previaPerdida();
        },
      });
  }
  descartar() {
    const c = this.carga();
    if (c)
      this.api.discardUpload(c.id).subscribe(() => {
        this.carga.set(null);
        this.loadHist();
      });
  }
}
