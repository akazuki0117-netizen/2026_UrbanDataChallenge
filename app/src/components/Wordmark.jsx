/* サイト名のロゴ文字「KŌSOKU」。Ō の長音の線（マクロン）だけを赤い線で描く。
 * 線があると「こうそく（校則）」、ないと「こそく（姑息）」になるので、線は省かない。読み上げは「KŌSOKU（校則）」にする */
export default function Wordmark() {
  return (
    <>
      <span className="sr-only">KŌSOKU（校則）</span>
      <span className="wordmark" aria-hidden="true">K<span className="wordmark-long">O</span>SOKU</span>
    </>
  );
}
