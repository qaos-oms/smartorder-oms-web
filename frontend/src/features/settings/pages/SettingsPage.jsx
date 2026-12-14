import { useRef, useState } from "react";
import { Check, Upload, UserRound } from "lucide-react";
import { motion } from "framer-motion";
import PageTransition from "../../../components/common/PageTransition";
import { item } from "../../../components/common/pageTransitionVariants";
import { useAuth } from "../../../context/useAuth";

const ORGANIZATION = "PT QA'OS Kreasi Indonesia";
const MAX_AVATAR_DATA_LENGTH = 80 * 1024;

function initialsFor(name) {
  return String(name || "A").trim().charAt(0).toLocaleUpperCase("id-ID") || "A";
}

function resizeAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Foto tidak dapat dibaca."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("File yang dipilih bukan gambar yang valid."));
      image.onload = () => {
        const edge = Math.min(image.naturalWidth, image.naturalHeight);
        const sourceX = (image.naturalWidth - edge) / 2;
        const sourceY = (image.naturalHeight - edge) / 2;
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Browser tidak dapat memproses foto ini."));
          return;
        }
        context.drawImage(image, sourceX, sourceY, edge, edge, 0, 0, 256, 256);
        const qualities = [0.84, 0.76, 0.68, 0.6];
        const dataUrl = qualities
          .map((quality) => canvas.toDataURL("image/jpeg", quality))
          .find((value) => value.length <= MAX_AVATAR_DATA_LENGTH);
        if (!dataUrl) {
          reject(new Error("Foto terlalu besar setelah diproses. Pilih gambar yang lebih sederhana."));
          return;
        }
        resolve(dataUrl);
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const fileInputRef = useRef(null);
  const [prevUser, setPrevUser] = useState(user);
  const [username, setUsername] = useState(user?.username || "");
  const [email, setEmail] = useState(user?.email || "");
  const [avatarDataUrl, setAvatarDataUrl] = useState(user?.avatar_data_url || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (user !== prevUser) {
    setPrevUser(user);
    setUsername(user?.username || "");
    setEmail(user?.email || "");
    setAvatarDataUrl(user?.avatar_data_url || "");
  }

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Pilih file gambar PNG, JPEG, atau WebP.");
      setSuccess("");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Ukuran file foto maksimal 10 MB sebelum diproses.");
      setSuccess("");
      return;
    }
    try {
      const resized = await resizeAvatar(file);
      setAvatarDataUrl(resized);
      setError("");
      setSuccess("");
    } catch (err) {
      setError(err.message || "Foto gagal diproses.");
      setSuccess("");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await updateProfile({
        username: username.trim(),
        email: email.trim(),
        avatar_data_url: avatarDataUrl || null,
      });
      setSuccess("Perubahan profil berhasil disimpan.");
    } catch (err) {
      setError(err.message || "Perubahan profil gagal disimpan.");
    } finally {
      setSaving(false);
    }
  };

  const roleLabel = user?.role === "OWNER" ? "Owner" : "Administrator";

  return (
    <PageTransition className="settings-page">
      <motion.div variants={item} className="settings-page-heading">
        <span className="settings-eyebrow">PREFERENCE</span>
        <h1>Pengaturan</h1>
        <p>Atur profil admin dan preferensi sistem SmartOrder OMS.</p>
      </motion.div>

      <motion.form
        variants={item}
        className="settings-profile-card"
        onSubmit={handleSubmit}
      >
        <div className="settings-card-heading">
          <h2>Informasi profil</h2>
          <p>Informasi akun yang digunakan untuk mengakses sistem.</p>
        </div>

        <div className="settings-avatar-row">
          <div className="settings-avatar" aria-label="Foto profil admin">
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt="Foto profil admin" />
            ) : (
              <span>{initialsFor(username)}</span>
            )}
          </div>
          <div className="settings-avatar-copy">
            <strong>Foto profil admin</strong>
            <p>Gunakan foto yang jelas untuk identitas akun.</p>
            <input
              ref={fileInputRef}
              className="settings-file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handlePhotoChange}
              aria-label="Pilih foto profil"
            />
            <button
              className="settings-upload-button"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
            >
              <Upload size={14} /> Unggah foto
            </button>
          </div>
        </div>

        <div className="settings-form-grid">
          <label className="settings-field">
            <span>Nama lengkap</span>
            <input
              autoComplete="name"
              maxLength={120}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </label>
          <label className="settings-field">
            <span>Email</span>
            <input
              autoComplete="email"
              type="email"
              maxLength={150}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label className="settings-field">
            <span>Nama organisasi</span>
            <input value={ORGANIZATION} disabled readOnly />
          </label>
          <label className="settings-field">
            <span>Role</span>
            <div className="settings-readonly-field">
              <UserRound size={15} />
              <input value={roleLabel} disabled readOnly aria-label="Role pengguna" />
            </div>
          </label>
        </div>

        {(error || success) && (
          <p
            className={`settings-feedback ${error ? "error" : "success"}`}
            role="status"
            aria-live="polite"
          >
            {error || success}
          </p>
        )}

        <div className="settings-card-actions">
          <button className="settings-save-button" type="submit" disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan Perubahan"}
            {!saving && <Check size={15} />}
          </button>
        </div>
      </motion.form>
    </PageTransition>
  );
}