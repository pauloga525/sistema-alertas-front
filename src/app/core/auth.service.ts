import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthConfig, OPERADORES, Rol, Usuario } from './models';

const TOKEN_KEY = 'sat_token';
const USER_KEY = 'sat_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  readonly user = signal<Usuario | null>(this.load());
  readonly config = signal<AuthConfig | null>(null);
  readonly isLogged = computed(() => !!this.user());
  readonly isAdmin = computed(() => this.user()?.rol === 'ADMIN');
  readonly isOperator = computed(() => OPERADORES.includes(this.user()?.rol as Rol));

  get token(): string | null {
    return sessionStorage.getItem(TOKEN_KEY);
  }

  private load(): Usuario | null {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  /** Configuración para la pantalla de login. En producción /auth/config exige sesión,
   *  así que se arma con env.js; en desarrollo se pide al backend (trae los usuarios fake). */
  async loginConfig(): Promise<AuthConfig> {
    if (environment.devLogin) return this.loadConfig();
    return {
      env: 'prod',
      googleClientId: environment.googleClientId,
      dominio: 'uets.edu.ec',
      anioLectivo: '',
      baseDatos: '',
    };
  }

  async loadConfig(): Promise<AuthConfig> {
    const cfg = await firstValueFrom(
      this.http.get<AuthConfig>(`${environment.apiUrl}/auth/config`),
    );
    this.config.set(cfg);
    return cfg;
  }

  hasRole(...roles: Rol[]): boolean {
    const u = this.user();
    return !!u && roles.includes(u.rol);
  }

  async loginGoogle(credential: string) {
    const r = await firstValueFrom(
      this.http.post<{ token: string; user: Usuario }>(`${environment.apiUrl}/auth/google`, {
        credential,
      }),
    );
    this.store(r.token, r.user);
  }

  async loginDev(email: string) {
    if (!environment.devLogin) throw new Error('No disponible en producción');
    const r = await firstValueFrom(
      this.http.post<{ token: string; user: Usuario }>(`${environment.apiUrl}/auth/dev-login`, {
        email,
      }),
    );
    this.store(r.token, r.user);
  }

  private store(token: string, user: Usuario) {
    // sessionStorage: el token se descarta al cerrar el navegador
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    this.user.set(user);
  }

  logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    this.user.set(null);
    this.router.navigateByUrl('/login');
  }
}
