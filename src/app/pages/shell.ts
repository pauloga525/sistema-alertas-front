import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { AnioService } from '../core/anio.service';
import { AuthService } from '../core/auth.service';
import { OPERADORES, Rol } from '../core/models';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  hint: string;
  roles?: Rol[];
}
interface NavGroup {
  titulo: string;
  items: NavItem[];
}

const ROL_LABEL: Record<Rol, string> = {
  ADMIN: 'Administrador',
  RECTORADO: 'Rectorado',
  VICERRECTORADO: 'Vicerrectorado',
  DECE: 'DECE',
  DPEI: 'DPEI',
};

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <a class="skip" href="#contenido">Saltar al contenido</a>
    <mat-sidenav-container class="container">
      <mat-sidenav
        #nav
        class="nav"
        [mode]="mobile() ? 'over' : 'side'"
        [opened]="!mobile()"
        [fixedInViewport]="mobile()"
      >
        <div class="brand">
          <span class="logo"><mat-icon>notifications_active</mat-icon></span>
          <div><b>Alerta Temprana</b><small>U.E. Técnico Salesiano</small></div>
        </div>
        <nav aria-label="Menú principal">
          @for (g of groups(); track g.titulo) {
            <div class="group">{{ g.titulo }}</div>
            @for (n of g.items; track n.path) {
              <a
                class="item"
                [routerLink]="n.path"
                routerLinkActive="active"
                [matTooltip]="n.hint"
                matTooltipPosition="right"
                [matTooltipShowDelay]="600"
              >
                <mat-icon>{{ n.icon }}</mat-icon><span>{{ n.label }}</span>
              </a>
            }
          }
        </nav>
        <span class="spacer"></span>
        <a class="guide-card" routerLink="/guia">
          <mat-icon>school</mat-icon>
          <div><b>¿Nuevo en el sistema?</b><small>Aprenda cómo funcionan las fases</small></div>
        </a>
      </mat-sidenav>

      <mat-sidenav-content class="content">
        <header class="bar">
          @if (mobile()) {
            <button mat-icon-button (click)="nav.toggle()" aria-label="Abrir menú">
              <mat-icon>menu</mat-icon>
            </button>
          }
          <div class="crumb">
            <b>{{ current()?.label ?? 'Alerta Temprana' }}</b>
            @if (!prod) {
              <span
                class="dev"
                matTooltip="Está trabajando sobre la base de pruebas; los cambios no afectan producción"
                >PRUEBAS</span
              >
            }
          </div>
          <span class="spacer"></span>
          @if (anio.actual(); as a) {
            <button
              class="year"
              [class.closed]="anio.cerrado()"
              [matMenuTriggerFor]="years"
              [matTooltip]="'Año lectivo que está consultando (' + anio.rango(a) + ')'"
              aria-label="Cambiar año lectivo"
            >
              <mat-icon>{{ anio.cerrado() ? 'lock' : 'event' }}</mat-icon>
              <span>
                @if (!mobile()) {
                  <small>Año lectivo</small>
                }
                <b>{{ a.codigo }}</b></span
              >
              <mat-icon class="chev">expand_more</mat-icon>
            </button>
            <mat-menu #years="matMenu" xPosition="before">
              <div class="menu-head">
                <b>Año lectivo</b><small>Cada año guarda su propio historial</small>
              </div>
              @for (y of anio.anios(); track y.codigo) {
                <button
                  mat-menu-item
                  (click)="anio.elegir(y.codigo)"
                  [class.sel]="y.codigo === a.codigo"
                >
                  <mat-icon>{{
                    y.estado === 'CERRADO'
                      ? 'lock'
                      : y.codigo === a.codigo
                        ? 'radio_button_checked'
                        : 'radio_button_unchecked'
                  }}</mat-icon>
                  <span>{{ y.codigo }}</span>
                  @if (y.vigente) {
                    <span class="tag ok">vigente</span>
                  }
                  @if (y.estado === 'CERRADO') {
                    <span class="tag">cerrado</span>
                  }
                </button>
              }
              @if (auth.isAdmin()) {
                <button mat-menu-item routerLink="/admin" [queryParams]="{ tab: 'anios' }">
                  <mat-icon>settings</mat-icon> Administrar años
                </button>
              }
            </mat-menu>
          }
          <a mat-icon-button routerLink="/guia" matTooltip="Guía de uso" aria-label="Guía de uso"
            ><mat-icon>help_outline</mat-icon></a
          >
          <button class="user" [matMenuTriggerFor]="menu" aria-label="Menú de usuario">
            <span class="avatar">{{ initials() }}</span>
            @if (!mobile()) {
              <span class="who"
                ><b>{{ nombre() }}</b
                ><small>{{ rol() }}</small></span
              >
              <mat-icon>expand_more</mat-icon>
            }
          </button>
          <mat-menu #menu="matMenu" xPosition="before">
            <div class="menu-head">
              <b>{{ nombre() }}</b><small>{{ auth.user()?.email }}</small
              ><span class="tag info">{{ rol() }}</span>
            </div>
            <button mat-menu-item (click)="auth.logout()">
              <mat-icon>logout</mat-icon> Cerrar sesión
            </button>
          </mat-menu>
        </header>
        @if (anio.cerrado()) {
          <div class="ro" role="status">
            <mat-icon>lock</mat-icon>
            <span
              >Está viendo el año lectivo <b>{{ anio.seleccionado() }}</b>, que está <b>cerrado</b>:
              sus notas, alertas y tareas son de solo consulta.</span
            >
            @if (anio.vigente(); as v) {
              <button mat-stroked-button (click)="anio.elegir(v)">Ir a {{ v }}</button>
            }
          </div>
        } @else if (anio.actual() && !anio.esVigente()) {
          <div class="ro info" role="status">
            <mat-icon>info</mat-icon>
            <span
              >Está trabajando en el año lectivo <b>{{ anio.seleccionado() }}</b> (no es el
              vigente).</span
            >
            @if (anio.vigente(); as v) {
              <button mat-stroked-button (click)="anio.elegir(v)">Ir a {{ v }}</button>
            }
          </div>
        }
        <!-- Al cambiar de año se vuelve a crear la página para que cargue los datos de ese año -->
        @for (k of [anio.seleccionado()]; track k) {
          <main id="contenido" class="main" tabindex="-1"><router-outlet /></main>
        }
      </mat-sidenav-content>
    </mat-sidenav-container>`,
  styles: `
    .skip {
      position: absolute;
      left: -999px;
      top: 8px;
      z-index: 100;
      background: #fff;
      padding: 8px 12px;
      border-radius: 8px;
    }
    .skip:focus {
      left: 8px;
    }
    .container {
      height: 100vh;
      background: var(--sat-bg);
    }
    .nav {
      width: 264px;
      border: 0;
      background: linear-gradient(180deg, #0b3157 0%, #0d3b66 60%, #123f6e 100%);
      color: #dbe6f3;
      display: flex;
    }
    :host ::ng-deep .nav .mat-drawer-inner-container {
      display: flex;
      flex-direction: column;
      padding: 0 12px 16px;
    }
    .brand {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 20px 8px 18px;
    }
    .brand b {
      display: block;
      color: #fff;
      font-size: 16px;
    }
    .brand small {
      color: #9fb4cf;
      font-size: 12px;
    }
    .logo {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: linear-gradient(135deg, #e5383b, #c1121f);
      color: #fff;
      box-shadow: 0 6px 16px -6px rgba(193, 18, 31, 0.7);
    }
    .group {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #7f97b6;
      margin: 16px 10px 6px;
      font-weight: 700;
    }
    .item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      color: #dbe6f3;
      text-decoration: none;
      font-weight: 600;
      font-size: 14px;
      transition: background 0.15s;
    }
    .item:hover {
      background: rgba(255, 255, 255, 0.08);
    }
    .item.active {
      background: #fff;
      color: var(--sat-navy);
    }
    .item.active mat-icon {
      color: var(--sat-red);
    }
    .item mat-icon {
      font-size: 21px;
      width: 21px;
      height: 21px;
      color: #9fb4cf;
    }
    .spacer {
      flex: 1;
    }
    .guide-card {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-top: 16px;
      padding: 12px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.08);
      color: #fff;
      text-decoration: none;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .guide-card:hover {
      background: rgba(255, 255, 255, 0.14);
    }
    .guide-card mat-icon {
      color: #ffd166;
    }
    .guide-card b {
      display: block;
      font-size: 13px;
    }
    .guide-card small {
      color: #b9c9de;
      font-size: 12px;
    }
    .content {
      display: flex;
      flex-direction: column;
    }
    .bar {
      position: sticky;
      top: 0;
      z-index: 5;
      display: flex;
      align-items: center;
      gap: 8px;
      height: 64px;
      padding: 0 20px;
      background: rgba(244, 246, 251, 0.85);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--sat-border);
    }
    .crumb {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 15px;
    }
    .dev {
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.06em;
      background: #ffe08a;
      color: #6b4c00;
      padding: 3px 8px;
      border-radius: 999px;
    }
    .user {
      all: unset;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 4px 8px 4px 4px;
      border-radius: 999px;
      cursor: pointer;
    }
    .user:hover {
      background: #e8edf5;
    }
    .user:focus-visible {
      outline: 3px solid #93b4f5;
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--sat-navy-2), var(--sat-blue));
      color: #fff;
      font-weight: 800;
      font-size: 13px;
    }
    .who {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }
    .who b {
      font-size: 13px;
    }
    .who small {
      font-size: 11.5px;
      color: var(--sat-muted);
    }
    .menu-head {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 12px 16px;
      border-bottom: 1px solid var(--sat-border);
      margin-bottom: 4px;
    }
    .menu-head small {
      color: var(--sat-muted);
    }
    .menu-head .tag {
      align-self: flex-start;
      margin-top: 6px;
    }
    .year {
      all: unset;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 10px 5px 8px;
      border-radius: 12px;
      cursor: pointer;
      border: 1px solid var(--sat-border);
      background: #fff;
    }
    .year:hover {
      background: #eef3fa;
    }
    .year:focus-visible {
      outline: 3px solid #93b4f5;
    }
    .year > mat-icon {
      color: var(--sat-blue);
    }
    .year .chev {
      color: var(--sat-muted);
    }
    .year span {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
    }
    .year small {
      font-size: 10.5px;
      color: var(--sat-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .year b {
      font-size: 14px;
    }
    .year.closed {
      background: #fff6e0;
      border-color: #f3d48a;
    }
    .year.closed > mat-icon {
      color: #9a6b00;
    }
    .mat-mdc-menu-item.sel {
      background: #eef3fa;
    }
    .mat-mdc-menu-item .tag {
      margin-left: 8px;
    }
    .ro {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin: 12px 28px 0;
      padding: 10px 14px;
      border-radius: 12px;
      background: #fff6e0;
      border: 1px solid #f3d48a;
      color: #6b4c00;
      font-size: 14px;
    }
    .ro.info {
      background: #eaf2ff;
      border-color: #bcd3f7;
      color: #123f6e;
    }
    .ro span {
      flex: 1;
      min-width: 220px;
    }
    .main {
      padding: 24px 28px 48px;
      max-width: 1440px;
      width: 100%;
      box-sizing: border-box;
      outline: none;
    }
    @media (max-width: 760px) {
      .ro {
        margin: 10px 14px 0;
      }
      .bar {
        padding: 0 8px 0 4px;
        height: 56px;
      }
      .main {
        padding: 16px 14px 40px;
      }
    }
  `,
})
export class Shell {
  readonly auth = inject(AuthService);
  private router = inject(Router);
  readonly prod = environment.production;
  private sidenav = viewChild.required<MatSidenav>('nav');

  readonly mobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 1023px)')
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  private url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  private readonly all: NavGroup[] = [
    {
      titulo: 'Seguimiento',
      items: [
        {
          path: '/dashboard',
          label: 'Inicio',
          icon: 'space_dashboard',
          hint: 'Resumen del año: alertas, fases y pendientes',
        },
        {
          path: '/alertas',
          label: 'Alertas y fases',
          icon: 'crisis_alert',
          hint: 'Lista de alumnos en alerta y checklist de cada fase',
        },
        {
          path: '/alumnos',
          label: 'Alumnos',
          icon: 'groups',
          hint: 'Ficha de cada estudiante con notas y alertas',
        },
      ],
    },
    {
      titulo: 'Gestión',
      items: [
        {
          path: '/cargar',
          label: 'Cargar notas',
          icon: 'upload_file',
          hint: 'Subir el PDF de calificaciones de la plataforma',
          roles: OPERADORES,
        },
        {
          path: '/reportes',
          label: 'Reportes',
          icon: 'insights',
          hint: 'Matriz de seguimiento en Excel y riesgo múltiple',
        },
        {
          path: '/guia',
          label: 'Guía ATBR',
          icon: 'menu_book',
          hint: 'Cómo funcionan las fases y qué hace cada rol',
        },
        {
          path: '/admin',
          label: 'Administración',
          icon: 'admin_panel_settings',
          hint: 'Usuarios, asignaturas, parámetros y modelo',
          roles: ['ADMIN'],
        },
      ],
    },
  ];

  readonly groups = computed(() =>
    this.all
      .map((g) => ({
        ...g,
        items: g.items.filter((n) => !n.roles || this.auth.hasRole(...n.roles)),
      }))
      .filter((g) => g.items.length),
  );
  readonly current = computed(() => {
    const u = this.url();
    return this.all
      .flatMap((g) => g.items)
      .find((n) => u === n.path || u.startsWith(n.path + '/') || u.startsWith(n.path + '?'));
  });
  readonly nombre = computed(
    () => this.auth.user()?.nombre || this.auth.user()?.email?.split('@')[0] || '',
  );
  readonly rol = computed(() => ROL_LABEL[this.auth.user()?.rol as Rol] ?? '');
  readonly initials = computed(() => {
    const p = this.nombre()
      .replace(/[^\p{L} ]/gu, ' ')
      .trim()
      .split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
  });

  readonly anio = inject(AnioService);

  constructor() {
    this.anio.cargar();
    // En móvil, cerrar el menú al navegar
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      if (this.mobile()) this.sidenav().close();
      document.getElementById('contenido')?.scrollTo?.(0, 0);
    });
  }
}
