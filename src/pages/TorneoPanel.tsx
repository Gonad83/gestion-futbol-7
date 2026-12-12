import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, ExternalLink, MessageCircle, Plus, Shuffle, Trash2 } from 'lucide-react';
import { FichaPartido } from '../components/torneo/FichaPartido';
import { FormularioTorneo } from '../components/torneo/FormularioTorneo';
import { Campeon, EscudoEquipo, ListaPartidos, Llaves, Solapas, TablasGrupos } from '../components/torneo/VistaTorneo';
import {
  aceptarPendientes, agregarEquipo, borrarEquipo, borrarTorneo, cargarTorneo, editarEquipo, editarPartido, editarTorneo, enlaceTorneo, guardarFixture,
  type EquipoInscrito, type Torneo,
} from '../lib/api/torneos';
import { aviso, confirmar } from '../lib/avisos';
import { copiarTexto } from '../lib/copiarTexto';
import { fechaLarga, textoDias } from '../lib/fechasTorneo';
import { mostrarTelefono, normalizarTelefono } from '../lib/formato';
import { MIN_EQUIPOS, armarPartidos, calcular, jugado, programar, sortearGrupos, type Horario, type PartidoTorneo } from '../lib/torneo';

type Pestaña = 'equipos' | 'partidos' | 'tablas' | 'copas' | 'ajustes';
type Propuesta = { equipos: (EquipoInscrito & { grupo: string })[]; horario: Extract<Horario, { ok: true }> };

/** Panel del organizador: equipos, fixture, resultados y ajustes de un torneo. */
export default function TorneoPanel() {
  const { id = '' } = useParams();
  const navegar = useNavigate();
  const [torneo, setTorneo] = useState<Torneo | null | undefined>();
  const [equipos, setEquipos] = useState<EquipoInscrito[]>([]);
  const [partidos, setPartidos] = useState<PartidoTorneo[]>([]);
  const [pestaña, setPestaña] = useState<Pestaña>('equipos');
  const [propuesta, setPropuesta] = useState<Propuesta | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const cerrarFicha = useCallback(() => setAbierto(null), []);

  const recargar = useCallback(async () => {
    const datos = await cargarTorneo(id);
    setTorneo(datos.torneo);
    setEquipos(datos.equipos);
    setPartidos(datos.partidos);
    return datos;
  }, [id]);

  useEffect(() => {
    let vivo = true;
    cargarTorneo(id).then(datos => {
      if (!vivo) return;
      setTorneo(datos.torneo);
      setEquipos(datos.equipos);
      setPartidos(datos.partidos);
      if (datos.partidos.length) setPestaña('partidos');
    }).catch(() => vivo && setError(true));
    return () => { vivo = false; };
  }, [id]);

  const estado = useMemo(() => calcular(equipos, partidos), [equipos, partidos]);

  if (error || torneo === null) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <p className="text-white/75">{error ? 'No se pudo cargar el torneo. Revisa tu conexión y recarga la página.' : 'Este torneo no existe o no es tuyo.'}</p>
        <Link to="/torneos" className="inline-block mt-4 text-sm font-semibold text-soccer-green">Ver mis torneos</Link>
      </div>
    );
  }
  if (!torneo) return <p role="status" className="text-sm text-white/60">Cargando…</p>;

  const aceptados = equipos.filter(e => e.aceptado);
  const porAceptar = equipos.length - aceptados.length;
  const hayFixture = partidos.length > 0;
  const sinGrupo = hayFixture ? aceptados.filter(e => !e.grupo) : [];
  const jugados = partidos.filter(jugado).length;
  const enlace = enlaceTorneo(torneo.slug);
  const partidoAbierto = partidos.find(p => p.codigo === abierto);

  /** Corre un cambio; si falla lo avisa y devuelve false. */
  const intentar = async (accion: () => Promise<unknown>, queja: string) => {
    setOcupado(true);
    try {
      await accion();
      return true;
    } catch (e) {
      aviso.error(`${queja}: ${(e as Error).message}`);
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const cambiarTorneo = (cambios: Partial<Torneo>) => intentar(async () => {
    await editarTorneo(id, cambios);
    setTorneo(t => t && { ...t, ...cambios });
  }, 'No se pudo guardar');

  const cambiarEquipo = (equipo: EquipoInscrito, cambios: Partial<EquipoInscrito>) => intentar(async () => {
    await editarEquipo(equipo.id, cambios);
    setEquipos(es => es.map(e => (e.id === equipo.id ? { ...e, ...cambios } : e)));
  }, 'No se pudo guardar');

  const aceptarTodos = () => intentar(async () => {
    await aceptarPendientes(id);
    setEquipos(es => es.map(e => ({ ...e, aceptado: true })));
  }, 'No se pudo guardar');

  const quitarEquipo = async (equipo: EquipoInscrito) => {
    if (!(await confirmar(`¿Quitar a ${equipo.nombre} del torneo?`, { peligro: true, textoConfirmar: 'Quitar' }))) return;
    await intentar(async () => {
      await borrarEquipo(equipo.id);
      setEquipos(es => es.filter(e => e.id !== equipo.id));
    }, 'No se pudo quitar');
  };

  const sortear = () => {
    const sorteados = sortearGrupos(aceptados);
    const horario = programar(armarPartidos(sorteados, torneo), torneo);
    if (!horario.ok) {
      setPropuesta(null);
      setPestaña('ajustes');
      aviso.error(`Son ${horario.total} partidos y en el horario no caben. Suma una cancha, más horas u otro día.`);
      return;
    }
    setPropuesta({ equipos: sorteados, horario });
    setPestaña('partidos');
  };

  const guardarPropuesta = async () => {
    if (!propuesta) return;
    if (jugados && !(await confirmar(`Ya hay ${jugados === 1 ? '1 resultado anotado' : `${jugados} resultados anotados`}. Con un fixture nuevo se borran. ¿Sigo?`, { peligro: true, textoConfirmar: 'Reemplazar' }))) return;
    await intentar(async () => {
      await guardarFixture(id, propuesta.equipos, propuesta.horario.partidos);
      await recargar();
      setPropuesta(null);
      aviso.ok('Fixture guardado. Publícalo para que lo vean los equipos.');
    }, 'No se pudo guardar el fixture');
  };

  const borrarFixture = async () => {
    if (!(await confirmar('¿Borrar el fixture? Se pierden los grupos, los horarios y los resultados.', { peligro: true, textoConfirmar: 'Borrar' }))) return;
    await intentar(async () => {
      await guardarFixture(id, [], []);
      await recargar();
      setPestaña('equipos');
    }, 'No se pudo borrar');
  };

  const guardarPartido = async (codigo: string, cambios: Partial<PartidoTorneo>) => {
    const antes = partidos.find(p => p.codigo === codigo)!;
    // Corregir un grupo con las copas ya jugándose puede cambiar quién juega con quién.
    if (antes.fase === 'grupo' && 'goles_local' in cambios && partidos.some(p => p.fase !== 'grupo' && jugado(p))
      && !(await confirmar('Ya hay partidos de copa jugados. Si cambia la tabla, cambian los cruces. ¿Guardo igual?', { textoConfirmar: 'Guardar igual' }))) return false;
    return intentar(async () => {
      await editarPartido(id, codigo, cambios);
      setPartidos(ps => ps.map(p => (p.codigo === codigo ? { ...p, ...cambios } : p))
        .sort((a, b) => `${a.fecha} ${a.hora} ${a.cancha}`.localeCompare(`${b.fecha} ${b.hora} ${b.cancha}`)));
    }, 'No se pudo guardar');
  };

  const eliminarTorneo = async () => {
    if (!(await confirmar(`¿Eliminar «${torneo.nombre}»? Se borran los equipos, los partidos y los resultados. No se puede deshacer.`, { peligro: true, textoConfirmar: 'Eliminar' }))) return;
    if (await intentar(() => borrarTorneo(id), 'No se pudo eliminar')) navegar('/torneos', { replace: true });
  };

  const visible = torneo.publicado || torneo.inscripcion_abierta;
  const mensaje = torneo.inscripcion_abierta
    ? `Inscribe a tu equipo en ${torneo.nombre}: ${enlace}`
    : `Fixture, resultados y tablas de ${torneo.nombre}: ${enlace}`;

  return (
    <div className="fade-in pb-40 md:pb-24 max-w-5xl mx-auto space-y-6">
      <header>
        <Link to="/torneos" className="inline-flex items-center gap-2 py-2 text-sm font-semibold text-white/60 hover:text-white"><ArrowLeft size={16} /> Torneos</Link>
        <h1 className="font-headline font-black text-3xl text-white break-words">{torneo.nombre}</h1>
        <p className="text-sm text-white/65 mt-1">{[textoDias(torneo.dias), torneo.lugar].filter(Boolean).join(' · ')}</p>
      </header>

      <Campeon equipos={equipos} estado={estado} />

      {/* Lo que toca hacer ahora */}
      {!propuesta && (
        <section className="rounded-3xl bg-surface p-5 space-y-4">
          {!hayFixture ? (
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <p className="font-headline font-bold text-white">{torneo.inscripcion_abierta ? 'Inscripciones abiertas' : 'Inscripciones cerradas'}</p>
                <p className="text-sm text-white/65">{equipos.length} de {torneo.cupo} equipos{porAceptar > 0 && ` · ${porAceptar} por aceptar`}</p>
              </div>
              <button type="button" disabled={ocupado} className={torneo.inscripcion_abierta ? 'btn-secondary' : 'btn-primary'} onClick={() => cambiarTorneo({ inscripcion_abierta: !torneo.inscripcion_abierta })}>
                {torneo.inscripcion_abierta ? 'Cerrar inscripciones' : 'Abrir inscripciones'}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <p className="font-headline font-bold text-white">{torneo.publicado ? 'Torneo publicado' : 'El fixture está listo, pero nadie más lo ve'}</p>
                <p className="text-sm text-white/65">{jugados} de {partidos.length} partidos jugados</p>
              </div>
              <button type="button" disabled={ocupado} className={torneo.publicado ? 'btn-secondary' : 'btn-primary'} onClick={() => cambiarTorneo({ publicado: !torneo.publicado })}>
                {torneo.publicado ? 'Ocultar' : 'Publicar torneo'}
              </button>
            </div>
          )}
          {visible && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <a className="btn-secondary !px-3 text-sm col-span-2 sm:col-span-1" href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Mandar por WhatsApp</a>
              <button type="button" className="btn-secondary !px-3 text-sm" onClick={async () => { if (await copiarTexto(enlace)) aviso.ok('Enlace copiado'); else aviso.error('No se pudo copiar el enlace'); }}><Copy size={17} /> Copiar enlace</button>
              <a className="btn-secondary !px-3 text-sm" href={enlace} target="_blank" rel="noreferrer"><ExternalLink size={17} /> Ver la página</a>
            </div>
          )}
        </section>
      )}

      <Solapas<Pestaña> valor={pestaña} onCambiar={setPestaña}
        opciones={[['equipos', 'Equipos'], ['partidos', 'Partidos'], ...(hayFixture && !propuesta ? [['tablas', 'Tablas'], ['copas', 'Copas']] as [Pestaña, string][] : []), ['ajustes', 'Ajustes']]} />

      {pestaña === 'equipos' && (
        <div className="space-y-5">
          {sinGrupo.length > 0 && <p className="rounded-2xl bg-neon-gold/10 p-4 text-sm text-neon-gold">{sinGrupo.map(e => e.nombre).join(', ')} {sinGrupo.length === 1 ? 'no está' : 'no están'} en el fixture. Para {sinGrupo.length === 1 ? 'incluirlo' : 'incluirlos'}, sortea de nuevo en Partidos.</p>}
          {porAceptar > 1 && <button type="button" className="btn-primary" disabled={ocupado} onClick={aceptarTodos}><Check size={17} /> Aceptar a los {porAceptar}</button>}
          <ul className="grid gap-2 lg:grid-cols-2">
            {equipos.map(e => (
              <li key={e.id} className="rounded-2xl bg-surface p-4">
                <div className="flex items-center gap-3">
                  <EscudoEquipo nombre={e.nombre} size={36} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white break-words">{e.nombre}{e.grupo && <span className="text-white/55 font-normal"> · Grupo {e.grupo}</span>}</p>
                    {(e.contacto || e.telefono) && (
                      <p className="text-sm text-white/60 break-words">
                        {e.contacto}{e.contacto && e.telefono && ' · '}
                        {e.telefono && <a className="text-soccer-green" href={`https://wa.me/${e.telefono.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">{mostrarTelefono(e.telefono)}</a>}
                      </p>
                    )}
                  </div>
                  {!e.grupo && <button type="button" aria-label={`Quitar a ${e.nombre}`} disabled={ocupado} onClick={() => quitarEquipo(e)} className="w-11 h-11 flex items-center justify-center rounded-xl text-white/50 hover:text-red-400"><Trash2 size={17} /></button>}
                </div>
                <div className="flex gap-2 mt-3">
                  {!e.aceptado && <button type="button" disabled={ocupado} onClick={() => cambiarEquipo(e, { aceptado: true })} className="btn-primary flex-1 !py-2 !px-3 text-sm">Aceptar equipo</button>}
                  <button type="button" disabled={ocupado} aria-pressed={e.pagado} onClick={() => cambiarEquipo(e, { pagado: !e.pagado })}
                    className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold ${e.pagado ? 'bg-soccer-green/15 text-soccer-green' : 'bg-surface-high text-white/70'}`}>
                    {e.pagado ? <><Check size={15} /> Pagó</> : 'Marcar pagado'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {equipos.length < torneo.cupo
            ? <NuevoEquipo onAgregar={datos => intentar(async () => { const nuevo = await agregarEquipo(id, datos); setEquipos(es => [...es, nuevo]); }, 'No se pudo agregar')} />
            : <p className="text-sm text-white/60">Cupo completo. Para recibir más equipos, súbelo en Ajustes.</p>}
        </div>
      )}

      {pestaña === 'partidos' && (
        propuesta ? (
          <div className="space-y-5">
            <section className="rounded-3xl bg-surface p-5">
              <p className="font-headline font-bold text-white">Así quedó el sorteo</p>
              <p className="text-sm text-white/65 mt-1">
                {propuesta.horario.partidos.length} partidos. Termina el {fechaLarga(propuesta.horario.termina.fecha)} a las {propuesta.horario.termina.hora}.
                {propuesta.horario.seguidos > 0 && ' Algunos equipos juegan dos partidos seguidos: con más horas o canchas se evita.'}
                {porAceptar > 0 && ` Quedan fuera ${porAceptar === 1 ? '1 equipo' : `${porAceptar} equipos`} por aceptar.`}
              </p>
              <div className="flex gap-2 mt-4 flex-wrap">
                <button type="button" className="btn-primary" disabled={ocupado} onClick={guardarPropuesta}>Guardar fixture</button>
                <button type="button" className="btn-secondary" disabled={ocupado} onClick={sortear}><Shuffle size={17} /> Sortear de nuevo</button>
                <button type="button" className="px-4 py-2.5 text-sm font-semibold text-white/60" onClick={() => setPropuesta(null)}>Descartar</button>
              </div>
            </section>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {[...new Set(propuesta.equipos.map(e => e.grupo))].map(g => (
                <section key={g} className="rounded-2xl bg-surface p-4">
                  <h3 className="font-headline font-bold text-white mb-2">Grupo {g}</h3>
                  <ul className="space-y-1.5 text-sm text-white/80">{propuesta.equipos.filter(e => e.grupo === g).map(e => <li key={e.id} className="break-words">{e.nombre}</li>)}</ul>
                </section>
              ))}
            </div>
            <ListaPartidos equipos={propuesta.equipos} partidos={propuesta.horario.partidos} estado={calcular(propuesta.equipos, propuesta.horario.partidos)} />
          </div>
        ) : hayFixture ? (
          <>
            <p className="text-sm text-white/65">Toca un partido para anotar el resultado o cambiarle la hora.</p>
            <ListaPartidos equipos={equipos} partidos={partidos} estado={estado} onAbrir={setAbierto} />
            <div className="flex gap-2 flex-wrap pt-2">
              <button type="button" className="btn-secondary" disabled={ocupado || aceptados.length < MIN_EQUIPOS} onClick={sortear}><Shuffle size={17} /> Sortear de nuevo</button>
              <button type="button" className="px-4 py-2.5 text-sm font-semibold text-red-400" disabled={ocupado} onClick={borrarFixture}>Borrar fixture</button>
            </div>
          </>
        ) : (
          <section className="rounded-3xl bg-surface p-8 text-center">
            <h2 className="font-headline font-bold text-xl text-white">Sortear grupos y armar el fixture</h2>
            <p className="text-sm text-white/65 mt-2 max-w-md mx-auto">
              {aceptados.length < MIN_EQUIPOS
                ? `Necesitas al menos ${MIN_EQUIPOS} equipos aceptados. Van ${aceptados.length}.`
                : `Hay ${aceptados.length} equipos aceptados. Lo revisas antes de guardarlo y puedes repetir el sorteo.`}
            </p>
            <button type="button" className="btn-primary mt-6 mx-auto" disabled={aceptados.length < MIN_EQUIPOS} onClick={sortear}><Shuffle size={18} /> Sortear</button>
          </section>
        )
      )}

      {pestaña === 'tablas' && <TablasGrupos estado={estado} partidos={partidos} />}
      {pestaña === 'copas' && <Llaves equipos={equipos} partidos={partidos} estado={estado} onAbrir={setAbierto} />}

      {pestaña === 'ajustes' && (
        <div className="space-y-8 max-w-3xl">
          {hayFixture && <p className="rounded-2xl bg-neon-gold/10 p-4 text-sm text-neon-gold">El fixture ya está armado: los cambios de días, canchas o copas se aplican solo si sorteas de nuevo.</p>}
          <FormularioTorneo inicial={torneo} textoBoton="Guardar cambios" onGuardar={async datos => {
            if (datos.cupo < equipos.length) throw new Error(`ya hay ${equipos.length} equipos inscritos`);
            const { nombre, lugar, cupo, dias, canchas, minutos, copa_plata, tercer_lugar, info_inscripcion } = datos;
            const cambios = { nombre, lugar, cupo, dias, canchas, minutos, copa_plata, tercer_lugar, info_inscripcion };
            await editarTorneo(id, cambios);
            setTorneo(t => t && { ...t, ...cambios });
            aviso.ok('Cambios guardados');
          }} />
          <button type="button" disabled={ocupado} onClick={eliminarTorneo} className="flex items-center gap-2 py-3 text-sm font-semibold text-red-400"><Trash2 size={16} /> Eliminar torneo</button>
        </div>
      )}

      {partidoAbierto && (
        <FichaPartido key={partidoAbierto.codigo} partido={partidoAbierto} equipos={equipos} partidos={partidos} estado={estado}
          minutos={torneo.minutos} canchas={torneo.canchas} onCerrar={cerrarFicha} onGuardar={c => guardarPartido(partidoAbierto.codigo, c)} />
      )}
    </div>
  );
}

function NuevoEquipo({ onAgregar }: { onAgregar: (datos: { nombre: string; contacto: string | null; telefono: string | null }) => Promise<boolean> }) {
  const VACIO = { nombre: '', contacto: '', telefono: '' };
  const [d, setD] = useState(VACIO);
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (d.nombre.trim().length < 2) return aviso.error('Escribe el nombre del equipo.');
    let telefono: string | null;
    try { telefono = normalizarTelefono(d.telefono); } catch (err) { return aviso.error((err as Error).message); }
    if (await onAgregar({ nombre: d.nombre.trim(), contacto: d.contacto.trim() || null, telefono })) setD(VACIO);
  };
  return (
    <form onSubmit={enviar} className="rounded-2xl bg-surface-low p-4">
      <p className="font-semibold text-white mb-3">Agregar un equipo a mano</p>
      <div className="grid gap-2 sm:grid-cols-[1.3fr_1fr_1fr_auto]">
        <input className="input-field" aria-label="Nombre del equipo" placeholder="Nombre del equipo" maxLength={40} value={d.nombre} onChange={e => setD({ ...d, nombre: e.target.value })} />
        <input className="input-field" aria-label="Capitán (opcional)" placeholder="Capitán (opcional)" maxLength={80} value={d.contacto} onChange={e => setD({ ...d, contacto: e.target.value })} />
        <input className="input-field" aria-label="Teléfono (opcional)" placeholder="Teléfono (opcional)" type="tel" maxLength={20} value={d.telefono} onChange={e => setD({ ...d, telefono: e.target.value })} />
        <button type="submit" className="btn-secondary"><Plus size={17} /> Agregar</button>
      </div>
    </form>
  );
}
