"use client";

import dynamic from "next/dynamic";

// The Google Maps script runs only in the browser.
const Map = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse rounded-3xl bg-line-soft" />,
});

export default Map;
export type { MapPoint } from "./MapView";
