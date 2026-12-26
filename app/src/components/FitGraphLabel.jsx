import { useLayoutEffect, useRef, useState } from "react";

export default function FitGraphLabel({ label, percentage }) {
  const ref = useRef(null);
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    const parent = element?.parentElement;
    if (!element || !parent) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const style = getComputedStyle(parent);
      const available = parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const required = Math.max(...Array.from(element.children, (child) => child.getBoundingClientRect().width));
      setFits(available >= required + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    measure();
    document.fonts?.ready.then(measure);
    return () => { active = false; observer.disconnect(); };
  }, [label, percentage]);
  return <span ref={ref} className="graph-label" style={{ visibility: fits ? "visible" : "hidden" }} aria-hidden="true"><span className="dist-seg-name">{label}</span>{percentage != null ? <span className="dist-seg-pct">{percentage}</span> : null}</span>;
}
