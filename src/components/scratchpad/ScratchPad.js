// Faz 9 — Skia çizim yüzeyi. Model (src/scratchpad.js) tarafından beslenir;
// dokunuşları nokta olarak yukarı aktarır, stroke'ları Skia'da çizer.
import React, { useMemo } from 'react';
import { Canvas, Circle, Path, Skia } from '@shopify/react-native-skia';
import { TOOL_ERASER } from '../../scratchpad';

function strokePath(stroke) {
  const path = Skia.Path.Make();
  const pts = stroke.points;
  if (pts.length === 0) return path;
  path.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) path.lineTo(pts[i].x, pts[i].y);
  return path;
}

export function ScratchPad({ strokes = [], enabled = true, onStart, onActive, onEnd, style }) {
  const items = useMemo(
    () => strokes.map((s) => ({ ...s, path: strokePath(s) })),
    [strokes],
  );

  const toPoint = (e) => ({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY });
  const handleStart = (e) => { if (enabled && onStart) onStart(toPoint(e)); };
  const handleMove = (e) => { if (enabled && onActive) onActive(toPoint(e)); };
  const handleEnd = () => { if (enabled && onEnd) onEnd(); };

  return (
    <Canvas
      style={style}
      onTouchStart={handleStart}
      onTouchMove={handleMove}
      onTouchEnd={handleEnd}
      onTouchCancel={handleEnd}
    >
      {items.map((item) => {
        const common = {
          style: 'stroke',
          strokeWidth: item.width,
          strokeCap: 'round',
          strokeJoin: 'round',
          color: item.tool === TOOL_ERASER ? '#FFFFFF' : item.color,
          blendMode: item.tool === TOOL_ERASER ? 'clear' : 'normal',
        };
        if (item.points.length === 1) {
          const p = item.points[0];
          return (
            <Circle
              key={item.id}
              cx={p.x}
              cy={p.y}
              r={item.width / 2}
              color={item.tool === TOOL_ERASER ? '#FFFFFF' : item.color}
              blendMode={item.tool === TOOL_ERASER ? 'clear' : 'normal'}
            />
          );
        }
        return <Path key={item.id} path={item.path} {...common} />;
      })}
    </Canvas>
  );
}
