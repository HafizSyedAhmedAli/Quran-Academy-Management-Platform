'use client';
import { useState } from 'react';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { ErrorText } from '@/shared/ui/error-text';
import { ConsentForm } from './consent-form';
import { FieldIcon } from './field-icon';
import { ResetPasswordForm } from './reset-password-form';

type Parent = {
  id: string;
  fullName: string;
  whatsappNumber: string | null;
  phone: string | null;
  isActive: boolean;
  whatsappConsentNote: string | null;
};

const PENCIL = 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4';
const POWER = 'M12 3v9M7 6a8 8 0 1 0 10 0';

const pill = 'flex items-center gap-2 rounded-full border px-5 py-2.5 font-semibold transition';

function ContactForm({ parent }: { parent: Parent }) {
  const { error, busy, run } = useMutation();
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setSaved(false);
        void run(
          () =>
            sendJson(`/api/parents/${parent.id}`, 'PUT', {
              fullName: f.get('fullName'),
              whatsappNumber: f.get('whatsappNumber'),
              phone: f.get('phone'),
            }),
          () => setSaved(true),
        );
      }}
    >
      <label className="block text-sm">
        Parent name
        <input
          name="fullName"
          defaultValue={parent.fullName}
          required
          maxLength={120}
          className="w-full"
        />
      </label>
      <label className="block text-sm">
        WhatsApp
        <input
          name="whatsappNumber"
          defaultValue={parent.whatsappNumber ?? ''}
          className="w-full"
        />
      </label>
      <label className="block text-sm">
        Phone
        <input name="phone" defaultValue={parent.phone ?? ''} className="w-full" />
      </label>
      <ErrorText message={error} />
      {saved && <p role="status">Saved</p>}
      <button disabled={busy} className="rounded bg-black px-4 py-2 text-white">
        Save details
      </button>
    </form>
  );
}

// The two buttons of a parent's row, and the editing panel that "Edit" opens under it.
export function ParentActions({ parent }: { parent: Parent }) {
  const { error, busy, run } = useMutation();
  const [editing, setEditing] = useState(false);

  const [confirming, setConfirming] = useState(false);

  const setActive = (isActive: boolean) =>
    void run(() => sendJson(`/api/parents/${parent.id}`, 'PATCH', { isActive }));

  return (
    <>
      <div className="flex flex-wrap gap-3 border-white/20 lg:border-l lg:pl-6">
        <button
          type="button"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
          className={`${pill} border-[#e6c158] text-[#e6c158] hover:bg-[#e6c158]/10`}
        >
          <FieldIcon d={PENCIL} /> {editing ? 'Close' : 'Edit'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => (parent.isActive ? setConfirming(true) : setActive(true))}
          className={`${pill} border-white/40 hover:bg-white/10`}
        >
          <FieldIcon d={POWER} /> {parent.isActive ? 'Deactivate' : 'Reactivate'}
        </button>
        <ErrorText message={error} />
      </div>
      {confirming && (
        <ConfirmDialog
          title={`Deactivate ${parent.fullName}?`}
          message="They will be signed out and unable to log in until you reactivate them."
          confirmLabel="Yes, deactivate"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            setActive(false);
          }}
        />
      )}
      {editing && (
        <div className="col-span-full grid items-start gap-6 border-t border-white/15 pt-4 md:grid-cols-3">
          <ContactForm parent={parent} />
          {parent.whatsappNumber ? (
            <ConsentForm parentId={parent.id} note={parent.whatsappConsentNote} />
          ) : (
            <p className="text-sm">Add a WhatsApp number to record consent.</p>
          )}
          <ResetPasswordForm parentId={parent.id} />
        </div>
      )}
    </>
  );
}
