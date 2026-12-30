import type { PointerEvent } from 'react';

const MAX_DEGREES = 3.5;

/** Leans a card slightly toward the mouse. Touch and reduced-motion users get a still card. */
export function useTilt<T extends HTMLElement>() {
  return {
    onPointerMove(event: PointerEvent<T>) {
      if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const card = event.currentTarget;
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      card.style.setProperty('--tilt-x', `${(-y * 2 * MAX_DEGREES).toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${(x * 2 * MAX_DEGREES).toFixed(2)}deg`);
    },
    onPointerLeave(event: PointerEvent<T>) {
      event.currentTarget.style.removeProperty('--tilt-x');
      event.currentTarget.style.removeProperty('--tilt-y');
    },
  };
}
