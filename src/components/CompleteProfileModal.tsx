import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, Phone, User as UserIcon } from 'lucide-react';
import {
  formatWhatsappInput,
  normalizeWhatsapp,
  resizeAvatarFile,
  saveCompleteUserProfile,
  type UserProfileData,
} from '../services/userProfile';

interface CompleteProfileModalProps {
  uid: string;
  initialProfile: UserProfileData;
  allowDismiss?: boolean;
  onComplete: (profile: UserProfileData) => void;
  onDismiss?: () => void;
}

export const CompleteProfileModal: React.FC<CompleteProfileModalProps> = ({
  uid,
  initialProfile,
  allowDismiss = false,
  onComplete,
  onDismiss,
}) => {
  const [firstName, setFirstName] = useState(initialProfile.firstName || '');
  const [lastName, setLastName] = useState(initialProfile.lastName || '');
  const [whatsapp, setWhatsapp] = useState(formatWhatsappInput(initialProfile.whatsapp || ''));
  const [whatsappOptIn, setWhatsappOptIn] = useState(
    initialProfile.whatsapp ? initialProfile.whatsappOptIn : true
  );
  const [photoURL, setPhotoURL] = useState(initialProfile.photoURL || '');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const dataUrl = await resizeAvatarFile(file);
      setPhotoURL(dataUrl);
    } catch (err: any) {
      setError(err?.message || 'Erro ao carregar a foto.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = normalizeWhatsapp(whatsapp);

    if (firstName.trim().length < 2) {
      setError('Informe seu nome (mínimo 2 letras).');
      return;
    }
    if (lastName.trim().length < 2) {
      setError('Informe seu sobrenome (mínimo 2 letras).');
      return;
    }
    if (cleanPhone.length < 10) {
      setError('Informe seu WhatsApp com DDD (ex.: (11) 99999-9999).');
      return;
    }
    if (!photoURL.trim()) {
      setError('Adicione uma foto de perfil para personalizar sua conta.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await saveCompleteUserProfile(uid, {
        firstName,
        lastName,
        email: initialProfile.email,
        whatsapp: cleanPhone,
        whatsappOptIn,
        photoURL,
      });
      onComplete(saved);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar seu perfil agora. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="max-w-md w-full rounded-2xl bg-[#29221B] border border-[#C1A477]/40 text-[#E5D6BA] p-5 space-y-4 shadow-2xl my-auto">
        <div className="text-center space-y-1">
          <p className="text-xl serif font-bold text-[#E5D6BA]">Complete seu perfil</p>
          <p className="text-xs text-[#AA9980]">
            Preencha seus dados para personalizar sua experiência e receber cupons e vouchers exclusivos.
          </p>
        </div>

        {/* Upload / Preview de Foto */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="relative w-24 h-24 rounded-full border-2 border-[#C1A477] bg-[#181511] overflow-hidden flex items-center justify-center group"
            aria-label="Escolher foto de perfil"
          >
            {photoURL ? (
              <img src={photoURL} alt="Foto de perfil" className="w-full h-full object-cover" />
            ) : (
              <UserIcon size={34} className="text-[#AA9980]" />
            )}
            <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <Camera size={22} className="text-[#E5D6BA]" />
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-xs text-[#C1A477] underline hover:text-[#E5D6BA]"
          >
            {uploadingPhoto
              ? 'Processando imagem...'
              : photoURL
              ? 'Alterar foto de perfil'
              : 'Adicionar foto de perfil (obrigatório)'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#AA9980] mb-1">Nome *</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ex.: Maria"
                className="w-full px-3 py-2 rounded-xl bg-[#181511] border border-[#C1A477]/30 text-[#E5D6BA] placeholder:text-[#AA9980]/50 text-sm outline-none focus:border-[#C1A477]"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#AA9980] mb-1">Sobrenome *</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ex.: Silva"
                className="w-full px-3 py-2 rounded-xl bg-[#181511] border border-[#C1A477]/30 text-[#E5D6BA] placeholder:text-[#AA9980]/50 text-sm outline-none focus:border-[#C1A477]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#AA9980] mb-1">WhatsApp com DDD *</label>
            <div className="relative">
              <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#C1A477]" />
              <input
                type="tel"
                inputMode="numeric"
                value={whatsapp}
                onChange={(e) => setWhatsapp(formatWhatsappInput(e.target.value))}
                placeholder="(11) 99999-9999"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#181511] border border-[#C1A477]/30 text-[#E5D6BA] placeholder:text-[#AA9980]/50 text-sm outline-none focus:border-[#C1A477]"
                required
              />
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-[#AA9980] cursor-pointer pt-0.5">
            <input
              type="checkbox"
              checked={whatsappOptIn}
              onChange={(e) => setWhatsappOptIn(e.target.checked)}
              className="mt-0.5 accent-[#C1A477]"
            />
            <span>
              Autorizo o contato via WhatsApp para suporte, novidades, cupons e liberação de vouchers do Decifra (LGPD).
            </span>
          </label>

          {error && (
            <p className="text-xs text-[#E5D6BA] bg-[#642D2D] px-3 py-2 rounded-lg">{error}</p>
          )}

          <button
            type="submit"
            disabled={saving || uploadingPhoto}
            className="w-full py-2.5 bg-[#642D2D] hover:bg-[#7A3737] border border-[#C1A477]/50 text-[#E5D6BA] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <CheckCircle2 size={16} />
            <span>{saving ? 'Salvando perfil...' : 'Salvar e continuar'}</span>
          </button>

          {allowDismiss && onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="w-full py-1.5 text-xs text-[#AA9980] hover:text-[#E5D6BA]"
            >
              Fechar
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
