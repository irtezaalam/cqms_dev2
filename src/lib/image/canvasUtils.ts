import { Group, Line, Polygon, Point } from 'fabric';

export function createArrowGroup(
  points: [number, number, number, number],
  strokeColor: string,
  strokeWidth: number
): Group {
  const [x1, y1, x2, y2] = points;
  const headLength = Math.max(15, strokeWidth * 3);
  const angle = Math.atan2(y2 - y1, x2 - x1);

  const line = new Line([x1, y1, x2, y2], {
    stroke: strokeColor,
    strokeWidth,
    originX: 'center',
    originY: 'center',
  });

  const arrowHead = new Polygon(
    [
      new Point(x2, y2),
      new Point(
        x2 - headLength * Math.cos(angle - Math.PI / 6),
        y2 - headLength * Math.sin(angle - Math.PI / 6)
      ),
      new Point(
        x2 - headLength * Math.cos(angle + Math.PI / 6),
        y2 - headLength * Math.sin(angle + Math.PI / 6)
      ),
    ],
    {
      fill: strokeColor,
      stroke: strokeColor,
      strokeWidth: 1,
      originX: 'center',
      originY: 'center',
    }
  );

  return new Group([line, arrowHead], {
    selectable: true,
    hasControls: true,
  });
}
