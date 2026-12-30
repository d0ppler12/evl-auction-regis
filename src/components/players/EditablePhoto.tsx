"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, User } from "lucide-react";
import { invalidateCached, PLAYERS_URL } from "@/lib/client-cache";
import { compressPhoto } from "@/lib/compress-photo";

interface EditablePhotoProps {
  photoUrl: string | null;
  name: string;
  /** The route that replaces this player's photo. */
  saveUrl: string;
  /** Size and border color of the round frame. */
  frameClassName: string;
  onSaved: (photoUrl: string) => void;
}

/** A player's photo, with a button to replace it. The new photo is previewed before saving. */
export default function EditablePhoto({
  photoUrl,
  name,
  saveUrl,
  frameClassName,
  onSaved,
}: EditablePhotoProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const currentPhoto = photoUrl && photoUrl !== "placeholder" ? photoUrl : null;
  const shownPhoto = preview ?? currentPhoto;

  const handlePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still counts as a change
    if (!file) return;
    setError("");
    try {
      setPreview(await compressPhoto(file));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCancel = () => {
    setPreview(null);
    setError("");
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(saveUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photo: preview }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "The photo couldn't be saved. Please try again.");
        return;
      }
      invalidateCached(PLAYERS_URL);
      onSaved(data.photo_url);
      setPreview(null);
    } catch {
      setError("The photo couldn't be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={`${frameClassName} rounded-full overflow-hidden border-2 bg-amber-50 flex items-center justify-center shadow-md`}
      >
        {shownPhoto ? (
          <img
            src={shownPhoto}
            alt={preview ? "New picture" : name}
            className="w-full h-full object-cover"
          />
        ) : (
          <User className="w-1/2 h-1/2 text-orange-400" />
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label="Choose a new picture"
        onChange={handlePick}
        className="hidden"
      />

      {preview ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleCancel}
            disabled={saving}
            className="min-h-11 px-4 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-h-11 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-sm font-black text-slate-950 shadow-md inline-flex items-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? "Saving..." : "Save Picture"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="min-h-11 px-4 rounded-xl border border-amber-300 bg-amber-50 text-sm font-bold text-orange-700 hover:bg-amber-100 inline-flex items-center gap-2"
        >
          <Camera className="w-4 h-4" />
          {currentPhoto ? "Edit Picture" : "Add Picture"}
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
