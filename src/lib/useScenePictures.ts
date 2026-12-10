"use client";

import { useEffect, useState } from "react";

export type ScenePicturesStatus = "loading" | "ready" | "error";

export type ScenePictures = {
  dayUrl: string | null;
  nightUrl: string | null;
  nightBitmap: ImageBitmap | null;
  status: ScenePicturesStatus;
};

const DAY_SRC = "/images/landscape.jpg";

const EMPTY: ScenePictures = {
  dayUrl: null,
  nightUrl: null,
  nightBitmap: null,
  status: "loading",
};

/**
 * Turns the day photo into a matching night picture once. The night mood is
 * built from the same bitmap on a 2D canvas using composite operations only
 * (no `ctx.filter`, no WebGL), so both pictures keep the exact same framing.
 */
async function renderNight(day: ImageBitmap): Promise<Blob> {
  const { width, height } = day;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("A 2D canvas could not be created.");
  }

  ctx.drawImage(day, 0, 0, width, height);

  // Slightly desaturate.
  ctx.globalCompositeOperation = "saturation";
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, width, height);

  // Shift the hue toward blue.
  ctx.globalCompositeOperation = "color";
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#335b96";
  ctx.fillRect(0, 0, width, height);

  // Darken and tint with a blue multiply.
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#7d97bd";
  ctx.fillRect(0, 0, width, height);

  // Settle it into the night background color.
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(2, 10, 22, 0.35)";
  ctx.fillRect(0, 0, width, height);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("The night picture could not be encoded."));
        }
      },
      "image/jpeg",
      0.92,
    );
  });
}

export function useScenePictures(): ScenePictures {
  const [pictures, setPictures] = useState<ScenePictures>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    let dayUrl: string | null = null;
    let nightUrl: string | null = null;
    let nightBitmap: ImageBitmap | null = null;

    function release() {
      if (dayUrl) {
        URL.revokeObjectURL(dayUrl);
        dayUrl = null;
      }
      if (nightUrl) {
        URL.revokeObjectURL(nightUrl);
        nightUrl = null;
      }
      if (nightBitmap) {
        nightBitmap.close();
        nightBitmap = null;
      }
    }

    async function run() {
      try {
        const response = await fetch(DAY_SRC);
        if (!response.ok) {
          throw new Error(`The day picture failed to load (${response.status}).`);
        }

        const dayBlob = await response.blob();
        if (cancelled) {
          return;
        }

        dayUrl = URL.createObjectURL(dayBlob);

        const dayBitmap = await createImageBitmap(dayBlob);
        if (cancelled) {
          dayBitmap.close();
          release();
          return;
        }

        const nightBlob = await renderNight(dayBitmap);
        dayBitmap.close();
        if (cancelled) {
          release();
          return;
        }

        nightBitmap = await createImageBitmap(nightBlob);
        if (cancelled) {
          release();
          return;
        }

        nightUrl = URL.createObjectURL(nightBlob);

        setPictures({
          dayUrl,
          nightUrl,
          nightBitmap,
          status: "ready",
        });
      } catch {
        if (cancelled) {
          return;
        }
        release();
        setPictures({
          dayUrl: null,
          nightUrl: null,
          nightBitmap: null,
          status: "error",
        });
      }
    }

    void run();

    return () => {
      cancelled = true;
      release();
    };
  }, []);

  return pictures;
}
