import { useEffect, useRef } from 'react';
import { LocateFixed } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface LocationConsentProps {
    open: boolean;
    onContinue: () => void;
    onDismiss: () => void;
}

export default function LocationConsent({ open, onContinue, onDismiss }: LocationConsentProps) {
    const { t } = useTranslation();
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
    }, [open]);

    return (
        <dialog
            ref={dialogRef}
            onClose={onDismiss}
            aria-labelledby="location-consent-title"
            aria-describedby="location-consent-description"
            className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg p-0 text-left text-[var(--navy)] shadow-xl backdrop:bg-black/40"
        >
            <div className="p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-800">
                    <LocateFixed size={22} aria-hidden="true" />
                </div>
                <h2 id="location-consent-title" className="text-xl font-bold">{t('map.location_consent_title')}</h2>
                <p id="location-consent-description" className="mt-2 text-sm leading-6 text-slate-600">
                    {t('map.location_consent_description')}
                </p>
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                    <button type="button" className="btn-secondary" autoFocus onClick={onDismiss}>
                        {t('map.location_consent_dismiss')}
                    </button>
                    <button type="button" className="btn-primary" onClick={onContinue}>
                        {t('map.location_consent_continue')}
                    </button>
                </div>
            </div>
        </dialog>
    );
}