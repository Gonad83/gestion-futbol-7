import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/supabase', () => ({ supabase: {}, withTimeout: (p: Promise<unknown>) => p }));

import { STATS_VACIAS, type DashboardStats, type JugadorDash } from '../../lib/api/dashboard';
import { ModalAsistencia } from './ModalAsistencia';
import { PartidoHero } from './PartidoHero';
import { AvisoCuota, MosaicosInicio } from './ResumenInicio';
import { SaludoInicio } from './SaludoInicio';
import TarjetaCharla from './TarjetaCharla';
import { TarjetaMvp } from './TarjetaMvp';
import { TarjetaParticipaciones } from './TarjetaParticipaciones';
import { TarjetaGoleadores } from './TarjetaGoleadores';
import { TarjetaTitular } from './TarjetaTitular';

/**
 * Pruebas de humo: cada bloque del panel se dibuja sin romperse, tanto con el
 * equipo recién creado (sin datos) como con datos completos.
 */
const dibujar = (elemento: ReactElement) => renderToString(<MemoryRouter>{elemento}</MemoryRouter>);
const nada = () => {};

const jugador = (id: string, name: string): JugadorDash => ({
  id, name, nickname: 'Apodo ' + id, status: 'Activo', photo_url: null, user_id: null, position: 'Delantero', match_role: null,
});
const ana = jugador('a', 'Ana Rojas');
const beto = jugador('b', 'Beto Díaz');
const top = (j: JugadorDash, count: number) => ({ id: j.id, count, name: j.name, nickname: j.nickname ?? '', photo_url: '' });
const ganador = { player_id: 'a', player_name: 'Ana Rojas', player_photo_url: null, vote_count: 4, week_date: '2026-05-17', created_at: '2026-05-17T23:59:00Z' };

const ajustes = { team_name: 'Los Cóndores FC', logo_url: '', join_code: 'ABC123', payment_link: 'https://pago.example/x', payment_button_enabled: true, banner_url: '' };

const llenas: DashboardStats = {
  ...STATS_VACIAS,
  nextMatch: { id: 'm1', date: '2026-12-20T20:00:00Z', location: 'Cancha 3', event_type: 'Deportivo', opponent: 'Rival FC' },
  confirmedCount: 1,
  declinedCount: 0,
  pendingCount: 1,
  morosos: [{ ...beto, pendingPayments: [{ player_id: 'b', month: 4, year: 2026, amount: 5000, status: 'Pendiente' }] }],
  balance: 125000,
  activePlayers: 2,
  totalPlayers: 2,
  topParticipations: [top(ana, 8), top(beto, 3)],
  totalMatchesPlayed: 10,
  allPlayers: [ana, beto],
  lastMvpWinner: ganador,
  mvpHistory: [ganador],
  mvpWinHistory: [top(ana, 1)],
};
const votando: DashboardStats = { ...llenas, votingIsOpen: true, openVoteMatchId: 'm0', openVoteMatchDate: '2026-12-13T20:00:00Z', topMvp: [top(ana, 3), top(beto, 2)] };

describe('bloques del panel de inicio', () => {
  it('charla previa: el jugador ve las jugadas; elegir y compartir es del administrador', () => {
    vi.stubGlobal('window', { location: { origin: 'https://miclubpro.cl' } });
    const charla = (ids: string[] | null, admin: boolean) =>
      dibujar(<TarjetaCharla partido={{ ...llenas.nextMatch!, charla: ids }} puedeEditar={admin} onGuardar={async () => true} />);
    expect(charla(null, false)).toBe('');
    expect(charla(null, true)).toContain('Elegir jugadas');
    const jugador = charla(['1321-senales-presion', '1321-corner-contra'], false);
    expect(jugador).toContain('/tactica?l=1321-corner-contra');
    expect(jugador).not.toContain('WhatsApp');
    expect(charla(['1321-corner-contra'], true)).toContain('Compartir por WhatsApp');
    vi.unstubAllGlobals();
  });

  it('saludo con el primer nombre y el código de invitación solo si se pasa', () => {
    const html = dibujar(<SaludoInicio nombre="Gonzalo Araos" rol="Capitán" codigo="ABC123" />);
    expect(html).toContain('Gonzalo');
    expect(html).not.toContain('Araos');
    expect(html).toContain('ABC123');
    expect(dibujar(<SaludoInicio nombre="" rol="Jugador" />)).not.toContain('ABC123');
    expect(dibujar(<SaludoInicio nombre="Ana" rol="Jugador" portada="https://x.example/portada.jpg" />)).toContain('portada.jpg');
  });

  it.each([['sin datos', STATS_VACIAS], ['con datos', llenas], ['con votación abierta', votando]])('mosaicos, MVP y participaciones %s', (_, stats) => {
    for (const isAdmin of [true, false]) {
      expect(dibujar(<MosaicosInicio stats={stats} isAdmin={isAdmin} myPlayer={isAdmin ? null : beto} />)).toBeTruthy();
      expect(dibujar(<TarjetaMvp stats={stats} isAdmin={isAdmin} copiedVote={false} shareVoteWhatsApp={nada} closeVoting={nada} notifyVoting={nada} />)).toBeTruthy();
    }
    expect(dibujar(<TarjetaParticipaciones stats={stats} />)).toBeTruthy();
  });

  it('equipo titular: sin plantel no se dibuja y quien dijo "No voy" queda fuera', () => {
    expect(dibujar(<TarjetaTitular stats={STATS_VACIAS} guardado={null} puedeEditar onGuardar={nada} />)).toBe('');
    const html = dibujar(<TarjetaTitular stats={{ ...llenas, declinedIds: ['b'] }} guardado={null} puedeEditar={false} onGuardar={nada} />);
    expect(html).toContain(': Ana Rojas');
    expect(html).toContain('No van (');
    expect(html).not.toContain('Toca dos jugadores');
    // El capitán ve la ayuda para mover; con el titular armado a mano, también el botón para volver al automático.
    const capitan = dibujar(<TarjetaTitular stats={llenas} guardado={{ formacion: '2-3-1', puestos: ['b'] }} puedeEditar onGuardar={nada} />);
    expect(capitan).not.toContain('No van (');
    expect(capitan).toContain('Toca dos jugadores');
    expect(capitan).toContain('Automático');
    expect(capitan).toContain('Portero: Beto Díaz');
  });

  it('el capitán ve cuántos deben; el jugador, su asistencia', () => {
    expect(dibujar(<MosaicosInicio stats={llenas} isAdmin myPlayer={null} />)).toContain('Morosos');
    // Ana jugó 8 de 10 partidos.
    expect(dibujar(<MosaicosInicio stats={llenas} isAdmin={false} myPlayer={ana} />)).toContain('80');
  });

  it('aviso de cuota solo para quien debe, con el botón de pago si está activo', () => {
    expect(dibujar(<AvisoCuota stats={llenas} myPlayer={beto} teamSettings={ajustes} />)).toContain('https://pago.example/x');
    expect(dibujar(<AvisoCuota stats={llenas} myPlayer={beto} teamSettings={{ ...ajustes, payment_button_enabled: false }} />)).toContain('/finance');
    expect(dibujar(<AvisoCuota stats={llenas} myPlayer={ana} teamSettings={ajustes} />)).toBe('');
    expect(dibujar(<AvisoCuota stats={llenas} myPlayer={null} teamSettings={ajustes} />)).toBe('');
  });

  it.each([['sin partido', STATS_VACIAS], ['con partido', llenas]])('próximo partido %s', (_, stats) => {
    for (const isMatchmaker of [true, false]) {
      for (const [myPlayer, estado] of [[beto, 'Voy'], [beto, 'No voy'], [null, 'Pendiente']] as const) {
        const html = dibujar(
          <PartidoHero
            stats={stats} myPlayer={myPlayer} myConfirmStatus={estado} confirmingMyStatus={false} handleMyConfirm={nada}
            confirmedPlayers={stats.nextMatch ? [ana] : []} guestsDash={stats.nextMatch ? [{ id: 'g1', name: 'Invitado Uno' }] : []}
            isMatchmaker={isMatchmaker} openAttendanceModal={nada} copyForWhatsApp={nada} copied={false} ahora={new Date('2026-12-18T12:00:00Z')}
          />,
        );
        expect(html).toContain(stats.nextMatch ? 'Cancha 3' : 'Sin partidos próximos');
        if (stats.nextMatch) {
          expect(html).toContain('Faltan 2 días');
          expect(html.includes('No voy')).toBe(myPlayer !== null);
        }
      }
    }
  });

  it('ventana de asistencia cargando y con la lista', () => {
    const base = { stats: llenas, guestInput: '', setGuestInput: nada, addGuest: nada, removeGuest: nada, handleAttendanceChange: nada, setShowAttendanceModal: nada };
    expect(dibujar(<ModalAsistencia {...base} isMatchmaker attendanceLoading attendanceList={[]} guestList={[]} />)).toContain('Asistencia Manual');
    const html = dibujar(
      <ModalAsistencia
        {...base} isMatchmaker attendanceLoading={false}
        attendanceList={[{ ...ana, attendanceStatus: 'Voy' }, { ...beto, attendanceStatus: 'Pendiente' }]}
        guestList={[{ id: 'g1', name: 'Invitado Uno' }]}
      />,
    );
    // Abre en la vista de lista: agrupada por respuesta, con "Confirmo" en vez de "Voy".
    expect(html).toContain('Ana Rojas');
    expect(html).toContain('Invitado Uno');
    expect(html).toContain('Confirmo · 2');
    expect(html).toContain('Sin responder · 1');
  });

  it('goleadores: vacía explica cómo empezar, llena muestra goles y asistencias', () => {
    expect(dibujar(<TarjetaGoleadores goleadores={[]} puedeCargar />)).toContain('Cargar resultado');
    expect(dibujar(<TarjetaGoleadores goleadores={[]} puedeCargar={false} />)).toContain('el capitán carga');
    const html = dibujar(<TarjetaGoleadores puedeCargar={false} goleadores={[{ id: 'a', name: 'Ana Rojas', nickname: null, photo_url: null, goles: 4, asistencias: 2, partidos: 3 }]} />);
    expect(html).toContain('Ana Rojas');
    expect(html).toContain('4 goles');
    expect(html).toContain('2 asistencias');
  });

  it('partido con cupo lleno y el jugador en lista de espera', () => {
    const stats: DashboardStats = { ...llenas, nextMatch: { ...llenas.nextMatch!, cupo: 2 }, waitIds: ['x', 'b'], maybeCount: 1 };
    const html = dibujar(
      <PartidoHero
        stats={stats} myPlayer={beto} myConfirmStatus="Espera" confirmingMyStatus={false} handleMyConfirm={nada}
        confirmedPlayers={[ana]} guestsDash={[{ id: 'g1', name: 'Invitado Uno' }]}
        isMatchmaker={false} openAttendanceModal={nada} copyForWhatsApp={nada} copied={false} ahora={new Date('2026-12-18T12:00:00Z')}
      />,
    );
    expect(html).toContain('de <!-- -->2<!-- --> <!-- -->cupos');
    expect(html).toContain('Lleno');
    expect(html).toContain('puesto <!-- -->2');
    expect(html).toContain('En espera');
    expect(html).toContain('1 tal vez');
    expect(html).toContain('Tal vez');
  });

  it('equipo titular de un partido 5vs5: formaciones de cinco y cinco puestos', () => {
    const stats: DashboardStats = { ...llenas, nextMatch: { ...llenas.nextMatch!, match_type: '5vs5' } };
    // Una formación guardada de 7vs7 no sirve en 5vs5: se usa la primera de 5vs5.
    const capitan = dibujar(<TarjetaTitular stats={stats} guardado={{ formacion: '3-2-1', puestos: [] }} puedeEditar onGuardar={nada} />);
    expect(capitan).toContain('El Rombo');
    expect(capitan).not.toContain('Catenaccio');
    const jugador = dibujar(<TarjetaTitular stats={stats} guardado={{ formacion: '3-2-1', puestos: [] }} puedeEditar={false} onGuardar={nada} />);
    expect(jugador.replace(/<!-- -->/g, '')).toContain('Formación 1-2-1');
  });
});

