// FICHA DE EMPRESA: precio, tamaño, cuentas, indicadores explicados y qué fondos la llevan.

import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { GraficoPrecio } from './GraficoPrecio';
import { AlertasEmpresa } from './Cuenta';
import { dinero, fechaCorta, numero, pct, pctSigno } from './datos';
import {
  type Cuenta,
  type DatosEmpresas,
  type EmpresaBolsa,
  type Historico,
  cargarEmpresas,
  cargarHistorico,
  dividendo,
  palabraTamaño,
  per,
  tamaño,
} from './empresas';
import { type Carteras, type DatosFondos, cargarCarteras, cargarFondos } from './fondos';
import { PorQueYNoticias } from './Noticias';
import { BotonLista } from './PantallaEmpresas';

const AZUL = '#00D3F3'; // celeste: cantidades
const VERDE = '#2ED3A0'; // sube
const ROJO = '#F6465D'; // baja o pérdidas

const dolares = (v: number, dec = 2) => `${numero(v, dec)} $`;
const diaCorto = (f: string) => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

function Volver() {
  return (
    <a href="#/empresas" className="volver">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      Volver a empresas
    </a>
  );
}

// ───────────── Barras de ingresos y beneficios ─────────────

function BarrasAnuales({ titulo, cuentas }: { titulo: string; cuentas: Cuenta[] }) {
  const mayor = Math.max(...cuentas.map((c) => Math.abs(c.v)), 1);
  const enMiles = mayor >= 1e10;
  const divisor = enMiles ? 1e9 : 1e6;
  return (
    <div>
      <p className="rotulo">
        {titulo} · {enMiles ? 'miles de millones de $' : 'millones de $'}
      </p>
      <div
        className="grafico grafico-bajo"
        role="img"
        aria-label={`${titulo}: ${cuentas.map((c) => `${c.a}, ${dinero(c.v)}`).join('; ')}`}
      >
        {cuentas.map((c) => (
          <div key={c.a} className="grafico-columna">
            <span className="grafico-valor">{numero(c.v / divisor, Math.abs(c.v / divisor) < 10 ? 1 : 0).replace('-', '−')}</span>
            <div className="grafico-barra" style={{ height: `${Math.max(2, (Math.abs(c.v) / mayor) * 100)}%`, background: c.v < 0 ? ROJO : AZUL }} />
            <span className="grafico-año">{c.a}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Indicador({ nombre, valor, explicacion }: { nombre: string; valor: ReactNode; explicacion: string }) {
  return (
    <div className="indicador">
      <div className="indicador-fila">
        <span>{nombre}</span>
        <strong>{valor}</strong>
      </div>
      <p className="tenue pequeño">{explicacion}</p>
    </div>
  );
}

// ───────────── Fondos que llevan la empresa ─────────────

function FondosQueLaLlevan({ nombre, carteras, fondos }: { nombre: string; carteras: Carteras | null; fondos: DatosFondos | null }) {
  const lista = useMemo(() => {
    const empresa = carteras?.empresas.find((x) => x.nombre === nombre);
    if (!empresa || !carteras) return [];
    return [...(carteras.deEmpresa.get(empresa.id) ?? [])].sort((a, b) => b[1] - a[1]);
  }, [carteras, nombre]);
  const mayor = Math.max(...lista.map((x) => x[1]), 0.01);
  return (
    <section className="panel">
      <h2>Fondos que la llevan dentro</h2>
      <p className="tenue subtitulo">
        {!carteras
          ? 'Cargando las carteras…'
          : lista.length
            ? `Está en ${lista.length} de los fondos y ETFs analizados. El peso es qué parte del dinero del fondo va a esta empresa.`
            : 'Ninguno de los fondos analizados la tiene en cartera.'}
      </p>
      {lista.length > 0 && (
        <ol className="posiciones">
          {lista.map(([isin, peso]) => (
            <li key={isin}>
              <span>
                <a href={`#/fondo/${isin}`}>{fondos?.fondos.find((f) => f.isin === isin)?.nombre ?? isin}</a>
                <div className="barra-fondo barra-fina">
                  <div className="barra-relleno" style={{ width: `${(peso / mayor) * 100}%` }} />
                </div>
              </span>
              <span className="tenue">{numero(peso, 2)} %</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ───────────── Ficha ─────────────

export function FichaEmpresa({ clave, experto }: { clave: string; experto: boolean }) {
  const [datos, setDatos] = useState<DatosEmpresas | null | undefined>(undefined);
  const [carteras, setCarteras] = useState<Carteras | null>(null);
  const [fondos, setFondos] = useState<DatosFondos | null>(null);
  const [historico, setHistorico] = useState<Historico | null | undefined>(undefined);

  const porNombre = clave.startsWith('~');
  const nombreBuscado = porNombre ? clave.slice(1) : null;
  const e: EmpresaBolsa | undefined = porNombre ? datos?.porNombre.get(nombreBuscado!) : datos?.porSimbolo.get(clave.toUpperCase());

  useEffect(() => {
    cargarEmpresas().then(setDatos);
    cargarCarteras().then(setCarteras);
    cargarFondos().then(setFondos);
  }, []);
  useEffect(() => {
    setHistorico(undefined);
    if (!e) return;
    let vigente = true;
    cargarHistorico(e.t).then((h) => vigente && setHistorico(h));
    return () => {
      vigente = false;
    };
  }, [e]);

  // Al historial se le añade el precio de hoy como último punto, si aún no está.
  const puntos = useMemo(() => {
    if (!historico || !e) return [];
    const p = [...historico.puntos];
    if (e.precio && e.fecha && p.length && e.fecha > p[p.length - 1][0]) p.push([e.fecha, e.precio]);
    return p;
  }, [historico, e]);

  if (datos === undefined) return <section className="panel tenue">Cargando la empresa…</section>;

  // Empresa sin precio en Atlas (por ejemplo, las que no cotizan en EE. UU.): ficha reducida.
  if (!e) {
    const deCartera = nombreBuscado ? carteras?.empresas.find((x) => x.nombre === nombreBuscado) : undefined;
    if (porNombre && !carteras) return <section className="panel tenue">Cargando la empresa…</section>;
    if (!deCartera) {
      return (
        <section className="panel">
          <h1>Empresa no encontrada</h1>
          <p>
            Atlas no tiene datos de «{nombreBuscado ?? clave}». <a href="#/empresas">Volver a la lista de empresas</a>.
          </p>
        </section>
      );
    }
    return (
      <div className="ficha">
        <header>
          <Volver />
          <h1 className="ficha-nombre fondo-nombre">{deCartera.nombre}</h1>
          <p className="tenue">
            {deCartera.pais} · {deCartera.sector}
            {deCartera.simbolo && experto ? ` · ${deCartera.simbolo}` : ''}
          </p>
        </header>
        <section className="panel">
          <p className="aviso">
            Atlas todavía no tiene el precio ni las cuentas de esta empresa. Las fuentes gratuitas que usamos solo
            cubren empresas que cotizan en una bolsa de Estados Unidos: las del S&P 500 y las de la lista
            catalogos/empresas-extra.csv, que se puede ampliar.
          </p>
        </section>
        <FondosQueLaLlevan nombre={deCartera.nombre} carteras={carteras} fondos={fondos} />
      </div>
    );
  }

  const valor = tamaño(e);
  const suPer = per(e);
  const suDividendo = dividendo(e);
  const puesto = datos ? datos.empresas.indexOf(e) + 1 : 0;
  const ingresos = (e.ingresos ?? []).slice(-6);
  const beneficios = (e.beneficios ?? []).slice(-6);
  const ultIngreso = ingresos[ingresos.length - 1];
  const ultBeneficio = beneficios.find((b) => b.a === ultIngreso?.a);

  const frases: string[] = [`${e.n} es una empresa de ${e.pais || 'Estados Unidos'} del sector «${e.s}».`];
  if (valor) frases.push(`Toda la empresa vale en bolsa ${dinero(valor)}: es la número ${puesto} por tamaño de las ${datos!.empresas.length} que sigue Atlas.`);
  if (ultIngreso && ultBeneficio && ultIngreso.v > 0) {
    frases.push(
      ultBeneficio.v >= 0
        ? `En ${ultIngreso.a} ingresó ${dinero(ultIngreso.v)} y ganó ${dinero(ultBeneficio.v)}: de cada 100 $ que vendió, le quedaron ${numero((ultBeneficio.v / ultIngreso.v) * 100, 0)} $ de beneficio.`
        : `En ${ultIngreso.a} ingresó ${dinero(ultIngreso.v)} y perdió ${dinero(-ultBeneficio.v)}.`,
    );
  }
  if (suPer) frases.push(`Su acción cuesta ${numero(suPer, 0)} veces lo que la empresa gana por acción en un año.`);
  if (suDividendo !== null) {
    frases.push(suDividendo > 0 ? `Reparte a sus accionistas un dividendo de alrededor del ${pct(suDividendo, 1)} al año.` : 'No reparte dividendo.');
  }
  if (typeof e.rent52 === 'number') {
    frases.push(`En los últimos 12 meses su precio ha ${e.rent52 >= 0 ? 'subido' : 'bajado'} un ${pct(Math.abs(e.rent52), 0)}.`);
  }

  // Más bajo y más alto del último año: con los cierres diarios reales si los hay; si no, el dato de Finnhub.
  const haceUnAño = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
  const delAño = puntos.filter((p) => p[0] >= haceUnAño).map((p) => p[1]);
  const min52 = delAño.length > 20 ? Math.min(...delAño) : e.min52;
  const max52 = delAño.length > 20 ? Math.max(...delAño) : e.max52;
  const enRango = min52 && max52 && e.precio ? Math.max(0, Math.min(100, ((e.precio - min52) / (max52 - min52 || 1)) * 100)) : null;

  return (
    <div className="ficha">
      <header className="ficha-cabecera">
        <div>
          <Volver />
          <h1 className="ficha-nombre fondo-nombre">{e.n}</h1>
          <p className="tenue">
            {e.t} · {e.s}
            {experto && e.ind ? ` · ${e.ind}` : ''}
            {experto && e.salida ? ` · en bolsa desde ${e.salida.slice(0, 4)}` : ''}
          </p>
          {e.adr && (
            <p className="tenue pequeño">
              {e.pais}. Cotiza también en EE. UU. con certificados {experto ? '(ADR) ' : ''}en dólares: el precio de esta ficha es el
              de ese certificado, que puede equivaler a varias acciones de su bolsa de origen.
            </p>
          )}
          <BotonLista simbolo={e.t} conTexto />
        </div>
        <div className="cifras">
          <div className="cifra">
            <div className="cifra-rotulo">Precio de una acción</div>
            <div className="cifra-valor">{e.precio ? dolares(e.precio) : '—'}</div>
            <div className="cifra-pie">
              {typeof e.cambio === 'number' && <span className={e.cambio >= 0 ? 'sube' : 'baja'}>{pctSigno(e.cambio, 2)}</span>}
              {e.fecha ? ` · cierre del ${diaCorto(e.fecha)}` : ''}
            </div>
          </div>
          <div className="cifra">
            <div className="cifra-rotulo">{experto ? 'Capitalización bursátil' : 'Tamaño (valor en bolsa)'}</div>
            <div className="cifra-valor cifra-texto">{valor ? dinero(valor, experto) : '—'}</div>
            <div className="cifra-pie">{valor ? `${palabraTamaño(valor)}. Lo que costaría comprar todas sus acciones.` : 'Sin dato.'}</div>
          </div>
          <div className="cifra">
            <div className="cifra-rotulo">{experto ? 'PER (últimos 12 meses)' : '¿Cara o barata? (PER)'}</div>
            <div className="cifra-valor">{suPer ? numero(suPer, 1) : '—'}</div>
            <div className="cifra-pie">
              {suPer
                ? 'Años de beneficios actuales que pagas al comprarla. Cuanto más alto, más crecimiento se espera de ella.'
                : 'No se calcula: en los últimos 12 meses no ha tenido beneficios.'}
            </div>
          </div>
          <div className="cifra">
            <div className="cifra-rotulo">{experto ? 'Rentabilidad por dividendo' : 'Dividendo'}</div>
            <div className="cifra-valor">{suDividendo !== null ? pct(suDividendo, 2) : '—'}</div>
            <div className="cifra-pie">
              {suDividendo
                ? `Parte de sus beneficios que reparte en efectivo: unos ${dolares((suDividendo / 100) * 1000, 0)} al año por cada 1.000 $.`
                : suDividendo === 0
                  ? 'No reparte dinero a sus accionistas.'
                  : 'Sin dato.'}
            </div>
          </div>
        </div>
      </header>

      <section className="panel">
        <h2>{e.n} en 30 segundos</h2>
        <p className="resumen">{frases.join(' ')}</p>
        <p className="tenue pequeño">
          Resumen compuesto automáticamente con los datos de esta ficha. No es una recomendación de compra ni de venta.
          {e.web && (
            <>
              {' '}
              <a href={e.web} target="_blank" rel="noreferrer">
                Web de la empresa
              </a>
              .
            </>
          )}
        </p>
      </section>

      {datos && <PorQueYNoticias e={e} datos={datos} experto={experto} />}

      <section className="panel">
        <h2>Precio de la acción</h2>
        <p className="tenue subtitulo">
          {experto ? 'Cierres en dólares, ajustados por desdoblamientos' : 'Cuánto ha costado una acción, en dólares'}
        </p>
        {historico === undefined ? (
          <p className="tenue">Cargando el gráfico…</p>
        ) : puntos.length > 2 || (historico?.intradia?.length ?? 0) > 2 ? (
          <GraficoPrecio
            key={e.t}
            puntos={puntos}
            intradia={historico?.intradia}
            dia={
              e.precio && typeof e.ap === 'number'
                ? {
                    precio: e.precio,
                    cambio: e.cambio ?? null,
                    apertura: e.ap ?? null,
                    maximo: e.maxD ?? null,
                    minimo: e.minD ?? null,
                    anterior: e.ant ?? null,
                    fecha: e.fecha ?? null,
                  }
                : null
            }
          />
        ) : (
          <p className="aviso">Atlas todavía no ha descargado el historial de precios de esta empresa.</p>
        )}
        {enRango !== null && (
          <div className="rango">
            <p className="tenue pequeño">Dónde está hoy entre su precio más bajo y más alto del último año</p>
            <div className="rango-fila">
              <span>{dolares(min52!)}</span>
              <div className="barra-fondo rango-barra">
                <i style={{ left: `${enRango}%` }} />
              </div>
              <span>{dolares(max52!)}</span>
            </div>
          </div>
        )}
      </section>

      <div className="dos-columnas">
        <section className="panel">
          <h2>Ingresos y beneficios</h2>
          <p className="tenue subtitulo">
            {experto ? 'Cifras anuales declaradas a la SEC (formulario 10-K)' : 'Lo que vende y lo que le queda limpio cada año'} ·{' '}
            <span style={{ color: ROJO }}>rojo = pérdidas</span>
          </p>
          {ingresos.length || beneficios.length ? (
            <>
              {ingresos.length > 0 && <BarrasAnuales titulo="Ingresos" cuentas={ingresos} />}
              {beneficios.length > 0 && <BarrasAnuales titulo="Beneficio neto" cuentas={beneficios} />}
              <p className="tenue pequeño fuente">
                Fuente: SEC EDGAR, el registro oficial de EE. UU. Cada empresa cierra su año en un mes distinto; se
                asigna al año natural más cercano.
              </p>
            </>
          ) : (
            <p className="aviso">
              Atlas todavía no tiene las cuentas anuales de esta empresa.
              {e.adr ? ' La SEC solo da las de las empresas de EE. UU.' : ''}
            </p>
          )}
        </section>

        <section className="panel">
          <h2>{experto ? 'Indicadores' : 'Cómo le va, en números'}</h2>
          <p className="tenue subtitulo">Calculados con sus últimos 12 meses</p>
          <div className="indicadores">
            {typeof e.margen === 'number' && (
              <Indicador
                nombre={experto ? 'Margen neto' : 'Margen de beneficio'}
                valor={pct(e.margen, 1)}
                explicacion="De cada 100 $ que vende, cuántos le quedan de beneficio después de pagarlo todo."
              />
            )}
            {typeof e.crecIngresos === 'number' && (
              <Indicador
                nombre="Crecimiento de las ventas"
                valor={<span className={e.crecIngresos >= 0 ? 'sube' : 'baja'}>{pctSigno(e.crecIngresos, 1)}</span>}
                explicacion={`Cuánto más (o menos) ha vendido que un año antes.${typeof e.crecIngresos5 === 'number' ? ` Media de los últimos 5 años: ${pctSigno(e.crecIngresos5, 1)} al año.` : ''}`}
              />
            )}
            {typeof e.roe === 'number' && (
              <Indicador
                nombre={experto ? 'ROE' : 'Rentabilidad para sus dueños (ROE)'}
                valor={pct(e.roe, 1)}
                explicacion="Cuánto gana al año por cada 100 $ de dinero propio de los accionistas. Sale muy alto en empresas que recompran muchas acciones."
              />
            )}
            {typeof e.deuda === 'number' && (
              <Indicador
                nombre={experto ? 'Deuda / fondos propios' : 'Deuda'}
                valor={`${numero(e.deuda, 2)} veces`}
                explicacion="Cuántos dólares debe por cada dólar propio. Por debajo de 1 debe menos de lo que tiene; los bancos siempre salen altos."
              />
            )}
            {typeof e.beta === 'number' && (
              <Indicador
                nombre={experto ? 'Beta' : 'Cuánto se mueve (beta)'}
                valor={numero(e.beta, 2)}
                explicacion="1 significa que sube y baja como la bolsa en general; más de 1, que sus movimientos son más bruscos."
              />
            )}
            {experto && typeof e.perFuturo === 'number' && e.perFuturo > 0 && (
              <Indicador nombre="PER estimado" valor={numero(e.perFuturo, 1)} explicacion="El PER calculado con los beneficios que los analistas esperan para el próximo año." />
            )}
            {typeof e.rentAño === 'number' && (
              <Indicador
                nombre="Precio en lo que va de año"
                valor={<span className={e.rentAño >= 0 ? 'sube' : 'baja'}>{pctSigno(e.rentAño, 1)}</span>}
                explicacion="Cuánto ha cambiado el precio de la acción desde el 1 de enero, sin contar dividendos."
              />
            )}
          </div>
          <p className="tenue pequeño fuente">Fuente: Finnhub{datos?.actualizado ? `, datos del ${fechaCorta(datos.actualizado)}` : ''}.</p>
        </section>
      </div>

      <AlertasEmpresa e={e} />

      <FondosQueLaLlevan nombre={e.n} carteras={carteras} fondos={fondos} />
    </div>
  );
}
