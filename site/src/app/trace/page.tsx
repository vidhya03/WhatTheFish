"use client";
// /trace?id=PACK-...: what the QR code on a pack opens. The whole journey of
// that pack, boat to plate. Without an id, a picker of packs to explore.

import { Suspense } from "react";
import { Journey, PackPicker } from "@/components/customer/Journey";
import { useRouteId } from "@/components/system/route";
import { trace } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";

export default function TracePage() {
  return <Suspense fallback={null}><Trace /></Suspense>;
}

function Trace() {
  const id = useRouteId();
  const j = useQuery(() => (id ? trace(id) : null), [id]);
  if (!j) return <PackPicker missing={id} />;
  return <Journey key={j.pack} j={j} />;
}
