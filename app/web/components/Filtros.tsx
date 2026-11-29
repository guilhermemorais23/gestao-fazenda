// Filtros do Dashboard: já no lugar e no formato finais, mas desligados até a Parte 2.
const FILTROS = [
  { id: "filtro-periodo", rotulo: "Período", valor: "Últimos 30 dias" },
  { id: "filtro-especie", rotulo: "Espécie", valor: "Todas" },
  { id: "filtro-lote", rotulo: "Lote", valor: "Todos" },
];

export default function Filtros() {
  return (
    <div className="filtros" role="group" aria-label="Filtros">
      {FILTROS.map((f) => (
        <div className="filtro" key={f.id}>
          <label htmlFor={f.id}>{f.rotulo}</label>
          <select id={f.id} disabled defaultValue={f.valor} aria-describedby="aviso-filtros">
            <option value={f.valor}>{f.valor}</option>
          </select>
        </div>
      ))}
      <p className="filtros-aviso" id="aviso-filtros">
        Filtros funcionam a partir da Parte 2
      </p>
    </div>
  );
}
