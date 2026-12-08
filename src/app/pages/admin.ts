import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Asignatura, ROL_LABEL, ROLES, Rol, UsuariosVariosRes } from '../core/models';
import { AnioLectivo, AnioService, MESES } from '../core/anio.service';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-admin',
  imports: [
    DatePipe,
    JsonPipe,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTabsModule,
  ],
  template: ` <div class="page-head">
      <div class="titles">
        <h1>Administración</h1>
        <p>Accesos, asignaturas, parámetros del cálculo de fases y el modelo de evidencias.</p>
      </div>
    </div>
    <div class="panel tabs">
      <mat-tab-group
        mat-stretch-tabs="false"
        [selectedIndex]="inicial"
        (selectedTabChange)="tab($event.index)"
      >
        <mat-tab label="Años lectivos">
          <p class="muted">
            Cada año lectivo guarda su propio historial de alumnos, notas, alertas y tareas. Defina
            en qué mes empieza y en qué mes del año siguiente termina.
            <b>Cerrar un año es definitivo:</b> sus datos quedan congelados (solo consulta) y no se
            puede volver a abrir.
          </p>
          <div class="table-wrap">
            <table class="data-table">
              <tr>
                <th>Año lectivo</th>
                <th>Período</th>
                <th>Estado</th>
                <th>Alumnos</th>
                <th>Notas</th>
                <th>Alertas</th>
                <th></th>
              </tr>
              @for (y of anio.anios(); track y.codigo) {
                <tr>
                  <td>
                    <b>{{ y.codigo }}</b>
                    @if (y.vigente) {
                      <span class="tag ok">vigente</span>
                    }
                  </td>
                  <td>
                    @if (editando() === y.codigo) {
                      <span class="meses">
                        <mat-select
                          class="mes"
                          [(ngModel)]="ed.mesInicio"
                          aria-label="Mes de inicio"
                        >
                          @for (m of meses; track $index) {
                            <mat-option [value]="$index + 1">{{ m }}</mat-option>
                          }
                        </mat-select>
                        {{ y.anioInicio }} –
                        <mat-select class="mes" [(ngModel)]="ed.mesFin" aria-label="Mes de fin">
                          @for (m of meses; track $index) {
                            <mat-option [value]="$index + 1">{{ m }}</mat-option>
                          }
                        </mat-select>
                        {{ y.anioInicio + 1 }}
                      </span>
                    } @else {
                      {{ anio.rango(y) }}
                    }
                  </td>
                  <td>
                    @if (y.estado === 'CERRADO') {
                      <span class="tag"><mat-icon class="ic">lock</mat-icon> Cerrado</span>
                      <small class="sub"
                        >{{ y.cerradoEn | date: 'mediumDate' }} · {{ y.cerradoPor }}</small
                      >
                    } @else {
                      <span class="tag info">Abierto</span>
                    }
                  </td>
                  <td>
                    {{ y.resumen?.alumnos ?? '—' }}
                    @if (y.resumen?.retirados) {
                      <small class="sub">{{ y.resumen!.retirados }} retirados</small>
                    }
                  </td>
                  <td>{{ y.resumen?.notas ?? '—' }}</td>
                  <td>{{ y.resumen?.alertas ?? '—' }}</td>
                  <td class="acc">
                    @if (y.estado === 'ABIERTO') {
                      @if (editando() === y.codigo) {
                        <button mat-flat-button (click)="guardarMeses(y.codigo)">Guardar</button>
                        <button mat-button (click)="editando.set(null)">Cancelar</button>
                      } @else {
                        <button mat-button (click)="editar(y)">
                          <mat-icon>edit_calendar</mat-icon> Meses
                        </button>
                        <button
                          mat-button
                          class="danger"
                          (click)="cierre.set(y.codigo); fraseCierre = ''"
                        >
                          <mat-icon>lock</mat-icon> Cerrar año
                        </button>
                      }
                    }
                  </td>
                </tr>
              }
            </table>
          </div>

          @if (cierre(); as c) {
            <section class="peligro">
              <div class="ph">
                <mat-icon>lock</mat-icon>
                <div>
                  <h3>Cerrar el año lectivo {{ c }}</h3>
                  <p>
                    Después del cierre no se podrán subir ni corregir notas, confirmar tareas de las
                    fases, decidir evidencias, importar alumnos ni cambiar retiros de este año. Todo
                    queda guardado como historial y se puede seguir consultando y exportando.
                    <b>No se puede reabrir.</b>
                  </p>
                </div>
              </div>
              <div class="row">
                <mat-form-field subscriptSizing="dynamic"
                  ><mat-label>Escriba {{ c }} para confirmar</mat-label>
                  <input matInput [(ngModel)]="fraseCierre" autocomplete="off"
                /></mat-form-field>
                <button
                  mat-flat-button
                  class="btn-bad"
                  [disabled]="fraseCierre.trim() !== c || busy()"
                  (click)="cerrar(c)"
                >
                  <mat-icon>lock</mat-icon> Cerrar definitivamente
                </button>
                <button mat-button (click)="cierre.set(null)">Cancelar</button>
              </div>
            </section>
          }

          <section class="nuevo">
            <h3><mat-icon>add_circle</mat-icon> Nuevo año lectivo: {{ siguiente() }}</h3>
            <p class="muted">
              Siempre se crea el año siguiente al último. Puede crearlo antes de cerrar el actual
              para ir importando los alumnos.
            </p>
            <div class="row">
              <mat-form-field
                ><mat-label>Empieza en</mat-label>
                <mat-select [(ngModel)]="nuevoAnio.mesInicio">
                  @for (m of meses; track $index) {
                    <mat-option [value]="$index + 1">{{ m }} {{ siguienteInicio() }}</mat-option>
                  }
                </mat-select></mat-form-field
              >
              <mat-form-field
                ><mat-label>Termina en</mat-label>
                <mat-select [(ngModel)]="nuevoAnio.mesFin">
                  @for (m of meses; track $index) {
                    <mat-option [value]="$index + 1"
                      >{{ m }} {{ siguienteInicio() + 1 }}</mat-option
                    >
                  }
                </mat-select></mat-form-field
              >
              <button
                mat-flat-button
                (click)="crearAnio()"
                [disabled]="busy() || nuevoAnio.mesFin >= nuevoAnio.mesInicio"
              >
                Crear {{ siguiente() }}
              </button>
            </div>
            @if (nuevoAnio.mesFin >= nuevoAnio.mesInicio) {
              <small class="bad"
                >El mes de fin (del año siguiente) debe ser anterior al mes de inicio.</small
              >
            }
          </section>
        </mat-tab>

        <mat-tab label="Usuarios">
          <p class="muted">
            Solo los correos @{{ auth.config()?.dominio || 'uets.edu.ec' }} de esta lista pueden
            ingresar, con el rol asignado. El nombre se toma de Google en el primer ingreso.
          </p>
          <div class="chips">
            <button
              type="button"
              class="chip"
              [class.on]="!filtroRol()"
              (click)="filtroRol.set(null)"
            >
              Todos <b>{{ users().length }}</b>
            </button>
            @for (r of roles; track r) {
              <button
                type="button"
                class="chip"
                [class.on]="filtroRol() === r"
                (click)="filtroRol.set(r)"
              >
                {{ rolLabel[r] }} <b>{{ porRol()[r] || 0 }}</b>
              </button>
            }
          </div>
          <section class="bulk">
            <h3><mat-icon>group_add</mat-icon> Agregar varios correos con un rol</h3>
            <div class="row top">
              <mat-form-field class="grow">
                <mat-label>Correos (uno por línea, o separados por coma)</mat-label>
                <textarea matInput rows="4" [(ngModel)]="varios.texto"></textarea>
              </mat-form-field>
              <div class="col">
                <mat-form-field>
                  <mat-label>Rol</mat-label>
                  <mat-select [(ngModel)]="varios.rol">
                    @for (r of roles; track r) {
                      <mat-option [value]="r">{{ rolLabel[r] }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <button
                  mat-flat-button
                  (click)="crearVarios()"
                  [disabled]="!varios.texto.trim() || busy()"
                >
                  Agregar correos
                </button>
              </div>
            </div>
            @if (variosRes(); as v) {
              <div class="bulk-res">
                @if (v.creados.length) {
                  <p class="ok">
                    <mat-icon>check_circle</mat-icon> Agregados ({{ v.creados.length }}):
                    {{ v.creados.join(', ') }}
                  </p>
                }
                @if (v.existentes.length) {
                  <p>
                    <mat-icon>info</mat-icon> Ya estaban en la lista (no se cambiaron; cambie su rol
                    en la tabla si hace falta):
                    @for (e of v.existentes; track e.email) {
                      <span class="tag">{{ e.email }} · {{ rolLabel[e.rol] || e.rol }}</span>
                    }
                  </p>
                }
                @if (v.invalidos.length) {
                  <p class="bad">
                    <mat-icon>error</mat-icon> No válidos (deben ser &#64;{{
                      auth.config()?.dominio || 'uets.edu.ec'
                    }}): {{ v.invalidos.join(', ') }}
                  </p>
                }
              </div>
            }
          </section>
          <h3 class="sub">Agregar un correo</h3>
          <div class="row">
            <mat-form-field
              ><mat-label>Correo institucional</mat-label><input matInput [(ngModel)]="nuevo.email"
            /></mat-form-field>
            <mat-form-field
              ><mat-label>Nombre</mat-label><input matInput [(ngModel)]="nuevo.nombre"
            /></mat-form-field>
            <mat-form-field
              ><mat-label>Rol</mat-label
              ><mat-select [(ngModel)]="nuevo.rol">
                @for (r of roles; track r) {
                  <mat-option [value]="r">{{ rolLabel[r] }}</mat-option>
                }
              </mat-select></mat-form-field
            >
            <button mat-flat-button (click)="crear()" [disabled]="!nuevo.email">Agregar</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <tr>
                <th>Correo</th>
                <th>Nombre</th>
                <th>Rol</th>
                <th>Activo</th>
                <th>Último acceso</th>
                <th></th>
              </tr>
              @for (u of usuariosVisibles(); track u.id) {
                <tr>
                  <td>
                    {{ u.email }}
                    @if (u.fake) {
                      <span class="tag warn">prueba</span>
                    }
                  </td>
                  <td>{{ u.nombre }}</td>
                  <td>
                    <mat-select
                      class="sel"
                      [value]="u.rol"
                      (selectionChange)="upd(u.id, { rol: $event.value })"
                    >
                      @for (r of roles; track r) {
                        <mat-option [value]="r">{{ rolLabel[r] }}</mat-option>
                      }
                    </mat-select>
                  </td>
                  <td>
                    <mat-slide-toggle
                      [checked]="u.activo"
                      (change)="upd(u.id, { activo: $event.checked })"
                    />
                  </td>
                  <td>{{ u.ultimoAcceso | date: 'short' }}</td>
                  <td>
                    <button mat-icon-button (click)="borrar(u.id, u.email)">
                      <mat-icon>delete</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </table>
          </div>
        </mat-tab>

        <mat-tab label="Asignaturas">
          <p class="muted">
            Las asignaturas se crean al cargar notas. Marque las de <b>medio año</b> (aportes 1–3, 5
            fases, refuerzo Anexo 22 al cierre). Cambiar el tipo recalcula las alertas.
          </p>
          <div class="table-wrap">
            <table class="data-table">
              <tr>
                <th>Asignatura</th>
                <th>Tipo</th>
              </tr>
              @for (s of subjects(); track s.id) {
                <tr>
                  <td>{{ s.nombre }}</td>
                  <td>
                    <mat-select
                      class="sel"
                      [value]="s.tipo"
                      (selectionChange)="tipo(s, $event.value)"
                    >
                      <mat-option value="ANUAL">Anual</mat-option
                      ><mat-option value="MEDIO_ANIO">Medio año</mat-option>
                    </mat-select>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td>Aún no hay asignaturas.</td>
                </tr>
              }
            </table>
          </div>
        </mat-tab>

        <mat-tab label="Parámetros">
          @if (params(); as p) {
            <div class="col">
              <mat-form-field
                ><mat-label>Umbral de bajo rendimiento</mat-label
                ><input matInput type="number" step="0.01" [(ngModel)]="p.umbral"
              /></mat-form-field>
              <mat-form-field
                ><mat-label>Días para marcar una fase como vencida</mat-label
                ><input matInput type="number" [(ngModel)]="p.diasInobservancia"
              /></mat-form-field>
              <mat-form-field
                ><mat-label>Confianza mínima del modelo (si es menor se usan reglas)</mat-label
                ><input matInput type="number" step="0.05" [(ngModel)]="p.umbralConfianzaModelo"
              /></mat-form-field>
              <button mat-flat-button (click)="guardarParams()">Guardar</button>
            </div>
          }
        </mat-tab>

        <mat-tab label="Modelo de evidencias">
          @if (ml(); as m) {
            <p>
              Decisiones humanas que coincidieron con el modelo: <b>{{ m.coincidencias }}</b> ·
              discrepancias: <b>{{ m.discrepancias }}</b>. Al reentrenar se usan el dataset semilla
              + todas las decisiones registradas.
            </p>
            <button mat-flat-button (click)="retrain()" [disabled]="busy()">
              <mat-icon>model_training</mat-icon> Reentrenar ahora
            </button>
            <div class="table-wrap">
              <table class="data-table">
                <tr>
                  <th>Versión</th>
                  <th>Fecha</th>
                  <th>Ejemplos (semilla + decisiones)</th>
                  <th>Accuracy</th>
                  <th>F1</th>
                  <th>Activo</th>
                </tr>
                @for (v of m.modelos; track v.version) {
                  <tr>
                    <td>{{ v.version }}</td>
                    <td>{{ v.creadoEn | date: 'short' }}</td>
                    <td>{{ v.ejemplosSemilla }} + {{ v.ejemplosDecisiones }}</td>
                    <td>{{ v.metricas?.accuracy }}</td>
                    <td>{{ v.metricas?.f1 }}</td>
                    <td>
                      @if (v.activo) {
                        <b>Activo</b>
                      } @else {
                        <button mat-button (click)="activar(v.version)">Activar</button>
                      }
                    </td>
                  </tr>
                }
              </table>
            </div>
          }
        </mat-tab>

        <mat-tab label="Checklist de fases">
          <p class="muted">
            Acciones a confirmar por fase según el instructivo (anual y medio año).
          </p>
          @if (rules(); as r) {
            @for (tipo of ['ANUAL', 'MEDIO_ANIO']; track tipo) {
              <h3>{{ tipo === 'ANUAL' ? 'Asignaturas anuales' : 'Asignaturas de medio año' }}</h3>
              <div class="table-wrap">
                <table class="data-table">
                  <tr>
                    <th>Fase</th>
                    <th>Responsable</th>
                    <th>Acción</th>
                    <th>Anexo</th>
                    <th>Obligatorio</th>
                  </tr>
                  @for (f of objectKeys(r[tipo]); track f) {
                    @for (it of r[tipo][f]; track it.key) {
                      <tr>
                        <td>{{ f }}</td>
                        <td>{{ it.actor }}</td>
                        <td>{{ it.descripcion }}</td>
                        <td>{{ it.anexo }}</td>
                        <td>{{ it.obligatorio ? 'Sí' : 'Condicional' }}</td>
                      </tr>
                    }
                  }
                </table>
              </div>
            }
          }
        </mat-tab>

        <mat-tab label="Importar alumnos">
          <p class="muted">
            Suba el Excel de alumnos/representantes (mismo formato de Esemtia). Se importa en el año
            lectivo <b>{{ anio.seleccionado() }}</b> y actualiza por “Alumno Id” (base
            {{ auth.config()?.baseDatos }}). Ningún alumno se borra: sus notas, alertas y tareas se
            conservan.
          </p>
          @if (anio.cerrado()) {
            <div class="banner warn">
              <mat-icon>lock</mat-icon>
              <div>
                El año {{ anio.seleccionado() }} está cerrado: no se pueden importar alumnos. Cambie
                de año en la barra superior.
              </div>
            </div>
          } @else {
            <mat-slide-toggle [(ngModel)]="marcarRetirados"
              >Marcar como <b>retirados</b> a los alumnos de {{ anio.seleccionado() }} que no
              aparecen en este Excel</mat-slide-toggle
            >
            <p class="muted small">
              Use esta opción solo con el listado completo del colegio. Si un alumno vuelve a
              aparecer en una importación posterior, se reactiva.
            </p>
            <button mat-flat-button (click)="xl.click()" [disabled]="busy()">
              <mat-icon>upload</mat-icon> Seleccionar .xlsx
            </button>
          }
          <input
            #xl
            type="file"
            hidden
            accept=".xlsx"
            (change)="importar($any($event.target).files[0])"
          />
          @if (importRes(); as r) {
            <div class="banner ok">
              <mat-icon>task_alt</mat-icon>
              <div>
                Leídos {{ r.leidos }} alumnos en {{ r.cursos }} cursos: {{ r.insertados }} nuevos,
                {{ r.actualizados }} actualizados.
                @if (r.retirados) {
                  <b>{{ r.retirados }} marcados como retirados.</b>
                } @else if (r.noEstanEnExcel) {
                  {{ r.noEstanEnExcel }} alumnos del año no aparecen en el Excel (no se marcaron
                  como retirados).
                }
                @if (r.reactivados) {
                  {{ r.reactivados }} reactivados.
                }
              </div>
            </div>
          }
        </mat-tab>

        <mat-tab label="Auditoría">
          <div class="table-wrap">
            <table class="data-table">
              <tr>
                <th>Fecha</th>
                <th>Usuario</th>
                <th>Acción</th>
                <th>Entidad</th>
                <th>Detalle</th>
              </tr>
              @for (a of audit(); track a.id) {
                <tr>
                  <td>{{ a.en | date: 'short' }}</td>
                  <td>{{ a.usuario }}</td>
                  <td>{{ a.accion }}</td>
                  <td>{{ a.entidad }}</td>
                  <td class="det">{{ a.detalle | json }}</td>
                </tr>
              }
            </table>
          </div>
        </mat-tab>

        @if (esPruebas()) {
          <mat-tab label="Pruebas">
            <section class="peligro">
              <div class="ph">
                <mat-icon>restart_alt</mat-icon>
                <div>
                  <h3>Restaurar base de pruebas</h3>
                  <p>
                    Solo existe en el entorno de pruebas (<b>{{ auth.config()?.baseDatos }}</b
                    >). Deja la base lista para volver a cargar notas desde cero.
                  </p>
                </div>
              </div>
              <div class="cols2">
                <div>
                  <b class="bad">Se borra</b>
                  <ul>
                    <li>Todas las notas cargadas (todos los aportes)</li>
                    <li>Historial de cargas y de correcciones</li>
                    <li>Alertas, fases y confirmaciones del checklist (con sus anexos adjuntos)</li>
                    <li>Insumos bajos y sus decisiones de evidencia</li>
                  </ul>
                </div>
                <div>
                  <b class="ok">Se conserva</b>
                  <ul>
                    <li>Alumnos y representantes</li>
                    <li>Asignaturas (y si son anuales o de medio año)</li>
                    <li>Usuarios, parámetros y checklist de fases</li>
                    <li>Modelo de evidencias y auditoría</li>
                  </ul>
                </div>
              </div>
              <div class="row">
                <mat-form-field subscriptSizing="dynamic"
                  ><mat-label>Escriba BORRAR para confirmar</mat-label>
                  <input matInput [(ngModel)]="fraseRestore" autocomplete="off"
                /></mat-form-field>
                <button
                  mat-flat-button
                  class="btn-bad"
                  [disabled]="fraseRestore !== 'BORRAR' || busy()"
                  (click)="restaurar()"
                >
                  <mat-icon>delete_forever</mat-icon>
                  {{ busy() ? 'Borrando…' : 'Borrar todas las notas' }}
                </button>
              </div>
              @if (restoreRes(); as r) {
                <div class="banner ok">
                  <mat-icon>task_alt</mat-icon>
                  <div>
                    Base restaurada: {{ r.borrados['grades'] }} notas,
                    {{ r.borrados['alerts'] }} alertas y {{ r.borrados['grade_uploads'] }} cargas
                    eliminadas.
                  </div>
                </div>
              }
            </section>
          </mat-tab>
        }
      </mat-tab-group>
    </div>`,
  styles: `
    .tabs {
      padding: 4px 20px 20px;
    }
    .meses {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .mes {
      width: 120px;
    }
    .sub {
      display: block;
      color: var(--sat-muted);
      font-size: 12px;
      margin-top: 2px;
    }
    .ic {
      font-size: 14px;
      width: 14px;
      height: 14px;
      vertical-align: -2px;
    }
    .acc {
      white-space: nowrap;
      text-align: right;
    }
    .danger {
      color: var(--sat-bad);
    }
    .nuevo {
      margin-top: 20px;
      padding: 16px 20px;
      border: 1px dashed var(--sat-border);
      border-radius: 14px;
      max-width: 860px;
    }
    .nuevo h3 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
    }
    .nuevo h3 mat-icon {
      color: var(--sat-blue);
    }
    .small {
      font-size: 12.5px;
      margin: 4px 0 12px;
    }
    .bad {
      color: var(--sat-bad);
    }
    .row {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .row .mat-mdc-form-field {
      flex: 1;
      min-width: 200px;
    }
    .row.top {
      align-items: flex-start;
    }
    .row .grow {
      flex: 3;
    }
    .row .col {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
      min-width: 220px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 8px 0 16px;
    }
    .chip {
      border: 1px solid var(--mat-sys-outline-variant, #ccc);
      background: transparent;
      border-radius: 999px;
      padding: 4px 12px;
      cursor: pointer;
      font: inherit;
      color: inherit;
    }
    .chip.on {
      background: var(--mat-sys-primary, #0d3b66);
      border-color: transparent;
      color: var(--mat-sys-on-primary, #fff);
    }
    .bulk {
      border: 1px dashed var(--mat-sys-outline-variant, #ccc);
      border-radius: 12px;
      padding: 12px 16px 4px;
      margin-bottom: 16px;
    }
    .bulk h3,
    h3.sub {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 4px 0 12px;
      font-size: 1rem;
    }
    .bulk-res p {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin: 4px 0;
    }
    .bulk-res .ok {
      color: var(--sat-ok);
    }
    .bulk-res .bad {
      color: var(--sat-bad);
    }
    .col {
      display: flex;
      flex-direction: column;
      max-width: 460px;
      margin-top: 16px;
    }
    .table-wrap {
      box-shadow: none;
      margin-top: 8px;
    }
    .sel {
      width: 170px;
    }
    .muted {
      margin: 16px 0 12px;
    }
    .det {
      font-family: ui-monospace, monospace;
      font-size: 11px;
      max-width: 420px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    pre {
      background: var(--sat-surface-2);
      padding: 12px;
      border-radius: 10px;
      overflow: auto;
      font-size: 12px;
    }
    .peligro {
      margin-top: 16px;
      border: 1px solid #f6c4c9;
      border-left: 5px solid var(--sat-bad);
      border-radius: 14px;
      padding: 16px 20px;
      background: #fffafa;
      max-width: 860px;
    }
    .ph {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }
    .ph > mat-icon {
      color: var(--sat-bad);
      margin-top: 2px;
    }
    .ph h3 {
      margin: 0;
    }
    .ph p {
      margin: 4px 0 0;
      color: var(--sat-muted);
    }
    .cols2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 12px;
      margin: 14px 0;
      font-size: 13.5px;
    }
    .cols2 ul {
      margin: 6px 0 0;
      padding-left: 18px;
    }
    .cols2 .bad {
      color: var(--sat-bad);
    }
    .cols2 .ok {
      color: var(--sat-ok);
    }
  `,
})
export class AdminPage implements OnInit {
  private api = inject(ApiService);
  private snack = inject(MatSnackBar);
  readonly auth = inject(AuthService);
  readonly roles = ROLES;
  readonly rolLabel = ROL_LABEL;
  readonly users = signal<any[]>([]);
  readonly filtroRol = signal<Rol | null>(null);
  readonly porRol = computed(() => {
    const n: Record<string, number> = {};
    for (const u of this.users()) n[u.rol] = (n[u.rol] || 0) + 1;
    return n;
  });
  readonly usuariosVisibles = computed(() => {
    const f = this.filtroRol();
    return f ? this.users().filter((u) => u.rol === f) : this.users();
  });
  varios: { texto: string; rol: Rol } = { texto: '', rol: 'DECE' };
  readonly variosRes = signal<UsuariosVariosRes | null>(null);
  readonly subjects = signal<Asignatura[]>([]);
  readonly params = signal<any>(null);
  readonly ml = signal<any>(null);
  readonly rules = signal<any>(null);
  readonly audit = signal<any[]>([]);
  readonly importRes = signal<any>(null);
  readonly busy = signal(false);
  nuevo = { email: '', nombre: '', rol: 'DPEI' };
  fraseRestore = '';
  readonly restoreRes = signal<{ baseDatos: string; borrados: Record<string, number> } | null>(
    null,
  );
  readonly esPruebas = computed(() => this.auth.config()?.env === 'dev');
  objectKeys = Object.keys;
  readonly anio = inject(AnioService);
  readonly meses = MESES;
  readonly inicial = inject(ActivatedRoute).snapshot.queryParamMap.get('tab') === 'anios' ? 0 : 1;
  readonly editando = signal<string | null>(null);
  readonly cierre = signal<string | null>(null);
  ed = { mesInicio: 9, mesFin: 7 };
  fraseCierre = '';
  marcarRetirados = false;
  readonly siguienteInicio = computed(() => {
    const a = this.anio.anios();
    return a.length ? Math.max(...a.map((y) => y.anioInicio)) + 1 : new Date().getFullYear();
  });
  readonly siguiente = computed(() => `${this.siguienteInicio()}-${this.siguienteInicio() + 1}`);
  nuevoAnio = { mesInicio: 9, mesFin: 7 };

  ngOnInit() {
    this.anio.cargar(true);
    if (this.inicial === 1) this.loadUsers();
    if (!this.auth.config()) this.auth.loadConfig();
  }
  tab(i: number) {
    if (i === 0) this.anio.cargar(true);
    if (i === 1) this.loadUsers();
    if (i === 2) this.api.subjects().subscribe((s) => this.subjects.set(s));
    if (i === 3) this.api.params().subscribe((p) => this.params.set(p));
    if (i === 4) this.api.models().subscribe((m) => this.ml.set(m));
    if (i === 5) this.api.rules().subscribe((r) => this.rules.set(r));
    if (i === 7) this.api.audit().subscribe((a) => this.audit.set(a));
  }

  // ----- Años lectivos -----
  editar(y: AnioLectivo) {
    this.ed = { mesInicio: y.mesInicio, mesFin: y.mesFin };
    this.editando.set(y.codigo);
  }
  guardarMeses(c: string) {
    this.anio.editar(c, this.ed.mesInicio, this.ed.mesFin).subscribe(() => {
      this.editando.set(null);
      this.anio.cargar(true);
      this.snack.open(`Meses de ${c} actualizados`, 'OK', { duration: 2500 });
    });
  }
  crearAnio() {
    this.busy.set(true);
    this.anio.crear(this.nuevoAnio.mesInicio, this.nuevoAnio.mesFin).subscribe({
      next: (y) => {
        this.busy.set(false);
        this.anio.cargar(true);
        this.snack.open(`Año lectivo ${y.codigo} creado`, 'OK', { duration: 3000 });
      },
      error: () => this.busy.set(false),
    });
  }
  cerrar(c: string) {
    this.busy.set(true);
    this.anio.cerrar(c, this.fraseCierre).subscribe({
      next: () => {
        this.busy.set(false);
        this.cierre.set(null);
        this.fraseCierre = '';
        this.anio.cargar(true);
        this.snack.open(`Año lectivo ${c} cerrado`, 'OK', { duration: 4000 });
      },
      error: () => this.busy.set(false),
    });
  }
  loadUsers() {
    this.api.users().subscribe((u) => this.users.set(u));
  }
  crear() {
    this.api.createUser(this.nuevo).subscribe(() => {
      this.nuevo = { email: '', nombre: '', rol: 'DPEI' };
      this.loadUsers();
    });
  }
  crearVarios() {
    this.busy.set(true);
    this.api.createUsersBulk(this.varios.texto, this.varios.rol).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.variosRes.set(r);
        this.varios.texto = r.invalidos.join('\n'); // deja solo los que hay que corregir
        this.loadUsers();
      },
      error: () => this.busy.set(false),
    });
  }
  upd(id: string, ch: any) {
    this.api
      .updateUser(id, ch)
      .subscribe({ next: () => this.loadUsers(), error: () => this.loadUsers() });
  }
  borrar(id: string, email: string) {
    if (confirm(`¿Eliminar el acceso de ${email}?`))
      this.api.deleteUser(id).subscribe(() => this.loadUsers());
  }
  tipo(s: Asignatura, t: string) {
    this.api
      .setSubjectType(s.id, t)
      .subscribe(() =>
        this.snack.open('Tipo actualizado y alertas recalculadas', 'OK', { duration: 3000 }),
      );
  }
  guardarParams() {
    this.api.saveParams(this.params()).subscribe((p) => {
      this.params.set(p);
      this.snack.open('Parámetros guardados', 'OK', { duration: 2500 });
    });
  }
  retrain() {
    this.busy.set(true);
    this.api.retrain().subscribe({
      next: () => {
        this.busy.set(false);
        this.tab(3);
      },
      error: () => this.busy.set(false),
    });
  }
  activar(v: string) {
    this.api.activateModel(v).subscribe(() => this.tab(3));
  }
  restaurar() {
    this.busy.set(true);
    this.api.restoreTestDb(this.fraseRestore).subscribe({
      next: (r) => {
        this.restoreRes.set(r);
        this.fraseRestore = '';
        this.busy.set(false);
        this.snack.open('Base de pruebas restaurada', 'OK', { duration: 4000 });
      },
      error: () => this.busy.set(false),
    });
  }
  importar(f: File) {
    if (!f) return;
    this.busy.set(true);
    this.api.importStudents(f, this.marcarRetirados).subscribe({
      next: (r) => {
        this.importRes.set(r);
        this.busy.set(false);
      },
      error: () => this.busy.set(false),
    });
  }
}
