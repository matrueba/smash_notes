import { STRING_NUMBERS, type StringNumber } from "@/domain/music";
import css from "./player.module.css";

interface Props { target: StringNumber; label: string; stringLabel: (s: StringNumber) => string }

/** Drawing of the neck with the target string lit up. String 1 is on top. */
export function Neck({ target, label, stringLabel }: Props) {
  return (
    <svg className={css.neck} viewBox="0 0 1000 330" data-testid="neck" data-target={target} role="img" aria-label={label}>
      <path d="M120 10H1000V320H120Z" fill="#160c20" />
      {[300, 470, 630, 780, 920].map((x) => <path key={x} d={`M${x} 10V320`} stroke="#5b3d78" strokeWidth="5" />)}
      <path d="M112 10H126V320H112Z" fill="#f6f1ff" />
      {STRING_NUMBERS.map((s) => {
        const y = 38 + (s - 1) * 51;
        const on = s === target;
        return (
          <g key={s}>
            {on && <path d={`M112 ${y}H1000`} stroke="#ff1f4b" strokeWidth="24" opacity="0.45" />}
            <path d={`M112 ${y}H1000`} stroke={on ? "#fff" : "#a08ab6"} strokeWidth={1.5 + s * 0.8 + (on ? 3 : 0)} />
            <text x="56" y={y + 9} textAnchor="middle" className={css.stringLabel} fill={on ? "#fff" : "#c3b3d6"}>{stringLabel(s)}</text>
          </g>
        );
      })}
    </svg>
  );
}
