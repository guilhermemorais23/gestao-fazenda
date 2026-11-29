type Props = { titulo: string; descricao: string };

export default function BlocoReservado({ titulo, descricao }: Props) {
  return (
    <section className="bloco">
      <h3>{titulo}</h3>
      <div className="bloco-area">
        <p>{descricao}</p>
      </div>
    </section>
  );
}
