export default function SiteIntro({ headingLevel = 1 }) {
  const Heading = headingLevel === 2 ? "h2" : "h1";
  return (
    <>
      <Heading className="site-intro-heading">校則を、<br /><span>同じ項目で見比べる</span></Heading>
      <p>校則を見える化し、知る・比較することを通じて、よりよい学校づくりにつなげます。</p>
    </>
  );
}
