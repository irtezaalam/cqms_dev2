import { Card, CardHeader, CardBody } from "@/components/ui/card";

export interface TrendPoint {
  weekStart: string; // "YYYY-MM-DD"
  created: number;
  closed: number;
}

const WIDTH = 600;
const HEIGHT = 200;
const PADDING = { top: 12, right: 12, bottom: 28, left: 28 };
const INNER_WIDTH = WIDTH - PADDING.left - PADDING.right;
const INNER_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom;

function shortLabel(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(isoDate)
  );
}

/**
 * "Issue trends" — listed explicitly in AGENTS.md's Management Dashboard
 * requirements, flagged as unbuilt across two earlier rounds, and the
 * first thing an executive actually wants ("is this better or worse than
 * last month"). Built as plain SVG rather than adding a charting library:
 * AGENTS.md's own AI coding rules say "do not introduce new libraries
 * without approval," and two polylines on a shared scale doesn't need one.
 *
 * All geometry is computed defensively — Math.max(1, ...) guards against
 * an all-zero dataset causing division by zero, and denominators use
 * Math.max(1, n) so a single-point dataset can't divide by zero either
 * (shouldn't happen with the default 8-week window, but costs nothing to
 * guard against a caller passing a shorter window).
 */
export function TrendChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <h3 className="font-medium">Issue trends</h3>
        </CardHeader>
        <CardBody>
          <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">Not enough data yet.</p>
        </CardBody>
      </Card>
    );
  }

  const maxValue = Math.max(1, ...data.flatMap((d) => [d.created, d.closed]));
  const xStep = INNER_WIDTH / Math.max(1, data.length - 1);

  const xFor = (i: number) => PADDING.left + i * xStep;
  const yFor = (value: number) => PADDING.top + INNER_HEIGHT - (value / maxValue) * INNER_HEIGHT;

  const createdPoints = data.map((d, i) => `${xFor(i)},${yFor(d.created)}`).join(" ");
  const closedPoints = data.map((d, i) => `${xFor(i)},${yFor(d.closed)}`).join(" ");

  // Label roughly every other week so labels don't crowd on a narrow
  // screen — always includes the first and last point regardless of spacing.
  const labelEvery = data.length > 6 ? 2 : 1;

  return (
    <Card>
      <CardHeader>
        <h3 className="font-medium">Issue trends</h3>
        <div className="flex items-center gap-3 text-xs text-charcoal-600 dark:text-concrete-200/70">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-site-orange" /> Created
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-site-green" /> Closed
          </span>
        </div>
      </CardHeader>
      <CardBody>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label="Issues created and closed per week">
          {/* baseline */}
          <line
            x1={PADDING.left}
            y1={PADDING.top + INNER_HEIGHT}
            x2={WIDTH - PADDING.right}
            y2={PADDING.top + INNER_HEIGHT}
            className="stroke-charcoal-900/10 dark:stroke-white/10"
            strokeWidth={1}
          />
          {/* y-axis max label */}
          <text x={2} y={PADDING.top + 4} className="fill-charcoal-500 dark:fill-concrete-200/50" fontSize={9}>
            {maxValue}
          </text>

          <polyline points={createdPoints} fill="none" className="stroke-site-orange" strokeWidth={2} />
          <polyline points={closedPoints} fill="none" className="stroke-site-green" strokeWidth={2} />

          {data.map((d, i) => (
            <g key={d.weekStart}>
              <circle cx={xFor(i)} cy={yFor(d.created)} r={2.5} className="fill-site-orange" />
              <circle cx={xFor(i)} cy={yFor(d.closed)} r={2.5} className="fill-site-green" />
              {(i % labelEvery === 0 || i === data.length - 1) && (
                <text
                  x={xFor(i)}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  className="fill-charcoal-500 dark:fill-concrete-200/50"
                  fontSize={9}
                >
                  {shortLabel(d.weekStart)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </CardBody>
    </Card>
  );
}
