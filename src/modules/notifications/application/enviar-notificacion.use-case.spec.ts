import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Notificacion } from '../domain/notificacion.entity';
import { NotificacionRepository } from '../domain/notificacion.repository';
import {
  MensajePush,
  NotificadorPushPort,
} from '../domain/notificador-push.port';
import { FcmPruebasAdapter } from '../infrastructure/fcm-pruebas.adapter';
import { EnviarNotificacion } from './enviar-notificacion.use-case';
import { ListarNotificaciones } from './listar-notificaciones.use-case';
import { RegistrarTokenDispositivo } from './registrar-token-dispositivo.use-case';

function crearNotificacionRepoMemoria(): NotificacionRepository {
  const notificaciones: Notificacion[] = [];
  const tokens = new Map<string, Set<string>>();

  return {
    async guardar(n) {
      notificaciones.push(n);
      return n;
    },
    async actualizar(n) {
      const idx = notificaciones.findIndex((x) => x.id === n.id);
      if (idx >= 0) notificaciones[idx] = n;
      return n;
    },
    async listarPorUsuario(companyId, usuarioId) {
      return notificaciones.filter(
        (n) => n.companyId === companyId && n.usuarioId === usuarioId,
      );
    },
    async guardarTokenDispositivo(companyId, usuarioId, tokenFcm) {
      const key = `${companyId}:${usuarioId}`;
      const set = tokens.get(key) ?? new Set<string>();
      set.add(tokenFcm);
      tokens.set(key, set);
    },
    async obtenerTokensPorUsuario(companyId, usuarioId) {
      const key = `${companyId}:${usuarioId}`;
      return Array.from(tokens.get(key) ?? []);
    },
  };
}

describe('Notifications (T-34, RF-29, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'pasajero',
  };

  it('registra token FCM y envía notificación push de reserva/pago', async () => {
    const repo = crearNotificacionRepoMemoria();
    const mensajes: MensajePush[] = [];
    const base = new FcmPruebasAdapter();
    const push: NotificadorPushPort = {
      async enviar(msg) {
        mensajes.push(msg);
        return base.enviar(msg);
      },
    };

    const registrar = new RegistrarTokenDispositivo(repo);
    await registrar.ejecutar(
      { usuarioId: 'pas-1', tokenFcm: 'fcm-token-1', plataforma: 'android' },
      contexto,
    );

    const enviar = new EnviarNotificacion(repo, push, () => 'noti-1');
    const res = await enviar.ejecutar(
      {
        usuarioId: 'pas-1',
        tipo: 'pago_confirmado',
        titulo: 'Pago confirmado',
        cuerpo: 'Tu boleto QR está listo.',
        referenciaId: 'bol-1',
      },
      contexto,
    );

    expect(res.estadoEnvio).toBe('enviada');
    expect(mensajes).toHaveLength(1);
    expect(mensajes[0].tokens).toEqual(['fcm-token-1']);
    expect(mensajes[0].datos?.referenciaId).toBe('bol-1');
  });

  it('marca fallida si el adaptador FCM lanza error sin romper la persistencia', async () => {
    const repo = crearNotificacionRepoMemoria();
    const push: NotificadorPushPort = {
      async enviar() {
        throw new Error('FCM caído');
      },
    };

    const enviar = new EnviarNotificacion(repo, push, () => 'noti-1');
    const res = await enviar.ejecutar(
      {
        usuarioId: 'pas-1',
        tipo: 'reserva_creada',
        titulo: 'Reserva creada',
        cuerpo: 'Completa tu pago.',
      },
      contexto,
    );

    expect(res.estadoEnvio).toBe('fallida');
  });

  it('respeta aislamiento por compañía al listar notificaciones (RF-40)', async () => {
    const repo = crearNotificacionRepoMemoria();
    const enviar = new EnviarNotificacion(
      repo,
      new FcmPruebasAdapter(),
      () => 'noti-1',
    );
    await enviar.ejecutar(
      {
        usuarioId: 'pas-1',
        tipo: 'reserva_creada',
        titulo: 'Reserva',
        cuerpo: 'Asiento 1',
      },
      contexto,
    );

    const listar = new ListarNotificaciones(repo);
    const deComp1 = await listar.ejecutar('pas-1', contexto);
    const deComp2 = await listar.ejecutar('pas-1', {
      companyId: 'comp-2',
      rol: 'pasajero',
    });

    expect(deComp1).toHaveLength(1);
    expect(deComp2).toHaveLength(0);
  });
});
