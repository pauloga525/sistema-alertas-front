import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Alerta,
  Alumno,
  Asignatura,
  Carga,
  Dashboard,
  FilaCarga,
  InsumoBajo,
  Page,
  Prediccion,
  ResultadoCarga,
  Usuario,
  UsuariosVariosRes,
} from './models';
import { CursoInfo } from '../shared/cursos';
import { Comparativo, Evolucion, VersionNota } from './comparativo.models';

function params(obj: Record<string, any>): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(obj))
    if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
  return p;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private u = environment.apiUrl;

  // Dashboard y reportes
  dashboard() {
    return this.http.get<Dashboard>(`${this.u}/reports/dashboard`);
  }
  riesgoMultiple() {
    return this.http.get<any[]>(`${this.u}/reports/riesgo-multiple`);
  }
  alertsExcel(f: Record<string, any>) {
    return this.http.get(`${this.u}/reports/alerts.xlsx`, {
      params: params(f),
      responseType: 'blob',
    });
  }
  studentPdf(id: string) {
    return this.http.get(`${this.u}/reports/student/${id}.pdf`, { responseType: 'blob' });
  }
  file(id: string) {
    return this.http.get(`${this.u}/files/${id}`, { responseType: 'blob' });
  }

  // Cargas
  upload(file: File): Observable<Carga> {
    const fd = new FormData();
    fd.append('archivo', file);
    return this.http.post<Carga>(`${this.u}/uploads`, fd);
  }
  confirmUpload(
    id: string,
    body: { aporte: number; asignaciones: Record<string, string | null>; excluirHojas: number[] },
  ) {
    return this.http.post<ResultadoCarga>(`${this.u}/uploads/${id}/confirm`, body);
  }
  uploadRows(
    id: string,
    p: { vista: string; hoja?: number | null; excluir?: number[]; skip?: number; limit?: number },
  ) {
    const q: Record<string, any> = { vista: p.vista, skip: p.skip ?? 0, limit: p.limit ?? 200 };
    if (p.hoja !== null && p.hoja !== undefined) q['hoja'] = p.hoja;
    if (p.excluir?.length) q['excluir'] = p.excluir.join(',');
    return this.http.get<{ total: number; items: FilaCarga[] }>(`${this.u}/uploads/${id}/filas`, {
      params: params(q),
    });
  }
  discardUpload(id: string) {
    return this.http.delete(`${this.u}/uploads/${id}`);
  }
  restoreTestDb(confirmar: string) {
    return this.http.post<{ baseDatos: string; borrados: Record<string, number> }>(
      `${this.u}/admin/test/restore`,
      { confirmar },
    );
  }
  deleteUpload(id: string) {
    return this.http.delete<{ restauradas: number; eliminadas: number; recalculados: number }>(
      `${this.u}/uploads/${id}/guardada`,
    );
  }
  uploads() {
    return this.http.get<Carga[]>(`${this.u}/uploads`);
  }
  sinCoincidencia(id: string) {
    return this.http.get<
      {
        alumnoPdf: string;
        filas: number;
        asignaturas: number;
        curso: string;
        grupos: string[];
        primeraFila: number;
      }[]
    >(`${this.u}/uploads/${id}/sin-coincidencia`);
  }
  getUpload(id: string) {
    return this.http.get<Carga>(`${this.u}/uploads/${id}`);
  }
  registrarAlumno(
    id: string,
    body: {
      fila: number;
      apellidos: string;
      nombres: string;
      cursoCodigo: string;
      cedula?: string;
      alumnoId?: number | null;
    },
  ) {
    return this.http.post<{ alumno: Alumno; filasVinculadas: number }>(
      `${this.u}/uploads/${id}/registrar-alumno`,
      body,
    );
  }

  // Alertas
  alerts(f: Record<string, any>) {
    return this.http.get<Page<Alerta> & { page: number; size: number }>(`${this.u}/alerts`, {
      params: params(f),
    });
  }
  alert(id: string) {
    return this.http.get<Alerta>(`${this.u}/alerts/${id}`);
  }
  confirmItem(
    id: string,
    fase: string,
    key: string,
    data: { estado: string; observacion: string; fechaEjecucion: string | null },
    file?: File | null,
  ) {
    const fd = new FormData();
    fd.append('estado', data.estado);
    fd.append('observacion', data.observacion ?? '');
    if (data.fechaEjecucion) fd.append('fechaEjecucion', data.fechaEjecucion);
    if (file) fd.append('archivo', file);
    return this.http.post<Alerta>(`${this.u}/alerts/${id}/fases/${fase}/items/${key}`, fd);
  }
  reopenPhase(id: string, fase: string, motivo: string, items: string[] | null = null) {
    return this.http.post<Alerta>(`${this.u}/alerts/${id}/fases/${fase}/reabrir`, {
      motivo,
      items,
    });
  }

  // Alumnos y asignaturas
  students(f: Record<string, any>) {
    return this.http.get<Page<Alumno>>(`${this.u}/students`, { params: params(f) });
  }
  setStudentStatus(id: string, estado: 'ACTIVO' | 'RETIRADO', motivo = '') {
    return this.http.patch<Alumno>(`${this.u}/students/${id}/estado`, { estado, motivo });
  }
  student(id: string) {
    return this.http.get<Alumno>(`${this.u}/students/${id}`);
  }
  evolucion(id: string) {
    return this.http.get<Evolucion>(`${this.u}/students/${id}/evolucion`);
  }
  versiones(id: string, f: Record<string, any> = {}) {
    return this.http.get<VersionNota[]>(`${this.u}/students/${id}/versiones`, {
      params: params(f),
    });
  }
  comparativo(f: Record<string, any>) {
    return this.http.get<Comparativo>(`${this.u}/reports/comparativo`, { params: params(f) });
  }
  cursos() {
    return this.http.get<CursoInfo[]>(`${this.u}/students/cursos`);
  }
  subjects() {
    return this.http.get<Asignatura[]>(`${this.u}/subjects`);
  }
  setSubjectType(id: string, tipo: string) {
    return this.http.patch(`${this.u}/subjects/${id}`, { tipo });
  }

  // Evidencias / modelo
  evidence(pendientes: boolean, page = 1) {
    return this.http.get<Page<InsumoBajo>>(`${this.u}/evidence`, {
      params: params({ pendientes, page }),
    });
  }
  predict(texto: string) {
    return this.http.post<Prediccion>(`${this.u}/evidence/predict`, { texto });
  }
  analyze(id: string, texto: string) {
    return this.http.post<Prediccion>(`${this.u}/evidence/${id}/analyze`, { texto });
  }
  decide(id: string, valido: boolean, texto?: string, comentario = '') {
    return this.http.post<{ ok: boolean; coincideConModelo: boolean | null; faseActual: number }>(
      `${this.u}/evidence/${id}/decision`,
      { valido, texto, comentario },
    );
  }
  models() {
    return this.http.get<{ modelos: any[]; coincidencias: number; discrepancias: number }>(
      `${this.u}/ml/models`,
    );
  }
  retrain() {
    return this.http.post<{ version: string; metricas: any }>(`${this.u}/ml/retrain`, {});
  }
  activateModel(v: string) {
    return this.http.post(`${this.u}/ml/models/${v}/activate`, {});
  }

  // Admin
  users() {
    return this.http.get<
      (Usuario & { id: string; activo: boolean; fake?: boolean; ultimoAcceso?: string })[]
    >(`${this.u}/users`);
  }
  createUser(u: { email: string; nombre: string; rol: string }) {
    return this.http.post(`${this.u}/users`, u);
  }
  createUsersBulk(texto: string, rol: string) {
    return this.http.post<UsuariosVariosRes>(`${this.u}/users/bulk`, { texto, rol });
  }
  updateUser(id: string, u: Partial<{ nombre: string; rol: string; activo: boolean }>) {
    return this.http.patch(`${this.u}/users/${id}`, u);
  }
  deleteUser(id: string) {
    return this.http.delete(`${this.u}/users/${id}`);
  }
  rules() {
    return this.http.get<any>(`${this.u}/admin/rules`);
  }
  params() {
    return this.http.get<any>(`${this.u}/admin/params`);
  }
  saveParams(p: any) {
    return this.http.put<any>(`${this.u}/admin/params`, p);
  }
  audit(usuario?: string) {
    return this.http.get<any[]>(`${this.u}/admin/audit`, { params: params({ usuario }) });
  }
  importStudents(file: File, marcarRetirados = false) {
    const fd = new FormData();
    fd.append('archivo', file);
    fd.append('marcarRetirados', String(marcarRetirados));
    return this.http.post<any>(`${this.u}/admin/import-students`, fd);
  }
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
