"use client";

/* eslint-disable @next/next/no-img-element */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";
import type { ScenePictures } from "@/lib/useScenePictures";
import styles from "./Scene.module.css";

type SceneProps = {
  pictures: ScenePictures;
  sceneRef?: Ref<HTMLDivElement>;
  className?: string;
  style?: CSSProperties;
};

type TileRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

function buildTiles(width: number, height: number): TileRect[] {
  if (width <= 0 || height <= 0) {
    return [];
  }

  const size = width < 1024 ? 104 : 180;
  const columns = Math.ceil(width / size);
  const rows = Math.ceil(height / size);
  const tiles: TileRect[] = [];

  for (let row = 0; row < rows; row += 1) {
    const top = Math.round(row * size);
    const nextTop = Math.round((row + 1) * size);

    for (let column = 0; column < columns; column += 1) {
      const left = Math.round(column * size);
      const nextLeft = Math.round((column + 1) * size);
      tiles.push({
        left,
        top,
        width: nextLeft - left,
        height: nextTop - top,
      });
    }
  }

  return tiles;
}

function order(n: number): number[] {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const ranks = Array.from({ length: n }, (_, index) => index);

  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
  }

  return ranks;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function Scene({ pictures, sceneRef, className, style }: SceneProps) {
  const { dayUrl, nightUrl } = pictures;
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const tilesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;

    const read = () => {
      frame = 0;
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };

    const schedule = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(read);
      }
    };

    schedule();
    window.addEventListener("resize", schedule);

    return () => {
      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const tiles = useMemo(
    () => buildTiles(viewport.width, viewport.height),
    [viewport.width, viewport.height],
  );

  const ranks = useMemo(() => order(tiles.length), [tiles.length]);

  useEffect(() => {
    const section = document.getElementById("clarity");
    const container = tilesRef.current;
    if (!section || !container) {
      return;
    }

    let frame = 0;

    const update = () => {
      frame = 0;
      const q = clamp(
        1 - section.getBoundingClientRect().top / window.innerHeight,
        0,
        1,
      );
      const nodes = container.children;
      const count = nodes.length;
      const divisor = Math.max(1, count - 1);

      for (let i = 0; i < count; i += 1) {
        const node = nodes[i] as HTMLElement;
        const start = 0.2 + (0.55 * ranks[i]) / divisor;
        node.style.opacity = String(clamp((q - start) / 0.15, 0, 1));
      }
    };

    const schedule = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ranks, tiles.length]);

  const rootClassName = [styles.scene, className].filter(Boolean).join(" ");

  return (
    <div
      ref={sceneRef}
      className={rootClassName}
      style={style}
      aria-hidden="true"
      data-scene
    >
      {nightUrl ? (
        <img className={styles.picture} src={nightUrl} alt="" />
      ) : null}

      {dayUrl ? (
        <img
          className={`${styles.picture} ${styles.day}`}
          src={dayUrl}
          alt=""
          data-day
        />
      ) : null}

      <div className={styles.glow} data-glow />
      <div className={styles.shade} />

      <div ref={tilesRef} className={styles.tiles}>
        {tiles.map((tile, index) => (
          <span
            key={index}
            className={styles.tile}
            style={{
              left: tile.left,
              top: tile.top,
              width: tile.width,
              height: tile.height,
            }}
          />
        ))}
      </div>

      <div className={styles.probe} />
    </div>
  );
}
