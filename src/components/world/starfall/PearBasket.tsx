
/** One to three individual pears fit inside the rim. For a full basket use the complete painting. */
export function PearBasket({ count }: { count: number }) {
  return <span className="sf-wicker" aria-hidden="true">
    <img src={"/art/starfall/archive/" + (count > 3 ? "basket" : "basket-empty") + ".webp"} alt="" />
    {count > 0 && count <= 3 && Array.from({ length: count }, (_, i) =>
      <img key={i} className="sf-wicker-pear" src="/art/starfall/archive/pear.webp" alt="" />)}
  </span>;
}
