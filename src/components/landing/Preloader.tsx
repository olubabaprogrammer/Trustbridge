"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import styles from "./Preloader.module.css";

export type PreloaderHandle = {
  expand: () => void;
};

type PreloaderProps = {
  nightBitmap: ImageBitmap;
  ready: boolean;
  onWiped: () => void;
  onExpandComplete: () => void;
  onError: (error: unknown) => void;
};

const COLS = 32;
const ROWS = 18;
const TARGET_COVERAGE = 0.6;
const SYNTHETIC_MS = 1200;
const EXPAND_MS = 700;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function canvasFilterSupported(): boolean {
  return (
    typeof CanvasRenderingContext2D !== "undefined" &&
    "filter" in CanvasRenderingContext2D.prototype
  );
}

export const Preloader = forwardRef<PreloaderHandle, PreloaderProps>(
  function Preloader(
    { nightBitmap, ready, onWiped, onExpandComplete, onError },
    ref,
  ) {
    const layerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const ringRef = useRef<HTMLDivElement>(null);
    const percentRef = useRef<HTMLSpanElement>(null);
    const hintRef = useRef<HTMLParagraphElement>(null);

    const readyRef = useRef(ready);
    const callbacksRef = useRef({ onWiped, onExpandComplete, onError });
    const expandRequestRef = useRef<(() => void) | null>(null);

    readyRef.current = ready;
    callbacksRef.current = { onWiped, onExpandComplete, onError };

    useImperativeHandle(
      ref,
      () => ({
        expand: () => expandRequestRef.current?.(),
      }),
      [],
    );

    useEffect(() => {
      const layer = layerRef.current;
      const canvas = canvasRef.current;
      const ringEl = ringRef.current;
      const percentEl = percentRef.current;
      const hintEl = hintRef.current;

      if (!layer || !canvas || !percentEl) {
        callbacksRef.current.onError(
          new Error("Preloader elements are missing."),
        );
        return;
      }

      const fogCtx = canvas.getContext("2d");
      const wipeCanvas = document.createElement("canvas");
      const wipeCtx = wipeCanvas.getContext("2d");

      if (!fogCtx || !wipeCtx) {
        callbacksRef.current.onError(
          new Error("Canvas 2D is not available."),
        );
        return;
      }

      const grid = {
        cols: COLS,
        rows: ROWS,
        marked: new Uint8Array(COLS * ROWS),
      };

      let markedCount = 0;
      let shown = 0;
      let dirty = true;
      let frame = 0;
      let completeWipe = false;
      let hasWiped = false;
      let wiping = false;
      let lastPoint: { x: number; y: number } | null = null;
      let base: HTMLCanvasElement | null = null;
      let metrics = {
        w: 0,
        h: 0,
        cssW: 1,
        cssH: 1,
        brush: 200,
        blur: 10,
        s: 1,
      };

      let noWipeTimer = 0;
      let inactivityTimer = 0;
      let totalTimer = 0;
      let finePointer = false;

      const synthetic = {
        active: false,
        start: 0,
        lastX: 0,
        lastY: 0,
        turns: 0,
        maxRadius: 0,
      };

      const expand = {
        active: false,
        complete: false,
        start: 0,
        originX: 0,
        originY: 0,
        radius: 0,
        maxRadius: 0,
      };

      const updateCounter = () => {
        const percent = Math.min(100, Math.round(shown * 100));
        percentEl.textContent = `${String(percent).padStart(2, "0")}%`;
      };

      const setCoverage = (coverage: number) => {
        const next = clamp(coverage / TARGET_COVERAGE, 0, 1);
        if (next > shown) {
          shown = next;
          updateCounter();
        }
      };

      const markAt = (x: number, y: number) => {
        const cellW = metrics.cssW / grid.cols;
        const cellH = metrics.cssH / grid.rows;
        const radius = metrics.brush / 2;
        const minCol = clamp(
          Math.floor((x - radius) / cellW),
          0,
          grid.cols - 1,
        );
        const maxCol = clamp(
          Math.floor((x + radius) / cellW),
          0,
          grid.cols - 1,
        );
        const minRow = clamp(
          Math.floor((y - radius) / cellH),
          0,
          grid.rows - 1,
        );
        const maxRow = clamp(
          Math.floor((y + radius) / cellH),
          0,
          grid.rows - 1,
        );

        for (let row = minRow; row <= maxRow; row += 1) {
          for (let col = minCol; col <= maxCol; col += 1) {
            const index = row * grid.cols + col;
            if (grid.marked[index]) {
              continue;
            }
            const centerX = (col + 0.5) * cellW;
            const centerY = (row + 0.5) * cellH;
            const dx = centerX - x;
            const dy = centerY - y;
            if (dx * dx + dy * dy <= radius * radius) {
              grid.marked[index] = 1;
              markedCount += 1;
            }
          }
        }

        setCoverage(markedCount / (grid.cols * grid.rows));
      };

      const markSegment = (
        from: { x: number; y: number },
        to: { x: number; y: number },
      ) => {
        const distance = Math.hypot(to.x - from.x, to.y - from.y);
        const step = Math.max(1, (metrics.brush / 2) * 0.5);
        const steps = Math.max(1, Math.ceil(distance / step));
        for (let i = 0; i <= steps; i += 1) {
          const t = i / steps;
          markAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
        }
      };

      const drawStroke = (
        from: { x: number; y: number },
        to: { x: number; y: number },
      ) => {
        const k = 0.5;
        wipeCtx.save();
        wipeCtx.globalCompositeOperation = "source-over";
        wipeCtx.strokeStyle = "rgba(255, 255, 255, 1)";
        wipeCtx.lineCap = "round";
        wipeCtx.lineJoin = "round";
        wipeCtx.lineWidth = Math.max(1, metrics.brush * k);
        wipeCtx.shadowColor = "rgba(0, 0, 0, 1)";
        wipeCtx.shadowBlur = 8;
        wipeCtx.beginPath();
        wipeCtx.moveTo(from.x * k, from.y * k);
        wipeCtx.lineTo(to.x * k, to.y * k);
        wipeCtx.stroke();
        wipeCtx.restore();
        dirty = true;
      };

      const drawBlurred = (
        dest: CanvasRenderingContext2D,
        source: HTMLCanvasElement,
        dx: number,
        dy: number,
        blur: number,
      ) => {
        if (canvasFilterSupported() && blur > 0) {
          dest.save();
          dest.filter = `blur(${blur}px)`;
          dest.drawImage(source, dx, dy);
          dest.restore();
          return;
        }

        const smallW = Math.max(1, Math.ceil(source.width / 12));
        const smallH = Math.max(1, Math.ceil(source.height / 12));
        const small = document.createElement("canvas");
        small.width = smallW;
        small.height = smallH;
        const smallCtx = small.getContext("2d");
        if (!smallCtx) {
          return;
        }
        smallCtx.imageSmoothingEnabled = true;
        smallCtx.drawImage(source, 0, 0, smallW, smallH);

        dest.save();
        dest.imageSmoothingEnabled = true;
        dest.drawImage(small, dx, dy, source.width, source.height);
        dest.restore();
      };

      const buildFogBase = (): HTMLCanvasElement => {
        const { w, h, s, blur } = metrics;
        const out = document.createElement("canvas");
        out.width = w;
        out.height = h;
        const outCtx = out.getContext("2d");
        if (!outCtx) {
          throw new Error("Canvas 2D is not available.");
        }

        const pad = Math.ceil(blur * 3);
        const scratch = document.createElement("canvas");
        scratch.width = w + pad * 2;
        scratch.height = h + pad * 2;
        const scratchCtx = scratch.getContext("2d");
        if (!scratchCtx) {
          throw new Error("Canvas 2D is not available.");
        }

        const scale = Math.max(
          scratch.width / nightBitmap.width,
          scratch.height / nightBitmap.height,
        );
        const drawW = nightBitmap.width * scale;
        const drawH = nightBitmap.height * scale;
        scratchCtx.drawImage(
          nightBitmap,
          (scratch.width - drawW) / 2,
          (scratch.height - drawH) / 2,
          drawW,
          drawH,
        );

        drawBlurred(outCtx, scratch, -pad, -pad, blur);

        outCtx.fillStyle = "rgba(217, 217, 217, 0.15)";
        outCtx.fillRect(0, 0, w, h);

        const grain = document.createElement("canvas");
        grain.width = w;
        grain.height = h;
        const grainCtx = grain.getContext("2d");
        if (!grainCtx) {
          throw new Error("Canvas 2D is not available.");
        }
        const image = grainCtx.createImageData(w, h);
        for (let i = 0; i < image.data.length; i += 4) {
          image.data[i] = 255;
          image.data[i + 1] = 255;
          image.data[i + 2] = 255;
          image.data[i + 3] = Math.random() < 0.5 ? 26 : 0;
        }
        grainCtx.putImageData(image, 0, 0);
        drawBlurred(outCtx, grain, 0, 0, 4.2 * s);

        return out;
      };

      const resize = () => {
        const cssW = Math.max(1, window.innerWidth);
        const cssH = Math.max(1, window.innerHeight);
        const w = Math.max(1, Math.round(cssW * 0.5));
        const h = Math.max(1, Math.round(cssH * 0.5));
        const s = Math.max(cssW / 1920, cssH / 1080);
        const blur = Math.max(1, 17.3 * s * 0.5);

        canvas.width = w;
        canvas.height = h;
        wipeCanvas.width = w;
        wipeCanvas.height = h;

        metrics = {
          w,
          h,
          cssW,
          cssH,
          s,
          blur,
          brush: clamp(0.18 * Math.min(cssW, cssH), 140, 260),
        };

        if (ringEl) {
          ringEl.style.width = `${metrics.brush}px`;
          ringEl.style.height = `${metrics.brush}px`;
        }

        base = buildFogBase();
        wipeCtx.setTransform(1, 0, 0, 1, 0, 0);
        wipeCtx.clearRect(0, 0, w, h);
        dirty = true;
      };

      const render = () => {
        if (metrics.w < 1 || metrics.h < 1) {
          return;
        }

        fogCtx.setTransform(1, 0, 0, 1, 0, 0);
        fogCtx.globalCompositeOperation = "source-over";
        fogCtx.clearRect(0, 0, metrics.w, metrics.h);
        if (base) {
          fogCtx.drawImage(base, 0, 0);
        }

        fogCtx.globalCompositeOperation = "destination-out";
        fogCtx.drawImage(wipeCanvas, 0, 0);

        if (expand.active || expand.complete) {
          const radius = expand.complete ? expand.maxRadius : expand.radius;
          fogCtx.beginPath();
          fogCtx.arc(
            expand.originX * 0.5,
            expand.originY * 0.5,
            Math.max(0.01, radius * 0.5),
            0,
            Math.PI * 2,
          );
          fogCtx.fill();
        }
      };

      const firstWipe = () => {
        if (hasWiped) {
          return;
        }
        hasWiped = true;
        if (hintEl) {
          hintEl.style.opacity = "0";
        }
        window.clearTimeout(noWipeTimer);
      };

      const inactivity = () => {
        window.clearTimeout(inactivityTimer);
        inactivityTimer = window.setTimeout(() => {
          if (hasWiped && shown < 1 && !synthetic.active) {
            startSynthetic();
          }
        }, 2500);
      };

      const startSynthetic = () => {
        if (synthetic.active || shown >= 1) {
          return;
        }
        synthetic.active = true;
        synthetic.start = performance.now();
        synthetic.lastX = metrics.cssW / 2;
        synthetic.lastY = metrics.cssH / 2;
        synthetic.maxRadius =
          Math.hypot(metrics.cssW / 2, metrics.cssH / 2) * 1.05;
        synthetic.turns = Math.max(
          8,
          Math.ceil(synthetic.maxRadius / Math.max(1, metrics.brush * 0.45)),
        );
        firstWipe();
        window.clearTimeout(noWipeTimer);
        window.clearTimeout(inactivityTimer);
      };

      const advanceSynthetic = (now: number) => {
        const elapsed = now - synthetic.start;
        const t = Math.min(1, elapsed / SYNTHETIC_MS);
        const eased = t * t;
        const angle = eased * synthetic.turns * Math.PI * 2;
        const radius = eased * synthetic.maxRadius;
        const x = metrics.cssW / 2 + Math.cos(angle) * radius;
        const y = metrics.cssH / 2 + Math.sin(angle) * radius;
        const from = { x: synthetic.lastX, y: synthetic.lastY };
        const to = { x, y };

        drawStroke(from, to);
        markSegment(from, to);
        synthetic.lastX = x;
        synthetic.lastY = y;

        if (shown >= 1) {
          synthetic.active = false;
          return;
        }

        if (elapsed > 2200) {
          if (shown < 1) {
            shown = 1;
            updateCounter();
          }
          synthetic.active = false;
        }
      };

      const computeOrigin = () => {
        const cellW = metrics.cssW / grid.cols;
        const cellH = metrics.cssH / grid.rows;
        let sumX = 0;
        let sumY = 0;
        let count = 0;

        for (let row = 0; row < grid.rows; row += 1) {
          for (let col = 0; col < grid.cols; col += 1) {
            if (grid.marked[row * grid.cols + col]) {
              sumX += (col + 0.5) * cellW;
              sumY += (row + 0.5) * cellH;
              count += 1;
            }
          }
        }

        if (count > 0) {
          return { x: sumX / count, y: sumY / count };
        }
        if (lastPoint) {
          return lastPoint;
        }
        return { x: metrics.cssW / 2, y: metrics.cssH / 2 };
      };

      const startExpand = () => {
        if (expand.active) {
          return;
        }
        const origin = computeOrigin();
        expand.active = true;
        expand.complete = false;
        expand.start = performance.now();
        expand.originX = origin.x;
        expand.originY = origin.y;
        expand.radius = 0;
        expand.maxRadius =
          Math.hypot(
            Math.max(origin.x, metrics.cssW - origin.x),
            Math.max(origin.y, metrics.cssH - origin.y),
          ) * 1.1;
        dirty = true;
      };

      expandRequestRef.current = startExpand;

      const advanceExpand = (now: number) => {
        const elapsed = now - expand.start;
        const t = Math.min(1, elapsed / EXPAND_MS);
        expand.radius = expand.maxRadius * t * t;
        dirty = true;

        if (t >= 1) {
          expand.active = false;
          expand.complete = true;
        }
      };

      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);

        if (synthetic.active) {
          advanceSynthetic(now);
        }
        if (expand.active) {
          advanceExpand(now);
        }

        if (dirty) {
          render();
          dirty = false;
          if (expand.complete) {
            expand.complete = false;
            callbacksRef.current.onExpandComplete();
          }
        }

        if (!completeWipe && shown >= 1 && readyRef.current) {
          completeWipe = true;
          callbacksRef.current.onWiped();
        }
      };

      const updateRing = (x: number, y: number) => {
        if (!ringEl || !finePointer) {
          return;
        }
        ringEl.style.display = "block";
        ringEl.style.transform = `translate(${x - metrics.brush / 2}px, ${
          y - metrics.brush / 2
        }px)`;
      };

      const onPointerDown = (event: PointerEvent) => {
        if (event.pointerType === "mouse" && event.button !== 0) {
          return;
        }
        synthetic.active = false;
        wiping = true;
        lastPoint = { x: event.clientX, y: event.clientY };
        try {
          layer.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture is best effort.
        }
        firstWipe();
        drawStroke(lastPoint, lastPoint);
        markSegment(lastPoint, lastPoint);
        inactivity();
        updateRing(event.clientX, event.clientY);
      };

      const onPointerMove = (event: PointerEvent) => {
        updateRing(event.clientX, event.clientY);

        if (!wiping || !lastPoint) {
          return;
        }

        synthetic.active = false;
        const next = { x: event.clientX, y: event.clientY };
        drawStroke(lastPoint, next);
        markSegment(lastPoint, next);
        lastPoint = next;
        firstWipe();
        inactivity();
      };

      const onPointerUp = (event: PointerEvent) => {
        wiping = false;
        lastPoint = { x: event.clientX, y: event.clientY };
        try {
          if (layer.hasPointerCapture(event.pointerId)) {
            layer.releasePointerCapture(event.pointerId);
          }
        } catch {
          // Pointer capture is best effort.
        }
        inactivity();
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (
          event.key === "Escape" ||
          event.key === "Enter" ||
          event.key === " "
        ) {
          startSynthetic();
        }
      };

      const onResize = () => {
        try {
          resize();
        } catch (error) {
          callbacksRef.current.onError(error);
        }
      };

      try {
        finePointer = window.matchMedia("(pointer: fine)").matches;
        resize();
      } catch (error) {
        callbacksRef.current.onError(error);
        return;
      }

      if (ringEl && !finePointer) {
        ringEl.style.display = "none";
      }

      updateCounter();

      layer.addEventListener("pointerdown", onPointerDown);
      layer.addEventListener("pointermove", onPointerMove);
      layer.addEventListener("pointerup", onPointerUp);
      layer.addEventListener("pointercancel", onPointerUp);
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("resize", onResize);

      noWipeTimer = window.setTimeout(() => {
        if (!hasWiped) {
          startSynthetic();
        }
      }, 4000);
      totalTimer = window.setTimeout(() => {
        startSynthetic();
      }, 9000);

      frame = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(frame);
        window.clearTimeout(noWipeTimer);
        window.clearTimeout(inactivityTimer);
        window.clearTimeout(totalTimer);
        layer.removeEventListener("pointerdown", onPointerDown);
        layer.removeEventListener("pointermove", onPointerMove);
        layer.removeEventListener("pointerup", onPointerUp);
        layer.removeEventListener("pointercancel", onPointerUp);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", onResize);
        expandRequestRef.current = null;
      };
    }, [nightBitmap]);

    return (
      <div
        ref={layerRef}
        className={styles.layer}
        aria-hidden="true"
        data-preloader
      >
        <canvas ref={canvasRef} className={styles.canvas} />

        <div className={styles.chrome}>
          <p className={styles.hint} data-preloader-hint ref={hintRef}>
            Wipe to clear
          </p>
          <p className={styles.counter} data-preloader-counter>
            <span aria-hidden="true">[</span>
            <span
              ref={percentRef}
              className={styles.counterValue}
              data-preloader-percent
            >
              00%
            </span>
            <span aria-hidden="true">]</span>
          </p>
        </div>

        <div ref={ringRef} className={styles.ring} />
      </div>
    );
  },
);
