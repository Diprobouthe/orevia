import { useI18n } from "@/i18n";
import { trpc } from "@/lib/trpc";
import { COOKIE_NAME } from "@shared/const";
import { ImagePlus, Save, Trash2, Upload } from "lucide-react";
import { ChangeEvent, useMemo, useState } from "react";
import { toast } from "sonner";

function previewAuthHeaders(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem("manus-cookie");
    const prefix = `${COOKIE_NAME}=`;
    const token = raw?.split(";").find(value => value.trim().startsWith(prefix))?.trim().slice(prefix.length);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch { return {}; }
}

export function ContentManagement() {
  const { t } = useI18n();
  const gallery = trpc.refuge.admin.gallery.useQuery();
  const information = trpc.refuge.admin.refugeInformation.useQuery();
  const [files, setFiles] = useState<File[]>([]);
  const [captionEl, setCaptionEl] = useState("");
  const [captionEn, setCaptionEn] = useState("");
  const [info, setInfo] = useState({ key: "", valueEl: "", valueEn: "" });
  const [uploading, setUploading] = useState(false);
  const previews = useMemo(() => files.map(file => ({ name: file.name, url: URL.createObjectURL(file) })), [files]);
  const deleteGallery = trpc.refuge.admin.deleteGalleryItem.useMutation({ onSuccess: () => { gallery.refetch(); toast.success(t("confirmed")); }, onError: error => toast.error(error.message) });
  const saveInfo = trpc.refuge.admin.saveRefugeInformation.useMutation({ onSuccess: () => { information.refetch(); setInfo({ key: "", valueEl: "", valueEn: "" }); toast.success(t("confirmed")); }, onError: error => toast.error(error.message) });
  const chooseFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []).filter(file => /image\/(jpeg|png|webp|gif)/.test(file.type));
    if (picked.length !== (event.target.files?.length ?? 0)) toast.error("Only JPG, PNG, WebP, or GIF images are supported.");
    if (picked.some(file => file.size > 8 * 1024 * 1024)) { toast.error("Each image must be 8 MB or smaller."); return; }
    setFiles(picked.slice(0, 8));
  };
  const uploadFiles = async () => {
    if (!files.length) return;
    setUploading(true);
    try {
      const payload = new FormData();
      files.forEach(file => payload.append("images", file));
      if (captionEl) payload.append("captionEl", captionEl);
      if (captionEn) payload.append("captionEn", captionEn);
      const response = await fetch("/api/admin/gallery/upload", { method: "POST", body: payload, credentials: "include", headers: previewAuthHeaders() });
      const result = await response.json().catch(() => ({})) as { uploaded?: number; error?: string };
      if (!response.ok) throw new Error(result.error || "Photo upload failed.");
      gallery.refetch(); setFiles([]); setCaptionEl(""); setCaptionEn(""); toast.success(`${result.uploaded ?? files.length} ${t("confirmed")}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Photo upload failed.");
    } finally { setUploading(false); }
  };
  return <section className="grid gap-5 lg:grid-cols-2"><article id="gallery" className="rounded-[1.7rem] bg-white p-5 shadow-refuge sm:p-6"><div className="flex items-center gap-2"><ImagePlus className="h-5 w-5 text-forest"/><h2 className="font-serif text-2xl text-forest">{t("gallery")}</h2></div><div className="mt-5 rounded-2xl border border-dashed border-forest/25 bg-sand p-4"><label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-forest shadow-sm"><Upload className="h-4 w-4"/>{t("uploadPhotos")}<input aria-label={t("selectPhotos")} onChange={chooseFiles} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="sr-only"/></label>{previews.length > 0 && <div className="mt-4 grid grid-cols-3 gap-2">{previews.map(preview => <div key={preview.url} className="overflow-hidden rounded-lg bg-white"><img src={preview.url} alt={preview.name} className="h-20 w-full object-cover"/><p className="truncate px-1.5 py-1 text-[10px] text-forest/65">{preview.name}</p></div>)}</div>}<div className="mt-4 grid gap-2 sm:grid-cols-2"><input aria-label={t("nameGreek")} value={captionEl} onChange={event => setCaptionEl(event.target.value)} placeholder={`${t("nameGreek")} — ${t("photoOptionalCaptions")}`} className="rounded-xl border border-forest/15 bg-white px-3 py-3 text-sm"/><input aria-label={t("nameEnglish")} value={captionEn} onChange={event => setCaptionEn(event.target.value)} placeholder={`${t("nameEnglish")} — ${t("photoOptionalCaptions")}`} className="rounded-xl border border-forest/15 bg-white px-3 py-3 text-sm"/></div><button onClick={uploadFiles} disabled={!files.length || uploading} className="mt-3 w-full rounded-xl bg-forest px-4 py-3 text-sm font-bold text-sand disabled:opacity-50">{uploading ? t("uploading") : t("uploadReady")}</button></div><div className="mt-5 grid grid-cols-2 gap-3">{gallery.data?.map(item => <div key={item.id} className="overflow-hidden rounded-xl bg-sand"><img src={item.imageUrl} alt={item.captionEl ?? item.captionEn ?? "Refuge photo"} className="h-28 w-full object-cover"/><div className="flex items-center justify-between gap-2 p-2"><span className="truncate text-xs font-bold text-forest">{item.captionEl || item.captionEn || "—"}</span><button aria-label={t("delete")} onClick={() => { if (window.confirm(t("confirmDelete"))) deleteGallery.mutate({ id: item.id }); }} className="rounded-lg bg-white p-1.5 text-destructive"><Trash2 className="h-3.5 w-3.5"/></button></div></div>)}</div></article><article id="settings" className="rounded-[1.7rem] bg-white p-5 shadow-refuge sm:p-6"><div className="flex items-center gap-2"><Save className="h-5 w-5 text-forest"/><h2 className="font-serif text-2xl text-forest">{t("settings")}</h2></div><div className="mt-5 space-y-3"><input aria-label="Information key" value={info.key} onChange={event => setInfo({ ...info, key: event.target.value })} placeholder="check-in" className="w-full rounded-xl border border-forest/15 px-3 py-3 text-sm"/><textarea aria-label={t("nameGreek")} value={info.valueEl} onChange={event => setInfo({ ...info, valueEl: event.target.value })} placeholder={t("nameGreek")} className="min-h-20 w-full rounded-xl border border-forest/15 px-3 py-3 text-sm"/><textarea aria-label={t("nameEnglish")} value={info.valueEn} onChange={event => setInfo({ ...info, valueEn: event.target.value })} placeholder={t("nameEnglish")} className="min-h-20 w-full rounded-xl border border-forest/15 px-3 py-3 text-sm"/><button onClick={() => saveInfo.mutate(info)} disabled={!info.key || !info.valueEl || !info.valueEn || saveInfo.isPending} className="rounded-xl bg-forest px-4 py-3 text-sm font-bold text-sand disabled:opacity-50">{t("create")}</button></div><div className="mt-5 space-y-2">{information.data?.map(item => <div key={item.id} className="rounded-xl bg-sand p-3"><p className="text-xs font-bold text-forest">{item.key}</p><p className="mt-1 text-sm text-forest/65">{item.valueEl}</p></div>)}</div></article></section>;
}
