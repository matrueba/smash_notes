import type { StringNumber } from "@/domain/music";
import css from "./tuner.module.css";

/** Drawing of the headstock with the active string highlighted. */
export function Headstock({ active }: { active: StringNumber | null }) {
  const pegs = [
    { s: 4, x: 62, y: 60 }, { s: 5, x: 62, y: 132 }, { s: 6, x: 62, y: 204 },
    { s: 3, x: 138, y: 60 }, { s: 2, x: 138, y: 132 }, { s: 1, x: 138, y: 204 },
  ];
  /** Horizontal position of each string at the nut. */
  const nut: Record<number, number> = { 6: 76, 5: 86, 4: 95, 3: 105, 2: 114, 1: 124 };
  return (
    <svg viewBox="0 0 200 310" className={css.wood} aria-hidden>
      <path d="M40 34L20 6L74 20L100 4L126 20L180 6L160 34L166 226L136 262V310H64V262L34 226Z" fill="#c4163c" stroke="#0b0710" strokeWidth="7" strokeLinejoin="round" />
      <path d="M40 34L20 6L74 20L100 4V120L34 226Z" fill="#ff1f4b" />
      <path d="M68 268H132V310H68Z" fill="#1c1026" />
      <path d="M62 256H138V268H62Z" fill="#f6f1ff" />
      {pegs.map(({ s, x, y }) => (
        <g key={s}>
          <path d={`M${x} ${y}L${nut[s]} 258V310`} fill="none" stroke={active === s ? "#fff" : "#d9c9ea"} strokeWidth={active === s ? 5 : 1.2 + s * 0.25} />
          <path d={x < 100 ? `M2 ${y - 7}H40V${y + 7}H2Z` : `M160 ${y - 7}H198V${y + 7}H160Z`} fill="#cbbcdc" />
          <circle cx={x} cy={y} r="11" fill={active === s ? "#fff" : "#cbbcdc"} stroke="#0b0710" strokeWidth="4" />
        </g>
      ))}
    </svg>
  );
}
