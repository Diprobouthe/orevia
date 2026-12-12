import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { toast } from "sonner";

export function RoomAllocationEditor({ bookingId }: { bookingId: number }) {
  const { language, t } = useI18n();
  const rooms = trpc.refuge.admin.rooms.useQuery();
  const [roomId, setRoomId] = useState("");
  const [bedCount, setBedCount] = useState(0);
  const allocate = trpc.refuge.admin.setAllocation.useMutation({ onSuccess: () => toast.success(t("confirmed")), onError: error => toast.error(error.message) });
  return <div className="mt-2 flex flex-wrap gap-2"><select aria-label={t("roomAllocation")} value={roomId} onChange={event => setRoomId(event.target.value)} className="rounded-lg border border-forest/15 bg-white px-2 py-1.5 text-xs text-forest"><option value="">{t("roomAllocation")}</option>{rooms.data?.map(room => <option key={room.id} value={room.id}>{language === "el" ? room.nameEl : room.nameEn}</option>)}</select><input aria-label={t("beds")} value={bedCount} onChange={event => setBedCount(Number(event.target.value))} type="number" min="0" max="8" className="w-16 rounded-lg border border-forest/15 px-2 py-1.5 text-xs"/><button disabled={!roomId || allocate.isPending} onClick={() => allocate.mutate({ bookingId, roomId: Number(roomId), bedCount })} className="rounded-lg bg-forest px-2 py-1.5 text-xs font-bold text-sand disabled:opacity-50">{t("assignBeds")}</button></div>;
}
