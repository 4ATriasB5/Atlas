// Ficha de país: sus empresas más grandes (de las que sigue Atlas) y los fondos que copian su bolsa.
// Todo sale de los datos ya descargados (empresas.json, fondos.json, bolsas.json): no hay nada escrito a mano.

import { useEffect, useState } from 'react';
import { type Bolsa, type Datos, dinero, pctSigno } from './datos';
import { type DatosEmpresas, type EmpresaBolsa, type Historico, cargarEmpresas, cargarHistorico, tamaño } from './empresas';
import { GraficoPrecio } from './GraficoPrecio';
import { type DatosFondos, type Fondo, cargarFondos, comisionTexto } from './fondos';

/** Nombres de país que usan las empresas y los fondos y que no coinciden con los del Banco Mundial. */
const ALIAS: Record<string, string> = { 'Corea del Sur': 'KOR', 'EE. UU.': 'USA' };

function isoDe(nombre: string | undefined, datos: Datos): string | null {
  if (!nombre) return null;
  if (ALIAS[nombre]) return ALIAS[nombre];
  for (const p of Object.values(datos.paises)) if (p.nombre === nombre) return p.iso3;
  return null;
}

/** Un fondo «copia un índice» si es un ETF o su nombre nombra un índice conocido. */
const INDICE = /\b(index|índice|indice|indexado|msci|ibex|s&p|ftse|nikkei|topix|dax|cac|stoxx|nasdaq|kospi|nifty|sensex|tracker|core)\b/i;
const esIndexado = (f: Fondo) => f.tipo === 'ETF' || INDICE.test(f.nombre);

/** Fondos de acciones de ese país: los clasificados así o los que tienen al menos el 60 % de su dinero en él. */
function fondosDelPais(fondos: Fondo[], iso3: string, datos: Datos): Fondo[] {
  return fondos.filter((f) => {
    if (f.clase && f.clase !== 'Acciones') return false;
    if (isoDe(f.region, datos) === iso3) return true;
    return f.paises.some((p) => p.p >= 60 && isoDe(p.n, datos) === iso3);
  });
}

function Cambio({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <span className="tenue">—</span>;
  return <span className={v > 0 ? 'sube' : v < 0 ? 'baja' : 'tenue'}>{pctSigno(v, 2)}</span>;
}

interface Props {
  datos: Datos;
  iso3: string;
  nombrePais: string;
  experto: boolean;
  /** lista escrita a mano, para los países sin ninguna empresa en Atlas */
  editorial?: [string, string][];
}

export function MercadoPais({ datos, iso3, nombrePais, experto, editorial }: Props) {
  const [empresas, setEmpresas] = useState<DatosEmpresas | null | undefined>(undefined);
  const [fondos, setFondos] = useState<DatosFondos | null | undefined>(undefined);

  useEffect(() => {
    cargarEmpresas().then(setEmpresas);
    cargarFondos().then(setFondos);
  }, []);

  const suyas: EmpresaBolsa[] = (empresas?.empresas ?? [])
    .filter((e) => isoDe(e.pais || 'Estados Unidos', datos) === iso3 && tamaño(e))
    .sort((a, b) => (tamaño(b) ?? 0) - (tamaño(a) ?? 0));

  const todos = fondos ? fondosDelPais(fondos.fondos, iso3, datos) : [];
  const indexados = todos.filter(esIndexado).sort((a, b) => (a.comision ?? 99) - (b.comision ?? 99));
  const activos = todos.filter((f) => !esIndexado(f)).sort((a, b) => (a.comision ?? 99) - (b.comision ?? 99));
  const bolsa: Bolsa | undefined = datos.bolsas[iso3];
  const [grafico, setGrafico] = useState<Historico | null>(null);
  useEffect(() => {
    setGrafico(null);
    if (!bolsa) return;
    let vigente = true;
    cargarHistorico(bolsa.simbolo).then((h) => vigente && setGrafico(h));
    return () => {
      vigente = false;
    };
  }, [bolsa]);

  return (
    <>
      <section className="panel cristal">
        <h2>Sus empresas más grandes</h2>
        {empresas === undefined ? (
          <p className="tenue">Cargando empresas…</p>
        ) : suyas.length ? (
          <>
            <p className="tenue subtitulo">
              Ordenadas por su valor en bolsa. Solo las que sigue Atlas: cotizan en EE. UU., aunque sean de {nombrePais}.
            </p>
            <div className="empresas">
              {suyas.slice(0, 8).map((e) => (
                <a key={e.t} className="empresa cristal enlace-tarjeta" href={`#/empresa/${e.t}`}>
                  <div className="empresa-sector">{e.s}</div>
                  <div className="empresa-nombre">{e.n}</div>
                  <div className="empresa-cifras">
                    <span className="tenue">{dinero(tamaño(e) ?? 0, experto)}</span>
                    <Cambio v={e.cambio} />
                  </div>
                </a>
              ))}
            </div>
            {suyas.length > 8 && (
              <p className="tenue pequeño">
                Y {suyas.length - 8} más en <a href="#/empresas">Empresas</a>.
              </p>
            )}
          </>
        ) : editorial ? (
          <>
            <p className="tenue subtitulo">
              Atlas no sigue ninguna empresa de {nombrePais} (solo las que cotizan en EE. UU.). Esta es una lista escrita a
              mano, sin datos.
            </p>
            <div className="empresas">
              {editorial.map(([nombre, sector]) => (
                <div key={nombre} className="empresa cristal">
                  <div className="empresa-sector">{sector}</div>
                  <div className="empresa-nombre">{nombre}</div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="tenue">Atlas no sigue ninguna empresa de {nombrePais}: solo tiene las que cotizan en EE. UU.</p>
        )}
      </section>

      <section className="panel cristal">
        <h2>Fondos que copian su bolsa</h2>
        <p className="tenue subtitulo">
          Un fondo indexado compra todas las empresas de un índice (la lista de las principales de un país) en su
          proporción: es la forma más sencilla de «comprar» la bolsa de {nombrePais}.
        </p>
        {bolsa && (
          <div className="indice-pais cristal">
            <div>
              <div className="empresa-sector">Termómetro que usa Atlas</div>
              <div className="empresa-nombre">
                {bolsa.nombre} <span className="tenue">({bolsa.simbolo})</span>
              </div>
              <div className="tenue pequeño">
                Fondo cotizado de EE. UU. que copia el índice principal del país. Desde España a veces no se puede comprar:
                mira los de abajo.
              </div>
            </div>
            <div className="indice-cifras">
              <div className="indice-precio">{bolsa.cierre.toLocaleString('es-ES', { maximumFractionDigits: 2 })} $</div>
              <Cambio v={bolsa.cambioPct} />
            </div>
          </div>
        )}
        {bolsa && grafico && (grafico.puntos.length > 3 || (grafico.intradia?.length ?? 0) > 3) && (
          <div className="grafico-bolsa">
            <p className="tenue pequeño">Cómo ha ido la bolsa de {nombrePais}, medida con {bolsa.simbolo} (en dólares)</p>
            <GraficoPrecio key={bolsa.simbolo} puntos={grafico.puntos} intradia={grafico.intradia} />
          </div>
        )}
        {fondos === undefined ? (
          <p className="tenue">Cargando fondos…</p>
        ) : indexados.length ? (
          <div className="fondos-pais">
            {indexados.slice(0, 6).map((f) => (
              <FondoTarjeta key={f.isin} f={f} />
            ))}
          </div>
        ) : (
          <p className="tenue">Ningún fondo indexado de {nombrePais} en tu catálogo de Trade Republic y MyInvestor.</p>
        )}
        {activos.length > 0 && (
          <details className="mas-fondos">
            <summary>
              {activos.length} fondo{activos.length === 1 ? '' : 's'} de gestión activa de {nombrePais} (no copian un índice: un
              gestor elige las empresas)
            </summary>
            <div className="fondos-pais">
              {activos.slice(0, 12).map((f) => (
                <FondoTarjeta key={f.isin} f={f} />
              ))}
            </div>
          </details>
        )}
      </section>
    </>
  );
}

function FondoTarjeta({ f }: { f: Fondo }) {
  const donde = [f.tradeRepublic ? 'Trade Republic' : null, f.myInvestor === 'si' ? 'MyInvestor' : null].filter(Boolean).join(' · ');
  return (
    <a className="fondo-pais cristal enlace-tarjeta" href={`#/fondo/${f.isin}`}>
      <div className="empresa-sector">
        {f.tipo} · {f.gestora}
      </div>
      <div className="empresa-nombre">{f.nombre}</div>
      <div className="empresa-cifras">
        <span className="tenue">Comisión {comisionTexto(f.comision)}</span>
        {f.rent?.a1 !== null && f.rent?.a1 !== undefined && (
          <span>
            1 año <Cambio v={f.rent.a1} />
          </span>
        )}
      </div>
      {donde && <div className="tenue pequeño">{donde}</div>}
    </a>
  );
}
