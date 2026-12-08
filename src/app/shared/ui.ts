import {
  ChangeDetectionStrategy,
  Component,
  Pipe,
  PipeTransform,
  computed,
  input,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

const ESTADOS: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  CUMPLIDA: 'Cumplida',
  NO_CUMPLIDA: 'No cumplida',
  NO_REALIZADO: 'No realizado',
  NO_APLICA: 'No aplica',
  AL_DIA: 'Al día',
  SIN_ALERTA: 'Sin alerta',
  ANUAL: 'Anual',
  MEDIO_ANIO: 'Medio año',
};

@Pipe({ name: 'estado' })
export class EstadoPipe implements PipeTransform {
  transform(v: string | null | undefined): string {
    return v ? (ESTADOS[v] ?? v) : '';
  }
}

/** Resumen pedagógico de cada fase (asignaturas anuales), usado en tooltips y en la guía. */
export const FASE_INFO: Record<string, { titulo: string; resumen: string; quien: string }> = {
  '1': {
    titulo: 'Aviso',
    quien: 'Docente',
    resumen:
      'Primer insumo bajo 7: el docente registra una incidencia para Tutor/Animador y la familia.',
  },
  '2': {
    titulo: 'Compromiso',
    quien: 'Docente y familia',
    resumen:
      'Se convoca a la familia, se firma la Carta Compromiso y se exige Refuerzo Pedagógico.',
  },
  '3': {
    titulo: 'Derivación DECE',
    quien: 'Docente y DECE',
    resumen: 'El caso se deriva al DECE: tutoría individual y acuerdos con la familia.',
  },
  '4': {
    titulo: 'Intervención',
    quien: 'DECE y Vicerrectorado',
    resumen: 'Intervención del DECE y carta compromiso institucional de Vicerrectorado.',
  },
  '5': {
    titulo: 'Negligencia',
    quien: 'Vicerrectorado y Rector',
    resumen: 'Informe por presunta negligencia y denuncia por parte del Rector.',
  },
  '6': {
    titulo: 'Alcances',
    quien: 'Vicerrectorado y Rector',
    resumen: 'Alcances a la denuncia; puede iniciar el proceso de repitencia.',
  },
  cierre: {
    titulo: 'Cierre',
    quien: 'Vicerrectorado',
    resumen: 'Cierre de asignatura de medio año: refuerzo (Anexo 22) si el promedio es menor a 7.',
  },
};

/** Indicador visual de fase (1 = amarillo … 6 = rojo oscuro) con explicación al pasar el cursor. */
@Component({
  selector: 'app-fase',
  imports: [MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    class="fase-chip"
    [class.dark]="dark()"
    [style.--c]="color()"
    [matTooltip]="tip()"
    [attr.aria-label]="label() + '. ' + tip()"
  >
    <span class="dot"></span>{{ label() }}</span
  >`,
  styles: `
    .fase-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px 4px 8px;
      border-radius: 999px;
      font-weight: 700;
      font-size: 12px;
      background: color-mix(in srgb, var(--c) 22%, #fff);
      color: color-mix(in srgb, var(--c) 70%, #000);
      white-space: nowrap;
      cursor: help;
      border: 1px solid color-mix(in srgb, var(--c) 45%, #fff);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--c);
    }
    .fase-chip.dark {
      background: var(--c);
      color: #fff;
      border-color: var(--c);
    }
    .fase-chip.dark .dot {
      background: #fff;
    }
  `,
})
export class FaseChip {
  readonly fase = input.required<number | string>();
  readonly label = computed(() =>
    this.fase() === 'cierre'
      ? 'Cierre'
      : Number(this.fase()) === 0
        ? 'Sin fase'
        : `Fase ${this.fase()}`,
  );
  readonly color = computed(() => {
    const f = this.fase();
    return f === 'cierre' ? 'var(--sat-violet)' : `var(--fase-${Math.min(Number(f) || 0, 6)})`;
  });
  readonly dark = computed(() => Number(this.fase()) >= 5);
  readonly tip = computed(() => {
    const i = FASE_INFO[String(this.fase())];
    return i
      ? `${i.titulo} · ${i.quien}: ${i.resumen}`
      : 'Sin insumos bajo 7 que cuenten para fase';
  });
}

/**
 * Recuadro educativo "¿Cómo funciona?" que se puede contraer. Recuerda (por navegador) si el usuario lo ocultó.
 * Uso: <app-help key="alertas" titulo="¿Qué es una alerta?">contenido</app-help>
 */
@Component({
  selector: 'app-help',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <section class="help" [class.closed]="!open()">
    <button type="button" class="head" (click)="toggle()" [attr.aria-expanded]="open()">
      <span class="ico"><mat-icon>lightbulb</mat-icon></span>
      <span class="t">{{ titulo() }}</span>
      <mat-icon class="chev">{{ open() ? 'expand_less' : 'expand_more' }}</mat-icon>
    </button>
    @if (open()) {
      <div class="body"><ng-content /></div>
    }
  </section>`,
  styles: `
    .help {
      background: linear-gradient(135deg, #eef4ff, #f6f2ff);
      border: 1px solid #d9e3fb;
      border-radius: 14px;
      margin: 0 0 16px;
      overflow: hidden;
    }
    .head {
      all: unset;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 10px 14px;
      cursor: pointer;
      font-weight: 700;
      color: #1c3d7a;
      font-size: 14px;
    }
    .head:focus-visible {
      outline: 3px solid #93b4f5;
      outline-offset: -3px;
    }
    .ico {
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: #fff;
      color: #e0a400;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
    }
    .ico mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .t {
      flex: 1;
    }
    .chev {
      color: #6a7fa8;
    }
    .body {
      padding: 0 16px 14px 52px;
      font-size: 13.5px;
      line-height: 1.6;
      color: #2a3a55;
    }
    :host ::ng-deep .body p {
      margin: 4px 0;
    }
    :host ::ng-deep .body ol,
    :host ::ng-deep .body ul {
      margin: 4px 0;
      padding-left: 18px;
    }
    @media (max-width: 600px) {
      .body {
        padding-left: 16px;
      }
    }
  `,
})
export class HelpTip {
  readonly key = input.required<string>();
  readonly titulo = input('¿Cómo funciona?');
  readonly open = signal(true);
  ngOnInit() {
    this.open.set(localStorage.getItem('sat_help_' + this.key()) !== '0');
  }
  toggle() {
    this.open.update((v) => !v);
    localStorage.setItem('sat_help_' + this.key(), this.open() ? '1' : '0');
  }
}

/** Estado vacío ilustrado. */
@Component({
  selector: 'app-empty',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="empty-state">
    <mat-icon>{{ icon() }}</mat-icon>
    <h4>{{ titulo() }}</h4>
    @if (texto()) {
      <p>{{ texto() }}</p>
    }
    <ng-content />
  </div>`,
})
export class EmptyState {
  readonly icon = input('inbox');
  readonly titulo = input.required<string>();
  readonly texto = input('');
}
