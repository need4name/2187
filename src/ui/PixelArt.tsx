// Shows a picture made of art pixels at the same size as the map's own, each one a whole number of screen pixels.
import { useLayoutEffect, useRef } from "react";
import { toCanvas, type Pixels } from "../art/pixels";
import { screenPixels } from "../map/camera";

export function PixelArt({ art, className }: { art: Pixels; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dpr = window.devicePixelRatio || 1, s = screenPixels(dpr);
  useLayoutEffect(() => {
    const c = ref.current!, ctx = c.getContext("2d")!;
    c.width = art.w * s;
    c.height = art.h * s;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(toCanvas(art), 0, 0, c.width, c.height);
  }, [art, s]);
  return <canvas ref={ref} className={className ? `pixel-art ${className}` : "pixel-art"} style={{ width: (art.w * s) / dpr, height: (art.h * s) / dpr }} aria-hidden="true" />;
}
