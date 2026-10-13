interface HourBreakdownProps {
  data: { name: string; hours: number }[];
  colorForItem: (name: string, index: number) => string;
}

export function HourBreakdown({ data, colorForItem }: HourBreakdownProps) {
  const maximum = Math.max(1, ...data.map(item => item.hours));
  const total = data.reduce((s, item) => s + item.hours, 0);

  return (
    <ul className="space-y-5" aria-label="Timfördelning">
      {data.map((item, index) => (
        <li key={item.name} className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
            <span className="min-w-0 flex-1 basis-48 whitespace-normal break-words [overflow-wrap:anywhere]">
              {item.name}
            </span>
            <span className="mono shrink-0 whitespace-nowrap font-medium tabular-nums">
              {item.hours.toLocaleString('sv-SE', { maximumFractionDigits: 2 })} h
            </span>
          </div>
          <svg className="block h-3 w-full rounded-sm bg-muted" aria-hidden="true">
            <rect
              width={`${Math.max(0, item.hours) / maximum * 100}%`}
              height="100%"
              rx="2"
              fill={colorForItem(item.name, index)}
            />
          </svg>
        </li>
      ))}
      <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t pt-3 text-sm font-semibold">
        <span className="min-w-0 flex-1 basis-48 whitespace-normal break-words [overflow-wrap:anywhere]">
          Summa
        </span>
        <span className="mono shrink-0 whitespace-nowrap tabular-nums">
          {total.toLocaleString('sv-SE', { maximumFractionDigits: 2 })} h
        </span>
      </li>
    </ul>
  );
}
