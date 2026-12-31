/**
 * Keep the WebGL drawing buffer locked to the map pane.
 * R3F's own measure can lag a layout-only resize (pin / unpin of the bottom
 * chart), which leaves the canvas at the old pixel size and a dark band in
 * the freed space. This observer writes the live pane size straight into the
 * renderer so the canvas, camera aspect and post-processing stay in step.
 * The canvas is never remounted.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';

export function CanvasPaneSync() {
  const gl = useThree((s) => s.gl);
  const setSize = useThree((s) => s.setSize);
  const applyRef = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const pane = canvas.parentElement;
    if (!pane) return;

    const apply = () => {
      const width = pane.clientWidth;
      const height = pane.clientHeight;
      if (width < 1 || height < 1) return;
      if (canvas.clientWidth === width && canvas.clientHeight === height) return;
      const rect = pane.getBoundingClientRect();
      setSize(width, height, rect.top, rect.left);
    };

    applyRef.current = apply;
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(pane);
    const wrap = pane.closest('.reveal-canvas-wrap');
    if (wrap && wrap !== pane) ro.observe(wrap);
    window.addEventListener('resize', apply);
    return () => {
      applyRef.current = () => {};
      ro.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [gl, setSize]);

  // R3F can write the previous pane size back after a layout-only resize.
  // Re-apply every frame so the canvas stays locked to the map pane.
  useFrame(() => {
    applyRef.current();
  });

  return null;
}
