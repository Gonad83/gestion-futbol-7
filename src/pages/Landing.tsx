import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './landing.css';
import './escena-motor.css';
import './escena.css';
import Armado from './landing/Armado';
import { Caja, Mvp } from './landing/Funciones';
import { useAvance } from './landing/useAvance';
import { JUGADORES_PRO, PASE_TORNEO, PRECIOS, PREGUNTAS_PORTADA as PREGUNTAS } from '../lib/contenidoPublico';

// Los jugadores, el rival y los montos de la caja son de ejemplo: solo muestran
// cómo se ve la app. Los precios de los planes sí son los reales y deben
// salir de contenidoPublico.ts, igual que en Checkout.tsx.

type Estado = 'va' | 'falta' | 'no';
type Ciclo = 'mensual' | 'anual';

const TOTAL = 14;
const CONFIRMADOS_INICIO = 9;
const ASISTENCIA: { n: string; e: Estado }[] = [
  { n: 'Carlos Rojas', e: 'va' },
  { n: 'Marco Fuentes', e: 'falta' },
  { n: 'Pablo Lagos', e: 'falta' },
  { n: 'Rodrigo Vera', e: 'no' },
];
const ETIQUETA: Record<Estado, string> = { va: 'Va', falta: 'Confirmar', no: 'No va' };

// Lo que hoy se pregunta en el grupo y la respuesta que da la app.
const CRUCES: { quien: string; pregunta: string; ruido: string[]; dato: string; texto: string }[] = [
  { quien: 'Nico', pregunta: '¿Quién va el viernes?', ruido: ['yo', 'yo +1', 'depende de la pega'], dato: '9/14', texto: 'confirmados, con nombre y apellido' },
  { quien: 'Lucho', pregunta: '¿A qué hora era?', ruido: ['9', '9 y media creo'], dato: '21:00', texto: 'en el correo de citación, junto con la cancha' },
  { quien: 'Nico', pregunta: '¿Somos 13 o 14?', ruido: ['falta uno', '👍'], dato: '7 vs 7', texto: 'equipos armados por nivel y posición' },
  { quien: 'Sergio', pregunta: '¿Alguien pagó la cancha?', ruido: ['después te transfiero'], dato: '2', texto: 'cuotas pendientes, y sabes de quién' },
];

// El Pase Torneo aún no se vende: el botón solo deja el interés por WhatsApp.
const AVISO_TORNEO = 'https://wa.me/56957561136?text=' + encodeURIComponent('Hola, organizo torneos y quiero que me avisen cuando salga el Pase Torneo de MiClubPro.');

const NOTA_MENSUAL = 'Pago mes a mes, sin permanencia';

// Escena 3D con scroll (skill pagina-scroll-3d; tomas en Clientes/demos/scroll-3d/miclubpro).
// El video llega a su último cuadro en videoHasta (fracción del recorrido); después queda el cierre.
// Los tramos calzan con el video: la caída hasta los petos, los petos, la caja y la pelota en la línea.
const ESCENA = {
  cuadros: '/escena/cuadros/',
  motor: '/escena/scroll-video.js?v=1',
  videoHasta: '.8',
  tramos: [
    { palabra: 'Citar', desde: '0', hasta: '.21' },
    { palabra: 'Parejos', desde: '.21', hasta: '.475' },
    { palabra: 'Cuotas', desde: '.475', hasta: '.6' },
    { palabra: 'Juega', desde: '.6', hasta: '.8' },
    { palabra: 'MiClub', desde: '.8', hasta: undefined },
  ],
};

// Carga el motor de la escena. Es un script clásico que recorre las .sv al ejecutarse, así que se agrega
// después de montar y se quita al salir (la app es una sola página: sin esto, el imán del scroll seguía activo).
function useMotorEscena(raiz: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const nodo = raiz.current;
    if (!nodo) return;
    const script = document.createElement('script');
    script.src = ESCENA.motor;
    script.defer = true;
    document.body.appendChild(script);
    // Lectura técnica (mono) que cambia con el capítulo activo.
    const lectura = nodo.querySelector<HTMLElement>('.sv-lectura');
    const observador = new MutationObserver(() => {
      const activo = nodo.querySelector<HTMLElement>('.sv-cap.is-activo');
      if (lectura && activo?.dataset.lectura && lectura.textContent !== activo.dataset.lectura) lectura.textContent = activo.dataset.lectura;
    });
    nodo.querySelectorAll('.sv-cap').forEach(c => observador.observe(c, { attributes: true, attributeFilter: ['class'] }));
    return () => {
      observador.disconnect();
      script.remove();
      document.documentElement.classList.remove('sv-con-paradas');
    };
  }, [raiz]);
}

// Pelota clásica: un pentágono al centro y cinco en el borde.
const Pelota = () => (
  <svg viewBox="0 0 40 40">
    <circle cx="20" cy="20" r="19" fill="#fff" stroke="#0d1a14" strokeWidth="1.5" />
    <path d="M20 12.5l7.13 5.18-2.72 8.39h-8.82l-2.72-8.39z" fill="#0d1a14" />
    {[0, 72, 144, 216, 288].map(g => <path d="M20 12.5V7.5M14 2.2l1.7 3.8L20 7.5l4.3-1.5L26 2.2A19 19 0 0 0 14 2.2z" fill="#0d1a14" stroke="#0d1a14" transform={`rotate(${g} 20 20)`} key={g} />)}
  </svg>
);

const FOTO = (id: string, ancho: number) => `https://images.unsplash.com/photo-${id}?w=${ancho}&q=72&auto=format&fit=crop`;

export default function Landing() {
  const raiz = useRef<HTMLDivElement>(null);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [asistencia, setAsistencia] = useState(ASISTENCIA);
  const [ciclo, setCiclo] = useState<Ciclo>('anual');
  const [registro, setRegistro] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', teamName: '' });
  const [aviso, setAviso] = useState('');

  const confirmados = CONFIRMADOS_INICIO + asistencia.filter((j, i) => j.e === 'va' && ASISTENCIA[i].e === 'falta').length;
  const faltan = asistencia.some(j => j.e === 'falta');

  useMotorEscena(raiz);
  useAvance(raiz);

  // Aparición al bajar. Si el navegador no tiene IntersectionObserver, todo queda visible.
  useEffect(() => {
    const nodo = raiz.current;
    if (!nodo || !('IntersectionObserver' in window)) return;
    nodo.classList.add('lp-js');
    const ojo = new IntersectionObserver(entradas => {
      entradas.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.classList.add('visto');
        ojo.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    nodo.querySelectorAll('[data-rev]').forEach(el => ojo.observe(el));
    return () => ojo.disconnect();
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(''), 2600);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    if (!registro) return;
    const cerrar = (e: KeyboardEvent) => { if (e.key === 'Escape') setRegistro(false); };
    window.addEventListener('keydown', cerrar);
    return () => window.removeEventListener('keydown', cerrar);
  }, [registro]);

  const confirmar = (i: number) => setAsistencia(lista => lista.map((j, k) => (k === i && j.e === 'falta' ? { ...j, e: 'va' } : j)));

  const crearEquipo = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({ plan: 'free', email: form.email, name: form.name, team: form.teamName, status: 'approved' });
    window.location.href = `/register-captain?${params.toString()}`;
  };

  const botonGratis = (clase = 'btn btn-verde') => (
    <button type="button" className={clase} onClick={() => { setMenuAbierto(false); setRegistro(true); }}>Crear mi equipo gratis</button>
  );

  return (
    <div className="lp" ref={raiz}>
      <header className="nav" id="inicio">
        <a className="marca" href="#inicio" aria-label="MiClubPro, inicio">
          <img src="/logo.png" alt="Logo de MiClubPro" width={30} height={30} />
          <span>MiClub<b>Pro</b></span>
        </a>
        <button className="nav-btn" type="button" aria-expanded={menuAbierto} aria-controls="menu" aria-label="Abrir menú" onClick={() => setMenuAbierto(v => !v)}><i /><i /><i /></button>
        <nav className={`menu${menuAbierto ? ' abierto' : ''}`} id="menu" aria-label="Principal" onClick={e => { if ((e.target as HTMLElement).closest('a')) setMenuAbierto(false); }}>
          <a href="#armado">Pruébalo</a>
          <a href="#features">Funciones</a>
          <a href="#how-it-works">Cómo funciona</a>
          <a href="#pricing">Precios</a>
          <a href="#preguntas">Preguntas</a>
          <Link className="menu-entrar" to="/login">Ingresar</Link>
          {botonGratis('btn btn-verde btn-ch')}
        </nav>
      </header>

      <main>
        {/* Escena con scroll (motor de public/escena): la pelota cae por la citación, los petos, la caja y la cancha.
            Los tramos (data-desde/hasta) calzan con el video: ver ESCENA en este archivo. */}
        <section className="sv escena" data-paradas data-cuadros={ESCENA.cuadros} data-video-hasta={ESCENA.videoHasta} style={{ ['--pantallas' as string]: 9 }} aria-label="Cómo MiClubPro ordena tu equipo">
          <div className="sv-escena">
            <canvas className="sv-lienzo" aria-hidden="true" />
            {ESCENA.tramos.map(t => (
              <p className="sv-gigante" data-desde={t.desde} data-hasta={t.hasta} aria-hidden="true" key={t.palabra}>{t.palabra}</p>
            ))}
            <canvas className="sv-lienzo sv-frente" aria-hidden="true" />

            <article className="sv-cap" data-desde={ESCENA.tramos[0].desde} data-hasta={ESCENA.tramos[0].hasta} data-lectura="01/04 · CITACIÓN · VIERNES 21:00">
              <p className="sobre"><span>01</span> Asistencia</p>
              <h1>Deja de perseguir a tu equipo <em>por WhatsApp.</em></h1>
              <p className="bajada">MiClubPro organiza tu equipo de fútbol 7: asistencia confirmada, equipos parejos y cuotas al día antes de cada partido. Desde el celular, sin instalar nada.</p>
              <div className="acciones">
                {botonGratis()}
                <a className="btn btn-linea" href="#armado">Probar el armado</a>
              </div>
            </article>
            <article className="sv-cap" data-desde={ESCENA.tramos[1].desde} data-hasta={ESCENA.tramos[1].hasta} data-lectura="02/04 · ARMADO · 7 VS 7">
              <p className="sobre"><span>02</span> Equipos</p>
              <h2>Dos equipos parejos en un clic.</h2>
              <p>Reparte por nivel y posición, con un arquero por lado. Nadie reclama y la lista sale lista para pegar en el grupo.</p>
            </article>
            <article className="sv-cap" data-desde={ESCENA.tramos[2].desde} data-hasta={ESCENA.tramos[2].hasta} data-lectura="03/04 · CAJA · 12 DE 14 AL DÍA">
              <p className="sobre"><span>03</span> Caja</p>
              <h2>Las cuotas al día, sin cobrar en el grupo.</h2>
              <p>Cuotas, ingresos y gastos en un solo lugar. Ves quién pagó y quién debe, sin conversaciones incómodas.</p>
            </article>
            <article className="sv-cap" data-desde={ESCENA.tramos[3].desde} data-hasta={ESCENA.tramos[3].hasta} data-lectura="04/04 · PARTIDO · CANCHA NORTE">
              <p className="sobre"><span>04</span> Partido</p>
              <h2>El viernes se juega.</h2>
              <p>Que lo demás esté listo el jueves: confirmados, equipos y caja, antes de llegar a la cancha.</p>
            </article>
            <article className="sv-cap cap-cierre" data-desde={ESCENA.tramos[4].desde} data-lectura="MICLUBPRO · 1 MES GRATIS">
              <div>
                <p className="sobre"><span>Gratis</span> Un mes, sin tarjeta</p>
                <h2>Tu equipo, ordenado antes del viernes.</h2>
                <div className="acciones">
                  {botonGratis()}
                  <a className="btn btn-linea" href="#pricing">Ver precios</a>
                </div>
              </div>
            <div className="partido" aria-label="Ejemplo interactivo de confirmación de asistencia">
              <p className="par-rot">Próximo partido</p>
              <p className="par-tit">vs. Los Leones FC</p>
              <p className="par-dato">Viernes, 21:00. Cancha Norte</p>
              <p className="par-cuenta"><strong><span>{confirmados}</span>/{TOTAL}</strong> confirmados</p>
              <div className="pips" aria-hidden="true">
                {Array.from({ length: TOTAL }, (_, i) => <i className={i < confirmados ? 'on' : ''} key={i} />)}
              </div>
              <ul className="lista">
                {asistencia.map((j, i) => (
                  <li key={j.n}>
                    <button type="button" disabled={j.e !== 'falta'} onClick={() => confirmar(i)}>
                      <span className="nom">{j.n}</span>
                      <span className={`chip ${j.e}`}>{ETIQUETA[j.e]}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="par-pista">{faltan ? 'Toca a los que faltan para confirmarlos' : 'Listo: ya sabes con quién cuentas'}</p>
            </div>
            </article>

            <p className="sv-lectura" aria-hidden="true" />
            <div className="sv-respaldo" aria-hidden="true" />
            <div className="sv-carga" aria-hidden="true"><span /></div>
          </div>
        </section>

        <section className="bloque problema">
          <h2 data-rev><span>Un grupo de WhatsApp no organiza un equipo.</span></h2>
          <ul className="cruces">
            {CRUCES.map(c => (
              <li key={c.pregunta} data-rev="cruce">
                <div className="chat">
                  <p className="glo"><b>{c.quien}</b>{c.pregunta}</p>
                  {c.ruido.map(r => <p className="glo eco" key={r}>{r}</p>)}
                </div>
                <p className="dato"><strong><span>{c.dato}</span></strong><em>{c.texto}</em></p>
              </li>
            ))}
          </ul>
          <p className="cruces-pie">Cada jugador confirma con un clic desde su correo. Tú solo miras el número.</p>
        </section>

        <Armado avisar={setAviso} />

        <section className="bloque" id="features">
          <h2 data-rev><span>La caja, el MVP y el calendario también quedan ordenados.</span></h2>
          <Caja />
          <Mvp foto={FOTO('1697111820775-4b5a28d7a3f3', 1500)} />
          <dl className="resto">
            <div><dt>Calendario</dt><dd>Partidos, eventos y cumpleaños del plantel en un solo lugar.</dd></div>
            <div><dt>Estadísticas</dt><dd>Partidos jugados y asistencia de cada jugador.</dd></div>
            <div><dt>Plantilla</dt><dd>Foto, posición, apodo, nivel y estado de cada uno.</dd></div>
            <div><dt>Roles</dt><dd>El capitán administra. Los jugadores confirman y votan.</dd></div>
          </dl>
        </section>

        <section className="como" id="how-it-works">
          <div className="como-foto" data-avance>
            <img src={FOTO('1752681304960-bd4e018a04bb', 1800)} alt="Equipo de fútbol abrazado en círculo antes de empezar el partido" width={1800} height={1200} loading="lazy" />
          </div>
          <div className="como-in">
            <h2 data-rev><span>Listo en cinco minutos.</span></h2>
            <div className="recorrido" data-avance>
              <span className="raya" aria-hidden="true"><i /><Pelota /></span>
              <ol className="pasos">
                <li><h3>Crea tu equipo</h3><p>Te registras con tu correo, le pones nombre y logo.</p></li>
                <li><h3>Suma a tus jugadores</h3><p>Compartes el link de invitación o los agregas tú con posición y nivel.</p></li>
                <li><h3>Agenda el partido</h3><p>Fecha, hora y cancha. Los correos de confirmación salen solos.</p></li>
                <li><h3>Arma y juega</h3><p>Generas los equipos, pegas la lista en el grupo y anotas las cuotas.</p></li>
              </ol>
            </div>
          </div>
        </section>

        <div className="noche" data-noche>
        <section className="bloque" id="pricing">
          <div className="pre-cab">
            <div>
              <h2 data-rev><span>Un plan por equipo, no por jugador.</span></h2>
              <p className="cab-p">Con el plantel completo, el plan Pro sale cerca de $200 por jugador al mes.</p>
            </div>
            <div className={`periodo es-${ciclo}`} role="group" aria-label="Forma de pago">
              <button type="button" aria-pressed={ciclo === 'mensual'} onClick={() => setCiclo('mensual')}>Mensual</button>
              <button type="button" aria-pressed={ciclo === 'anual'} onClick={() => setCiclo('anual')}>Anual <small>20% menos</small></button>
            </div>
          </div>
          <div className="planes">
            <article className="plan">
              <h3>Starter</h3>
              <p className="plan-para">Para probarlo con tu equipo</p>
              <p className="precio"><strong>$0</strong></p>
              <p className="plan-nota">1 mes completo, sin tarjeta</p>
              {botonGratis('btn btn-linea')}
              <ul>
                <li>1 equipo, 10 jugadores y 4 invitados</li>
                <li>Confirmación de asistencia por correo</li>
                <li>Armado automático de equipos</li>
                <li>Caja: cuotas y gastos</li>
                <li>Votación MVP</li>
                <li>Exporta a WhatsApp</li>
              </ul>
            </article>
            <article className="plan plan-top">
              <h3>Pro</h3>
              <p className="plan-para">1 equipo, hasta {JUGADORES_PRO} jugadores</p>
              <p className="precio"><strong key={ciclo}>{PRECIOS.pro[ciclo]}</strong><span>/mes</span></p>
              <p className="plan-nota">{ciclo === 'anual' ? PRECIOS.pro.notaAnual : NOTA_MENSUAL}</p>
              <a className="btn btn-verde" href={`/checkout?plan=pro&cycle=${ciclo}`}>Empezar con Pro</a>
              <ul>
                <li>Titulares y suplentes: hasta {JUGADORES_PRO}</li>
                <li>Armado por posición y nivel</li>
                <li>Confirmación automática por correo</li>
                <li>Caja con morosos al instante</li>
                <li>Estadísticas de asistencia por jugador</li>
                <li>Soporte por WhatsApp en horario hábil</li>
              </ul>
            </article>
            <article className="plan">
              <h3>Torneo</h3>
              <p className="plan-para">Para quien organiza un campeonato</p>
              <p className="precio"><strong>{PASE_TORNEO.precio}</strong><span>/torneo</span></p>
              <p className="plan-nota">Próximamente · un solo pago</p>
              <a className="btn btn-linea" href={AVISO_TORNEO} target="_blank" rel="noopener noreferrer">Avísame cuando salga</a>
              <ul>
                <li>Hasta {PASE_TORNEO.equipos} equipos, sin costo para ellos</li>
                <li>Inscripción con un enlace</li>
                <li>Fixture por cancha y horario</li>
                <li>Tabla y llaves automáticas</li>
                <li>Página pública con los resultados</li>
              </ul>
            </article>
          </div>
          <p className="pre-pie">Valores en pesos chilenos. Sin contrato: cancelas cuando quieras.</p>
        </section>

        <section className="bloque" id="preguntas">
          <div className="faq-grid">
            <h2 data-rev><span>Antes de empezar.</span></h2>
            <div className="faq">
              {PREGUNTAS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>

        </div>

        <section className="cierre" data-noche data-avance>
          <img src={FOTO('1711447395363-5595964fd7ab', 2000)} alt="" width={2000} height={1333} loading="lazy" />
          <div className="cierre-in">
            <h2><span>El viernes se juega.</span> Que lo demás esté listo el jueves.</h2>
            <div className="acciones">
              {botonGratis()}
              <Link className="btn btn-linea-claro" to="/contacto">Hablar con nosotros</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="pie-fondo" data-noche><div className="pie">
        <div className="pie-marca">
          <span className="marca"><span>MiClub<b>Pro</b></span></span>
          <p>Gestión para equipos de fútbol 7 en Chile.</p>
        </div>
        <nav aria-label="Pie">
          <Link to="/sobre-nosotros">Sobre nosotros</Link>
          <Link to="/tutoriales">Tutoriales</Link>
          <Link to="/centro-de-ayuda">Centro de ayuda</Link>
          <Link to="/preguntas-frecuentes">Preguntas frecuentes</Link>
          <Link to="/contacto">Contacto</Link>
          <Link to="/terminos-de-servicio">Términos</Link>
          <Link to="/politica-de-privacidad">Privacidad</Link>
          <Link to="/seguridad">Seguridad</Link>
          <a href="https://www.instagram.com/miclubpro.app/" target="_blank" rel="noopener">Instagram</a>
        </nav>
        <p className="pie-legal">© 2026 MiClubPro.cl</p>
      </div>
        <p className="pie-gigante" aria-hidden="true">MiClubPro</p>
      </footer>

      {registro && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="registro-titulo" onClick={e => { if (e.target === e.currentTarget) setRegistro(false); }}>
          <div className="modal-caja">
            <button className="modal-x" type="button" aria-label="Cerrar" onClick={() => setRegistro(false)}>×</button>
            <h2 id="registro-titulo">Crea tu equipo</h2>
            <p>Un mes gratis, sin tarjeta de crédito.</p>
            <form onSubmit={crearEquipo}>
              <label>Nombre completo
                <input type="text" required autoFocus autoComplete="name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </label>
              <label>Correo
                <input type="email" required autoComplete="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </label>
              <label>Nombre del equipo
                <input type="text" required value={form.teamName} onChange={e => setForm(f => ({ ...f, teamName: e.target.value }))} />
              </label>
              <button className="btn btn-verde" type="submit">Crear cuenta gratis</button>
            </form>
          </div>
        </div>
      )}

      <div className={`aviso-flotante${aviso ? ' ver' : ''}`} role="status" aria-live="polite">{aviso}</div>
    </div>
  );
}
