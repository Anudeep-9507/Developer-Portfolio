"use client";

import { useEffect, useRef } from "react";
import { dress, moodOf } from "@/field/moods";
import type { SceneId } from "@/field/scenes";

/** The surface behind the page, and the page's scrolling. Everything still reads and works if neither starts. */
export function Surface() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const spare = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stopped = false;
    const stops: (() => void)[] = [];

    // The surface changes the page's colours as it moves. Without it, they change as each section arrives.
    const dressPlainly = () => {
      if (root.dataset.surface !== "off") return;
      const scene = document.querySelector<HTMLElement>("[data-scene][data-active]")?.dataset.scene ?? "name";
      dress(moodOf(scene as SceneId));
    };
    const watcher = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => entry.target.toggleAttribute("data-active", entry.isIntersecting));
        dressPlainly();
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    document.querySelectorAll("[data-scene]").forEach((el) => watcher.observe(el));
    stops.push(() => watcher.disconnect());

    if (!reduced) {
      import("lenis").then(({ default: Lenis }) => {
        if (stopped) return;
        const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.12 });
        stops.push(() => lenis.destroy());
      });
    }

    // Neither the photo nor the font is worth losing the whole surface for, so each has a way to go without.
    const loadFace = async (): Promise<CanvasImageSource> => {
      for (const src of ["/face.webp", "/face.webp?again"]) {
        const image = new Image();
        const loaded = await new Promise<boolean>((resolve) => {
          image.onload = () => resolve(true);
          image.onerror = () => resolve(false);
          image.src = src;
        });
        if (loaded) return image;
      }
      return document.createElement("canvas");
    };

    const start = async () => {
      const family = getComputedStyle(root).getPropertyValue("--font-hubot").trim() || "sans-serif";
      let lettered = false;
      const letters = document.fonts.load(`900 40px ${family}`, "Anudeep").then(
        () => (lettered = true),
        () => false,
      );
      const [{ Field }, face] = await Promise.all([
        import("@/field/engine"),
        loadFace(),
        Promise.race([letters, new Promise((resolve) => setTimeout(resolve, 3000))]),
      ]);
      if (stopped || !canvas.current || !spare.current) return;
      const surface = new Field(canvas.current, { reduced, font: family, face, spare: spare.current });
      if (!lettered) letters.then((arrived) => arrived && !stopped && surface.refresh());
      stops.push(() => surface.dispose());
      surface.attach(document);
      await surface.start();
      if (stopped) return;
      root.setAttribute("data-surface", "on");
    };
    start().catch((error) => {
      root.setAttribute("data-surface", "off");
      dressPlainly();
      console.warn("The 3D surface couldn’t start, so the page is showing without it.", error);
    });

    return () => {
      stopped = true;
      stops.forEach((stop) => stop());
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} className="surface" aria-hidden="true" />
      <canvas ref={spare} className="surface" aria-hidden="true" hidden />
    </>
  );
}
