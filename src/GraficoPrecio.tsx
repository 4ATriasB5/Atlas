// GRÁFICO DEL PRECIO, estilo «cristal»: periodos (1D, 5D, 1M, 6M, Año, 1A, 5A, Todo), etiqueta al pasar por encima
// y medición de un tramo arrastrando el ratón o el dedo sobre la línea.
// Solo dibuja precios reales: si para un periodo no hay datos suficientes, su botón no aparece.

import { type PointerEvent, useMemo, useState } from 'react';
import { numero, pctSigno } from './datos';

const VERDE = '#2ED3A0';
const ROJO = '#F6465D';

const dolares = (v: number, dec = 2) => `${numero(v, dec)} $`;
const diaCorto = (f: string) => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const DIA = 86_400_000;

/** Cifras de la última sesión (de Finnhub). */
export interface DatosDia {
  precio: number;
  cambio: number | null;
  apertura: number | null;
  maximo: number | null;
  minimo: number | null;
  anterior: number | null;
  fecha: string | null;
}

type ClavePeriodo = '1D' | '5D' | '1M' | '6M' | 'Año' | '1A' | '5A' | 'Todo';

/** Fecha desde la que empieza cada periodo, contando hacia atrás desde el último dato. */
function desde(clave: ClavePeriodo, ultimo: Date): Date | null {
  const d = new Date(ultimo);
  switch (clave) {
    case '5D':
      return new Date(ultimo.getTime() - 7 * DIA); // 5 sesiones ≈ una semana natural
    case '1M':
      d.setMonth(d.getMonth() - 1);
      return d;
    case '6M':
      d.setMonth(d.getMonth() - 6);
      return d;
    case 'Año':
      return new Date(Date.UTC(ultimo.getUTCFullYear(), 0, 1));
    case '1A':
      d.setFullYear(d.getFullYear() - 1);
      return d;
    case '5A':
      d.setFullYear(d.getFullYear() - 5);
      return d;
    default:
      return null;
  }
}

/** Puntos del periodo, más el último cierre anterior para medir la variación desde ahí. */
function recortar(puntos: [string, number][], clave: ClavePeriodo): [string, number][] {
  const inicio = desde(clave, new Date(puntos[puntos.length - 1][0]));
  if (!inicio) return puntos;
  const corte = inicio.toISOString().slice(0, 10);
  const primero = puntos.findIndex((p) => p[0] >= corte);
  if (primero < 0) return [];
  return puntos.slice(Math.max(0, primero - 1));
}

const ETIQUETAS: Record<ClavePeriodo, string> = {
  '1D': '1D',
  '5D': '5D',
  '1M': '1M',
  '6M': '6M',
  Año: 'Este año',
  '1A': '1A',
  '5A': '5A',
  Todo: 'Todo',
};
const AYUDA: Record<ClavePeriodo, string> = {
  '1D': 'Último día',
  '5D': 'Últimas 5 sesiones',
  '1M': 'Último mes',
  '6M': 'Últimos 6 meses',
  Año: 'Desde el 1 de enero',
  '1A': 'Último año',
  '5A': 'Últimos 5 años',
  Todo: 'Todo el historial',
};

interface Props {
  puntos: [string, number][];
  dia?: DatosDia | null;
}

export function GraficoPrecio({ puntos, dia }: Props) {
  const periodos = useMemo(() => {
    const lista: ClavePeriodo[] = [];
    if (dia) lista.push('1D');
    for (const c of ['5D', '1M', '6M', 'Año', '1A', '5A', 'Todo'] as ClavePeriodo[]) {
      // un periodo sale si tiene al menos 4 precios (con 2 o 3 no se puede dibujar una línea honesta)
      if (c === 'Todo' || recortar(puntos, c).length >= 4) lista.push(c);
    }
    // «Todo» solo si añade algo respecto a 5 años
    if (lista.includes('5A') && recortar(puntos, '5A').length >= puntos.length - 1) lista.splice(lista.indexOf('Todo'), 1);
    return lista;
  }, [puntos, dia]);

  const [periodo, setPeriodo] = useState<ClavePeriodo>(() => (periodos.includes('1A') ? '1A' : periodos[periodos.length - 1]));
  const elegir = (c: ClavePeriodo) => {
    setPeriodo(c);
    setTramo(null);
  };

  const serie = useMemo(() => (periodo === '1D' ? [] : recortar(puntos, periodo)), [puntos, periodo]);
  const [sobre, setSobre] = useState<number | null>(null);
  const [tramo, setTramo] = useState<{ a: number; b: number } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  return (
    <div className="grafico-cristal cristal">
      <div className="grafico-periodos" role="group" aria-label="Periodo del gráfico">
        {periodos.map((c) => (
          <button key={c} type="button" title={AYUDA[c]} className={c === periodo ? 'activo' : ''} aria-pressed={c === periodo} onClick={() => elegir(c)}>
            {ETIQUETAS[c]}
          </button>
        ))}
      </div>
      {periodo === '1D' && dia ? (
        <Dia dia={dia} />
      ) : serie.length > 1 ? (
        <Linea
          serie={serie}
          sobre={sobre}
          setSobre={setSobre}
          tramo={tramo}
          setTramo={setTramo}
          arrastrando={arrastrando}
          setArrastrando={setArrastrando}
          periodo={periodo}
        />
      ) : (
        <p className="tenue">No hay precios suficientes para este periodo.</p>
      )}
    </div>
  );
}

// ───────────── La línea ─────────────

interface PropsLinea {
  serie: [string, number][];
  sobre: number | null;
  setSobre: (i: number | null) => void;
  tramo: { a: number; b: number } | null;
  setTramo: (t: { a: number; b: number } | null) => void;
  arrastrando: boolean;
  setArrastrando: (v: boolean) => void;
  periodo: ClavePeriodo;
}

function Linea({ serie, sobre, setSobre, tramo, setTramo, arrastrando, setArrastrando, periodo }: PropsLinea) {
  const n = serie.length;
  const valores = serie.map((p) => p[1]);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const ANCHO = 1000;
  const ALTO = 280;
  const x = (i: number) => (i / (n - 1)) * ANCHO;
  const y = (v: number) => 14 + (1 - (v - min) / (max - min || 1)) * (ALTO - 28);
  const linea = serie.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(' ');
  const variacion = (valores[n - 1] / valores[0] - 1) * 100;
  const color = variacion >= 0 ? VERDE : ROJO;

  const indice = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - caja.left) / caja.width) * (n - 1))));
  };
  const bajar = (e: PointerEvent<HTMLDivElement>) => {
    const i = indice(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastrando(true);
    setTramo({ a: i, b: i });
  };
  const mover = (e: PointerEvent<HTMLDivElement>) => {
    const i = indice(e);
    setSobre(i);
    if (arrastrando && tramo) setTramo({ a: tramo.a, b: i });
  };
  const subir = () => {
    setArrastrando(false);
    if (tramo && tramo.a === tramo.b) setTramo(null); // un toque sin arrastrar borra la medición
  };

  // Semanal o diario: si entre dos precios hay más de 3 días, son cierres semanales.
  const semanal = (i: number) => i > 0 && new Date(serie[i][0]).getTime() - new Date(serie[i - 1][0]).getTime() > 4 * DIA;
  const punto = sobre !== null && sobre < n ? serie[sobre] : null;
  const desdeInicio = punto ? (punto[1] / valores[0] - 1) * 100 : null;

  const izq = tramo ? Math.min(tramo.a, tramo.b) : 0;
  const der = tramo ? Math.max(tramo.a, tramo.b) : 0;
  const hayTramo = tramo !== null && der > izq;
  const varTramo = hayTramo ? (serie[der][1] / serie[izq][1] - 1) * 100 : 0;
  const difTramo = hayTramo ? serie[der][1] - serie[izq][1] : 0;
  const pctX = (i: number) => (i / (n - 1)) * 100;

  return (
    <>
      <div className="grafico-resumen">
        {hayTramo ? (
          <p>
            <span className="tenue">
              Del {diaCorto(serie[izq][0])} al {diaCorto(serie[der][0])}:
            </span>{' '}
            <strong className={varTramo >= 0 ? 'sube' : 'baja'}>
              {pctSigno(varTramo, 2)} ({difTramo >= 0 ? '+' : '−'}
              {dolares(Math.abs(difTramo))})
            </strong>{' '}
            <button type="button" className="boton-texto" onClick={() => setTramo(null)}>
              Quitar
            </button>
          </p>
        ) : (
          <p>
            <span className="tenue">{AYUDA[periodo]}:</span>{' '}
            <strong className={variacion >= 0 ? 'sube' : 'baja'}>{pctSigno(variacion, 2)}</strong>
            <span className="tenue pequeño"> · arrastra sobre el gráfico para medir un tramo</span>
          </p>
        )}
      </div>
      <div
        className="precio-grafico grafico-puntos"
        onPointerDown={bajar}
        onPointerMove={mover}
        onPointerUp={subir}
        onPointerCancel={subir}
        onPointerLeave={() => !arrastrando && setSobre(null)}
        role="img"
        aria-label={`Precio de la acción: de ${dolares(valores[0])} el ${diaCorto(serie[0][0])} a ${dolares(valores[n - 1])} el ${diaCorto(serie[n - 1][0])}`}
      >
        <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="relleno-precio" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.22" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {hayTramo && <rect x={x(izq)} y={0} width={x(der) - x(izq)} height={ALTO} fill="rgba(253,199,0,0.08)" />}
          <path d={`${linea} L${ANCHO} ${ALTO} L0 ${ALTO} Z`} fill="url(#relleno-precio)" />
          <path d={linea} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <span className="precio-tope arriba">{dolares(max, max >= 100 ? 0 : 2)}</span>
        <span className="precio-tope abajo">{dolares(min, min >= 100 ? 0 : 2)}</span>
        {hayTramo && (
          <>
            <i className="tramo-borde" style={{ left: `${pctX(izq)}%` }} />
            <i className="tramo-borde" style={{ left: `${pctX(der)}%` }} />
          </>
        )}
        {punto && sobre !== null && (
          <>
            <i className="precio-raya" style={{ left: `${pctX(sobre)}%` }} />
            <i className="precio-horizontal" style={{ top: `${(y(punto[1]) / ALTO) * 100}%` }} />
            <i className="precio-punto" style={{ left: `${pctX(sobre)}%`, top: `${(y(punto[1]) / ALTO) * 100}%` }} />
            <span className="precio-pastilla" style={{ top: `${(y(punto[1]) / ALTO) * 100}%` }}>
              {dolares(punto[1])}
            </span>
            <div className={`precio-etiqueta cristal ${pctX(sobre) > 60 ? 'a-la-izquierda' : ''}`} style={{ left: `${pctX(sobre)}%` }}>
              <div className="tenue pequeño">{semanal(sobre) ? `Semana del ${diaCorto(punto[0])}` : diaCorto(punto[0])}</div>
              <div className="etiqueta-fila">
                <span className="tenue">Cierre</span>
                <strong>{dolares(punto[1])}</strong>
              </div>
              {desdeInicio !== null && sobre > 0 && (
                <div className="etiqueta-fila">
                  <span className="tenue">Desde el inicio</span>
                  <strong className={desdeInicio >= 0 ? 'sube' : 'baja'}>{pctSigno(desdeInicio, 2)}</strong>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <div className="precio-fechas tenue pequeño">
        <span>{diaCorto(serie[0][0])}</span>
        <span>{diaCorto(serie[n - 1][0])}</span>
      </div>
    </>
  );
}

// ───────────── 1D: las cifras del día ─────────────

function Dia({ dia }: { dia: DatosDia }) {
  const { precio, minimo, maximo, apertura, anterior } = dia;
  const hayRango = minimo !== null && maximo !== null && maximo > minimo;
  const donde = (v: number) => (hayRango ? Math.max(0, Math.min(100, ((v - minimo!) / (maximo! - minimo!)) * 100)) : 50);
  const filas: [string, number | null][] = [
    ['Apertura', apertura],
    ['Máximo del día', maximo],
    ['Mínimo del día', minimo],
    ['Cierre anterior', anterior],
  ];
  return (
    <div className="grafico-dia">
      <p>
        <span className="tenue">{dia.fecha ? `Sesión del ${diaCorto(dia.fecha)}` : 'Última sesión'}:</span>{' '}
        <strong className={(dia.cambio ?? 0) >= 0 ? 'sube' : 'baja'}>{dia.cambio !== null ? pctSigno(dia.cambio, 2) : '—'}</strong>{' '}
        <span className="tenue">· {dolares(precio)}</span>
      </p>
      {hayRango && (
        <div className="dia-rango">
          <div className="dia-barra">
            {anterior !== null && <i className="dia-marca anterior" style={{ left: `${donde(anterior)}%` }} title="Cierre anterior" />}
            {apertura !== null && <i className="dia-marca apertura" style={{ left: `${donde(apertura)}%` }} title="Apertura" />}
            <i className="dia-marca actual" style={{ left: `${donde(precio)}%` }} title="Último precio" />
          </div>
          <div className="precio-fechas tenue pequeño">
            <span>Mínimo {dolares(minimo!)}</span>
            <span>Máximo {dolares(maximo!)}</span>
          </div>
          <p className="tenue pequeño">
            Rayas: <span style={{ color: '#fff' }}>blanca = último precio</span> ·{' '}
            <span style={{ color: 'var(--naranja)' }}>amarilla = apertura</span> · gris = cierre anterior
          </p>
        </div>
      )}
      <div className="dia-cifras">
        {filas.map(([rotulo, v]) => (
          <div key={rotulo} className="cifra cristal">
            <div className="cifra-rotulo">{rotulo}</div>
            <div className="cifra-valor">{v !== null ? dolares(v) : '—'}</div>
          </div>
        ))}
      </div>
      <p className="tenue pequeño">
        Para 1D Atlas muestra las cifras reales de la sesión. No dibuja la línea minuto a minuto porque no tiene esos
        datos.
      </p>
    </div>
  );
}
