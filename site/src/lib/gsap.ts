"use client";
// One place that registers every GSAP plugin the app uses.
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { Flip } from "gsap/Flip";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

let done = false;
if (typeof window !== "undefined" && !done) {
  gsap.registerPlugin(useGSAP, CustomEase, DrawSVGPlugin, Flip, MorphSVGPlugin, MotionPathPlugin, ScrambleTextPlugin, ScrollTrigger, SplitText);
  // House eases: a long, soft settle for big moves and a quick snap for UI.
  CustomEase.create("tide", "M0,0 C0.16,1 0.3,1 1,1");
  CustomEase.create("swell", "M0,0 C0.7,0 0.2,1 1,1");
  gsap.defaults({ ease: "tide", duration: 0.8 });
  done = true;
}

export const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export { gsap, CustomEase, DrawSVGPlugin, Flip, MorphSVGPlugin, MotionPathPlugin, ScrambleTextPlugin, ScrollTrigger, SplitText, useGSAP };
