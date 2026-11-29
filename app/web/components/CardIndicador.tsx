type Props = {
  titulo: string;
  /** null = ainda sem dado (Parte 1): mostra o traço. */
  valor: string | null;
  dica: string;
};

export default function CardIndicador({ titulo, valor, dica }: Props) {
  return (
    <article className="card">
      <h3>{titulo}</h3>
      {valor === null ? (
        <>
          <p className="card-valor" role="img" aria-label="sem dado ainda">
            —
          </p>
          <p className="card-aux">Disponível na Parte 2</p>
        </>
      ) : (
        <p className="card-valor">{valor}</p>
      )}
      <p className="card-dica">{dica}</p>
    </article>
  );
}
