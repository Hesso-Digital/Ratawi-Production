/**
 * Keep the WebGL drawing buffer locked to the map pane.
 * R3F's own measure can lag a layout-only resize (pin / unpin of the bottom
 * chart), which leaves the canvas at the old pixel size and a dark band in
 * the freed space. This observer writes the live pane size straight into the
 * renderer so the canvas, camera aspect and post-processing stay in step.
 * The canvas is never remounted.
 */
import { useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';

export function CanvasPaneSync() {
  const gl = useThree((s) => s.gl);
  const setSize = useThree((s) => s.setSize);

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

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(pane);
    const wrap = pane.closest('.reveal-canvas-wrap');
    if (wrap && wrap !== pane) ro.observe(wrap);
    window.addEventListener('resize', apply);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [gl, setSize]);

  return null;
}
