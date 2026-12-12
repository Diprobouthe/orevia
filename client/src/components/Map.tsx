import { cn } from "@/lib/utils";

interface MapViewProps {
  className?: string;
  initialCenter?: { lat: number; lng: number };
  initialZoom?: number;
}

// Public trail starting point only. No Manus proxy or browser API key.
export function MapView({ className, initialCenter, initialZoom = 12 }: MapViewProps) {
  if (!initialCenter) return null;
  const { lat, lng } = initialCenter;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85 || Math.abs(lng) > 180) return null;
  const delta = Math.max(0.005, Math.min(1, 180 / 2 ** initialZoom));
  const bounds = [Math.max(-180, lng - delta), Math.max(-85, lat - delta), Math.min(180, lng + delta), Math.min(85, lat + delta)];
  const params = new URLSearchParams({ bbox: bounds.join(","), layer: "mapnik", marker: lat + "," + lng });
  return (
    <iframe
      title="OpenStreetMap — trail starting point"
      className={cn("w-full h-[500px] border-0", className)}
      src={"https://www.openstreetmap.org/export/embed.html?" + params.toString()}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}
