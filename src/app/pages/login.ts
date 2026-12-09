import { Component, ElementRef, NgZone, OnInit, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import { AuthConfig } from '../core/models';

declare const google: any;

@Component({
  selector: 'app-login',
  imports: [MatButtonModule, MatIconModule],
  template: ` <div class="wrap">
    <section class="intro" aria-hidden="false">
      <div class="brand">
        <span class="logo"><mat-icon>notifications_active</mat-icon></span
        ><b>SAT · UETS</b>
      </div>
      <h1>Detectar a tiempo,<br /><span>acompañar mejor.</span></h1>
      <p>
        Sistema de Alerta Temprana de Bajos Resultados de la Unidad Educativa Técnico Salesiano.
      </p>
      <ul class="feats">
        <li>
          <mat-icon>upload_file</mat-icon>
          <div><b>Carga en segundos</b><span>Lee el PDF de notas de todo un curso.</span></div>
        </li>
        <li>
          <mat-icon>stairs</mat-icon>
          <div><b>Fases automáticas</b><span>Cada insumo menor a 7 avanza una fase.</span></div>
        </li>
        <li>
          <mat-icon>task_alt</mat-icon>
          <div>
            <b>Acciones confirmadas</b><span>Checklist por fase con anexos y responsables.</span>
          </div>
        </li>
      </ul>
    </section>

    <section class="card" aria-labelledby="login-title" [attr.aria-busy]="validando()">
      @if (validando()) {
        <div class="validando" role="status" aria-live="polite">
          <span class="ring" aria-hidden="true"></span>
          <b>Validando su cuenta…</b>
          <span
            >Estamos verificando su acceso y preparando el sistema. No cierre esta ventana.</span
          >
        </div>
      }
      <div class="mobile-brand">
        <span class="logo"><mat-icon>notifications_active</mat-icon></span
        ><b>Alerta Temprana</b>
      </div>
      <h2 id="login-title">Iniciar sesión</h2>
      @if (cfg(); as c) {
        @if (c.env === 'dev') {
          <div class="env">
            <mat-icon>science</mat-icon> Entorno de pruebas · base <b>{{ c.baseDatos }}</b>
          </div>
        }
        <p class="hint">
          Use su cuenta institucional <b>@{{ c.dominio }}</b
          >. Solo pueden ingresar los correos autorizados por el administrador.
        </p>
        <div #gbtn class="gbtn"></div>
        @if (!c.googleClientId) {
          <p class="warn">Google no está configurado (GOOGLE_CLIENT_ID).</p>
        }
        @if (devLogin && c.devUsers?.length) {
          <div class="divider"><span>usuarios de prueba</span></div>
          <div class="devs">
            @for (u of c.devUsers; track u.email) {
              <button type="button" class="dev" (click)="dev(u.email)">
                <span class="av">{{ u.rol.slice(0, 2) }}</span>
                <span class="t"
                  ><b>{{ u.nombre }}</b
                  ><small>{{ u.rol }}</small></span
                >
                <mat-icon>chevron_right</mat-icon>
              </button>
            }
          </div>
        }
      } @else {
        <div class="skeleton"></div>
      }
      @if (error()) {
        <div class="err" role="alert"><mat-icon>error_outline</mat-icon> {{ error() }}</div>
      }
      <p class="foot">¿No puede ingresar? Solicite acceso al administrador del sistema.</p>
    </section>
  </div>`,
  styles: `
    .wrap {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 1.1fr 1fr;
      background: var(--sat-bg);
    }
    .intro {
      position: relative;
      overflow: hidden;
      padding: 48px 56px;
      color: #fff;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 18px;
      background:
        radial-gradient(circle at 85% 15%, rgba(229, 56, 59, 0.45), transparent 40%),
        radial-gradient(circle at 10% 90%, rgba(37, 99, 235, 0.45), transparent 45%),
        linear-gradient(140deg, #0a2a4b, #0d3b66 55%, #164f86);
    }
    .brand,
    .mobile-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 16px;
    }
    .logo {
      display: grid;
      place-items: center;
      width: 42px;
      height: 42px;
      border-radius: 12px;
      background: linear-gradient(135deg, #e5383b, #c1121f);
      color: #fff;
      box-shadow: 0 8px 20px -8px rgba(193, 18, 31, 0.8);
    }
    h1 {
      color: #fff;
      font-size: 40px;
      line-height: 1.15;
      margin: 12px 0 0;
      font-weight: 800;
    }
    h1 span {
      color: #ffd166;
    }
    .intro p {
      color: #cddbee;
      font-size: 15px;
      max-width: 460px;
      margin: 0;
      line-height: 1.6;
    }
    .feats {
      list-style: none;
      padding: 0;
      margin: 16px 0 0;
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-width: 440px;
    }
    .feats li {
      display: flex;
      gap: 14px;
      align-items: flex-start;
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.12);
      padding: 12px 14px;
      border-radius: 14px;
    }
    .feats mat-icon {
      color: #ffd166;
    }
    .feats b {
      display: block;
    }
    .feats span {
      font-size: 13px;
      color: #cddbee;
    }
    .card {
      align-self: center;
      justify-self: center;
      width: 420px;
      max-width: calc(100vw - 32px);
      box-sizing: border-box;
      background: #fff;
      border-radius: 20px;
      padding: 32px;
      box-shadow: var(--sat-shadow-lg);
      border: 1px solid var(--sat-border);
      margin: 24px 0;
      position: relative;
    }
    .validando {
      position: absolute;
      inset: 0;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 32px;
      text-align: center;
      background: rgba(255, 255, 255, 0.96);
      border-radius: inherit;
    }
    .ring {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      border: 5px solid var(--sat-border, #dfe5ee);
      border-top-color: var(--sat-blue);
      animation: girar 0.8s linear infinite;
    }
    @keyframes girar {
      to {
        transform: rotate(360deg);
      }
    }
    .validando b {
      font-size: 1.1rem;
    }
    .validando span {
      color: var(--sat-muted, #5f6b7a);
      font-size: 0.9rem;
      max-width: 280px;
    }
    .mobile-brand {
      display: none;
      margin-bottom: 12px;
    }
    h2 {
      margin: 0 0 6px;
      font-size: 22px;
      font-weight: 800;
    }
    .env {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 12px 0;
      padding: 8px 12px;
      background: #fff4cc;
      color: #6b4c00;
      border-radius: 10px;
      font-size: 12.5px;
    }
    .env mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .hint {
      color: var(--sat-muted);
      font-size: 13.5px;
      line-height: 1.5;
      margin: 8px 0 18px;
    }
    .gbtn {
      min-height: 44px;
      display: flex;
      justify-content: center;
    }
    .warn {
      color: var(--sat-bad);
      font-size: 13px;
    }
    .divider {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 22px 0 10px;
      color: var(--sat-muted);
      font-size: 11.5px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-weight: 700;
    }
    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--sat-border);
    }
    .devs {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-height: 300px;
      overflow: auto;
    }
    .dev {
      all: unset;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 10px;
      border-radius: 12px;
      border: 1px solid var(--sat-border);
      cursor: pointer;
      transition: all 0.15s;
    }
    .dev:hover {
      border-color: #b9cdf0;
      background: #f5f9ff;
    }
    .dev:focus-visible {
      outline: 3px solid #93b4f5;
    }
    .av {
      display: grid;
      place-items: center;
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: var(--sat-info-bg);
      color: var(--sat-info);
      font-weight: 800;
      font-size: 12px;
    }
    .dev .t {
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .dev small {
      color: var(--sat-muted);
      font-size: 11.5px;
    }
    .dev mat-icon {
      color: #9aa8bc;
    }
    .err {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 14px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--sat-bad-bg);
      color: var(--sat-bad);
      font-size: 13px;
    }
    .foot {
      margin: 20px 0 0;
      font-size: 12px;
      color: var(--sat-muted);
      text-align: center;
    }
    .skeleton {
      height: 44px;
      border-radius: 10px;
      background: linear-gradient(90deg, #eef2f7, #f7f9fc, #eef2f7);
      background-size: 200% 100%;
      animation: sh 1.2s infinite;
    }
    @keyframes sh {
      to {
        background-position: -200% 0;
      }
    }
    @media (max-width: 900px) {
      .wrap {
        grid-template-columns: 1fr;
        background: linear-gradient(160deg, #0a2a4b, #164f86);
      }
      .intro {
        display: none;
      }
      .mobile-brand {
        display: flex;
      }
    }
  `,
})
export class LoginPage implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);
  private zone = inject(NgZone);
  readonly devLogin = environment.devLogin;
  readonly cfg = signal<AuthConfig | null>(null);
  readonly error = signal('');
  /** Desde que Google devuelve la cuenta hasta que se muestra el tablero (o falla). */
  readonly validando = signal(false);
  private gbtn = viewChild<ElementRef<HTMLDivElement>>('gbtn');

  async ngOnInit() {
    if (this.auth.isLogged()) {
      this.router.navigateByUrl('/dashboard');
      return;
    }
    const c = await this.auth.loginConfig();
    this.cfg.set(c);
    if (c.googleClientId) this.initGoogle(c.googleClientId, c.dominio);
  }

  private initGoogle(clientId: string, hd: string) {
    const render = (intentos = 20) => {
      // El contenedor #gbtn está dentro de un @if: espera a que Angular lo dibuje.
      const el = this.gbtn()?.nativeElement;
      if (!el) {
        if (intentos > 0) setTimeout(() => render(intentos - 1), 50);
        return;
      }
      google.accounts.id.initialize({
        client_id: clientId,
        hd, // sugiere solo cuentas @uets.edu.ec (el backend lo exige igualmente)
        ux_mode: 'popup',
        callback: (r: { credential: string }) => this.zone.run(() => this.google(r.credential)),
      });
      google.accounts.id.renderButton(el, {
        theme: 'filled_blue',
        size: 'large',
        text: 'signin_with',
        shape: 'pill',
        width: Math.min(340, el.clientWidth || 340),
        locale: 'es',
      });
    };
    if (typeof google !== 'undefined') {
      render();
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => render();
    s.onerror = () =>
      this.zone.run(() =>
        this.error.set('No se pudo cargar el servicio de Google. Revise la conexión.'),
      );
    document.head.appendChild(s);
  }

  private google(credential: string) {
    return this.entrar(() => this.auth.loginGoogle(credential));
  }

  dev(email: string) {
    return this.entrar(() => this.auth.loginDev(email));
  }

  /** Muestra "Validando su cuenta…" hasta que el tablero ya está en pantalla o hay un error. */
  private async entrar(login: () => Promise<void>) {
    if (this.validando()) return;
    this.error.set('');
    this.validando.set(true);
    try {
      await login();
      if (!(await this.router.navigateByUrl('/dashboard'))) this.validando.set(false);
    } catch (e: any) {
      this.validando.set(false);
      this.error.set(e?.error?.detail ?? 'No se pudo iniciar sesión');
    }
  }
}
