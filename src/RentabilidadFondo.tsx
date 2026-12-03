// RENTABILIDAD DE UN FONDO: las cifras que publica MyInvestor (este año, 1, 3 y 5 años y volatilidad).
// No hay gráfico: las fuentes gratuitas no dan el precio diario de los fondos europeos, y Atlas no dibuja
// líneas inventadas. Si un fondo no tiene estas cifras, esta sección no aparece.

import { fechaCorta, numero, pctSigno } from './datos';
import type { Fondo } from './fondos';

const PERIODOS: [keyof NonNullable<Fondo['rent']>, string, boolean][] = [
  ['ytd', 'Este año', false],
  ['a1', 'Último año', false],
  ['a3', '3 años', true],
  ['a5', '5 años', true],
];

export function RentabilidadFondo({ fondo, experto }: { fondo: Fondo; experto: boolean }) {
  const r = fondo.rent;
  if (!r) return null;
  const hoy5 = r.a5 !== null ? 1000 * (1 + r.a5 / 100) ** 5 : null;

  return (
    <section className="panel">
      <h2>Rentabilidad</h2>
      <p className="tenue subtitulo">
        {hoy5 !== null
          ? `1.000 € invertidos hace 5 años serían hoy unos ${numero(hoy5, 0)} €.`
          : 'Cuánto ha ganado o perdido el fondo en cada periodo.'}
      </p>
      <div className="cifras cifras-rent">
        {PERIODOS.map(([clave, nombre, anual]) => {
          const v = r[clave];
          return (
            <div className="cifra" key={clave}>
              <div className="cifra-rotulo">{nombre}</div>
              <div className="cifra-valor">{v === null ? <span className="tenue">—</span> : <span className={v >= 0 ? 'sube' : 'baja'}>{pctSigno(v, 1)}</span>}</div>
              {anual && v !== null && <div className="cifra-pie">{experto ? 'Anualizada' : 'De media cada año'}</div>}
            </div>
          );
        })}
        {typeof fondo.vol === 'number' && (
          <div className="cifra">
            <div className="cifra-rotulo">{experto ? 'Volatilidad 1 año' : 'Cuánto se mueve'}</div>
            <div className="cifra-valor">{numero(fondo.vol, 1)} %</div>
            {!experto && <div className="cifra-pie">Cuanto más alta, más sube y baja su precio.</div>}
          </div>
        )}
      </div>
      <p className="tenue pequeño fuente">
        Datos publicados por MyInvestor{fondo.fechaDatos ? ` (del ${fechaCorta(fondo.fechaDatos)})` : ''}
        {fondo.divisa && fondo.divisa !== 'EUR' ? `, en ${fondo.divisa}` : ''}, ya descontada la comisión. Lo que ganó un fondo en
        el pasado no asegura lo que ganará en el futuro.
      </p>
    </section>
  );
}
