import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import styles from './VillaTurntable.module.css';

/** Pictures of the 3D villa, one per angle. Made by scripts/render-villa.mjs. */
const FRAMES = 41;
const START = 20;
const PIXELS_PER_FRAME = 9;

const source = (frame: number) => `/villa/${String(frame).padStart(2, '0')}.webp`;
const clamp = (frame: number) => Math.min(FRAMES - 1, Math.max(0, Math.round(frame)));

/** A villa that turns when dragged. The other angles download only when someone reaches for it. */
export function VillaTurntable() {
  const [frame, setFrame] = useState(START);
  const drag = useRef<{ x: number; frame: number } | null>(null);
  const pictures = useRef<HTMLImageElement[]>([]);

  const prepare = () => {
    if (pictures.current.length) return;
    pictures.current = Array.from({ length: FRAMES }, (_, i) => Object.assign(new Image(), { src: source(i) }));
  };

  const down = (event: PointerEvent<HTMLDivElement>) => {
    prepare();
    drag.current = { x: event.clientX, frame };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (drag.current) setFrame(clamp(drag.current.frame + (event.clientX - drag.current.x) / PIXELS_PER_FRAME));
  };
  const release = () => { drag.current = null; };

  const turnWithKeys = (event: KeyboardEvent) => {
    const step = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2 }[event.key];
    if (!step) return;
    event.preventDefault();
    prepare();
    setFrame((current) => clamp(current + step));
  };

  return (
    <div className={styles.stage}>
      <div className={styles.model} role="slider" tabIndex={0} aria-label="Turn the model villa"
        aria-valuemin={0} aria-valuemax={FRAMES - 1} aria-valuenow={frame}
        onPointerEnter={prepare} onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
        onKeyDown={turnWithKeys}>
        <img src={source(frame)} alt="" width={1200} height={960} loading="lazy" decoding="sync" draggable={false} />
      </div>
      <p>Drag to turn the villa</p>
    </div>
  );
}
