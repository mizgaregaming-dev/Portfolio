export default function Beyond({ items }) {
  return (
    <section className="sec wrap" id="beyond" data-shape="globe" aria-labelledby="beyond-title">
      <div className="sec__head g reveal-rule"><h2 className="label" id="beyond-title">Away from the keyboard</h2></div>
      <div className="beyond g">
        <ul className="beyond__list">
          {items.map((b) => (
            <li key={b.word}><span className="beyond__word">{b.word}</span><span className="beyond__note">{b.note}</span></li>
          ))}
        </ul>
        <figure className="beyond__fig">
          <img src="/img/sushi-shop.webp" width="1200" height="942" loading="lazy" alt="A 3D-modelled Japanese sushi shop with green awnings, wooden slats and plants growing over the roof" />
          <figcaption>A scene I modelled in Blender</figcaption>
        </figure>
      </div>
    </section>
  );
}
