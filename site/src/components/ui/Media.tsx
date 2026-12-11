"use client";
// Real media, done properly: videos stream in only when they come near the
// screen, autoplay muted and looped only while on screen (poster frame first, no
// layout shift) and stop when the tab is hidden; photos are served as responsive
// WebP (only the pixels the screen needs), decode off the main thread and fade in
// when ready; both can drift with a slow parallax. Reduced motion shows stills.

import { forwardRef, useEffect, useRef, useState } from "react";
import { asset } from "@/lib/db";
import { gsap, reduced } from "@/lib/gsap";
import { MEDIA_SIZES } from "@/lib/media-sizes";

type Src = { src: string; poster: string };

/** The WebP srcset for a photo in public/media, or null if it has no variants. */
export function webpSet(src: string) {
  const ws = MEDIA_SIZES[src];
  if (!ws) return null;
  const base = src.replace(/\.jpe?g$/i, "");
  return ws.map((w, i) => `${asset(i === ws.length - 1 ? `${base}.webp` : `${base}-${w}.webp`)} ${w}w`).join(", ");
}

/**
 * A photo as a <picture>: responsive WebP with the original JPEG as fallback.
 * The <picture> box is `display: contents`, so classes and sizes on the <img>
 * lay out exactly as a bare <img> would.
 */
export const Img = forwardRef<HTMLImageElement, React.ImgHTMLAttributes<HTMLImageElement> & { src: string; sizes?: string }>(
  function Img({ src, sizes = "(max-width: 900px) 92vw, 560px", loading = "lazy", decoding = "async", alt = "", ...rest }, ref) {
    const set = /^(blob:|data:|https?:)/.test(src) ? null : webpSet(src);
    const url = /^(blob:|data:|https?:)/.test(src) ? src : asset(src);
    return (
      <picture style={{ display: "contents" }}>
        {set && <source type="image/webp" srcSet={set} sizes={sizes} />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={ref} src={url} alt={alt} loading={loading} decoding={decoding} {...rest} />
      </picture>
    );
  },
);

export function Video({ video, className, style, parallax = 0, rate = 1, children }: {
  video: Src; className?: string; style?: React.CSSProperties; parallax?: number; rate?: number; children?: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const v = el.current, b = box.current;
    if (!v || !b) return;
    if (reduced()) { setStill(true); return; }
    v.playbackRate = rate;
    let seen = false, near = false;
    const sync = () => {
      if (near && !document.hidden) {
        if (!seen) { seen = true; v.preload = "auto"; } // start streaming only once it's close
        v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    };
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; sync(); }, { rootMargin: "200px 0px" });
    io.observe(b);
    document.addEventListener("visibilitychange", sync);
    let tw: gsap.core.Tween | undefined;
    if (parallax) tw = gsap.fromTo(v, { yPercent: -parallax }, { yPercent: parallax, ease: "none", scrollTrigger: { trigger: b, start: "top bottom", end: "bottom top", scrub: true } });
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", sync); tw?.scrollTrigger?.kill(); tw?.kill(); };
  }, [parallax, rate]);
  return (
    <div ref={box} className={className} style={{ position: "relative", overflow: "hidden", ...style }}>
      {still
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={asset(video.poster)} alt="" style={fill} />
        : <video ref={el} src={asset(video.src)} poster={asset(video.poster)} muted loop playsInline preload="none" disablePictureInPicture
            style={{ ...fill, scale: parallax ? `${1 + parallax / 50}` : undefined, willChange: parallax ? "transform" : undefined }} aria-hidden />}
      {children}
    </div>
  );
}

export function Photo({ src, alt = "", className, style, parallax = 0, eager = false, position, sizes }: {
  src: string; alt?: string; className?: string; style?: React.CSSProperties; parallax?: number; eager?: boolean; position?: string; sizes?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const i = img.current;
    if (i?.complete && i.naturalWidth) setLoaded(true);
    if (!parallax || reduced() || !box.current || !i) return;
    const tw = gsap.fromTo(i, { yPercent: -parallax }, { yPercent: parallax, ease: "none", scrollTrigger: { trigger: box.current, start: "top bottom", end: "bottom top", scrub: true } });
    return () => { tw.scrollTrigger?.kill(); tw.kill(); };
  }, [parallax]);
  return (
    <div ref={box} className={className} style={{ position: "relative", overflow: "hidden", background: "#d9d4c6", ...style }}>
      <Img ref={img} src={src} alt={alt} sizes={sizes ?? "(max-width: 900px) 100vw, 50vw"} loading={eager ? "eager" : "lazy"} onLoad={() => setLoaded(true)}
        style={{ ...fill, objectPosition: position, opacity: loaded ? 1 : 0,
          // hover zooms ease on a transition; a parallax photo is moved every frame by GSAP, so it gets none
          transition: parallax ? "opacity .8s ease" : "opacity .8s ease, transform 1.2s cubic-bezier(.16,1,.3,1)", scale: parallax ? `${1 + parallax / 50}` : undefined, willChange: parallax ? "transform" : undefined }} />
    </div>
  );
}

const fill: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" };
