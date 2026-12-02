import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck, Home, HeartHandshake, FileCheck, CreditCard, Briefcase, GraduationCap,
  Upload, Calendar, MapPin, CheckCircle2, ChevronRight, ChevronLeft,
  X, AlertCircle, Loader2, FileText, User, Users, LogOut
} from 'lucide-react';
import { api } from '../../api.js';

const ICON_MAP = {
  ShieldCheck, Home, HeartHandshake, FileCheck, CreditCard, Briefcase, GraduationCap,
};

const PURPOSES = [
  'Local Employment / Job Application',
  'Health Certificate / Medical Clearance',
  'Postal ID / Government ID Application',
  'Bank Account Opening / Financial Transaction',
  'Proof of Residency / Utility Connection',
  'Medical Assistance / DSWD / PCSO',
  'Scholarship / Educational Requirement',
  "Barangay Business Clearance / Mayor's Permit",
  'Other / Specific Custom Purpose',
];

const RELATIONSHIPS = [
  'Spouse / Partner',
  'Parent (Mother / Father)',
  'Child (Son / Daughter)',
  'Sibling (Brother / Sister)',
  'Grandparent / Elderly Relative',
  'Authorized Household Member / Representative',
];

const BARANGAYS = [
  'San Andres',
  'San Isidro',
  'San Juan',
  'San Roque',
  'Santa Rosa',
  'Santo Domingo',
  'Santo Niño',
];

const PICKUP_SLOTS = [
  '09:00 AM – 11:00 AM',
  '01:00 PM – 03:00 PM',
  '03:00 PM – 05:00 PM',
];

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

function sanitizeText(str) {
  return String(str ?? '').replace(/[<>"'`;]/g, '').trim();
}

function normalizeText(str) {
  return String(str ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getMinPickupDate() {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return d.toISOString().split('T')[0];
}

// ── Reusable Document Uploader ───────────────────────────────────────────────
function DocumentUploader({
  id,
  label,
  sublabel,
  fileUrl,
  previewUrl,
  fileName,
  uploading,
  error,
  onSelectFile,
  onClear,
}) {
  const isImage =
    (previewUrl && previewUrl.startsWith('blob:')) ||
    (fileUrl && /\.(jpe?g|png|webp)$/i.test(fileUrl));

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-slate-200" id={`${id}-label`}>
        {label} <span aria-hidden="true" className="text-red-400">*</span>
      </p>

      {error && (
        <div role="alert" className="p-2 bg-red-500/20 border border-red-500/40 rounded-lg text-red-200 text-xs flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {fileUrl ? (
        <div className="rounded-xl border border-slate-700 bg-slate-800 p-3 flex items-center gap-3">
          {isImage && (previewUrl || fileUrl) ? (
            <img
              src={previewUrl || fileUrl}
              alt={`${label} preview`}
              className="w-16 h-12 object-cover rounded-lg border border-slate-600 shrink-0"
            />
          ) : (
            <div className="w-16 h-12 rounded-lg border border-slate-600 bg-slate-700 flex items-center justify-center shrink-0">
              <FileText size={22} className="text-cainta-gold" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
              <CheckCircle2 size={13} aria-hidden="true" /> Uploaded &amp; attached
            </p>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {fileName || 'Document_Attached'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-red-400 hover:text-red-300 underline px-1 shrink-0"
            aria-label={`Remove ${label}`}
          >
            Remove
          </button>
        </div>
      ) : (
        <div
          className="border-2 border-dashed border-slate-700 hover:border-cainta-gold rounded-xl p-4 text-center bg-slate-800/30 transition-colors"
          aria-labelledby={`${id}-label`}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-1.5 py-2">
              <Loader2 size={24} className="text-cainta-gold animate-spin" />
              <p className="text-xs text-slate-300">Uploading document…</p>
            </div>
          ) : (
            <>
              <Upload size={22} className="mx-auto text-slate-400 mb-1.5" aria-hidden="true" />
              <p className="text-xs font-medium text-slate-200">{sublabel}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">JPEG, PNG, WEBP, or PDF · max 10 MB</p>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={onSelectFile}
                className="hidden"
                id={id}
              />
              <label
                htmlFor={id}
                className="inline-block mt-2.5 px-3.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold cursor-pointer"
              >
                Choose File
              </label>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function CertificateRequestWizard({
  user,
  catalog = [],
  initialCertId = null,
  existingRequests = [],
  onClose,
  onSuccess,
  onLogout,
}) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState(null);

  // Step 1: Certificate, Self vs. Someone Else, & Purpose
  const [selectedCertId, setSelectedCertId] = useState(
    initialCertId || catalog[0]?.id || ''
  );

  useEffect(() => {
    if (initialCertId) {
      setSelectedCertId(initialCertId);
    } else if (!selectedCertId && catalog[0]?.id) {
      setSelectedCertId(catalog[0].id);
    }
  }, [initialCertId, catalog]);

  const [requestFor, setRequestFor] = useState('self'); // 'self' | 'other'
  const [recipientName, setRecipientName] = useState('');
  const [recipientRelationship, setRecipientRelationship] = useState(RELATIONSHIPS[0]);
  const [recipientAddress, setRecipientAddress] = useState(sanitizeText(user?.address ?? ''));
  const [recipientBarangay, setRecipientBarangay] = useState(user?.barangay ?? 'San Roque');
  const [recipientContact, setRecipientContact] = useState('');
  const [purpose, setPurpose] = useState('');
  const [customPurpose, setCustomPurpose] = useState('');

  // Step 2: Documents
  const [applicantId, setApplicantId] = useState({
    url: null, preview: null, name: '', uploading: false, error: '',
  });
  const [recipientIdDoc, setRecipientIdDoc] = useState({
    url: null, preview: null, name: '', uploading: false, error: '',
  });
  const [authLetterDoc, setAuthLetterDoc] = useState({
    url: null, preview: null, name: '', uploading: false, error: '',
  });

  // Step 3: Release / Delivery
  const [deliveryMethod, setDeliveryMethod] = useState('pickup');
  const [pickupDate, setPickupDate] = useState(getMinPickupDate);
  const [pickupTime, setPickupTime] = useState(PICKUP_SLOTS[0]);
  const [deliveryAddress, setDeliveryAddress] = useState(sanitizeText(user?.address ?? ''));
  const [deliveryContact, setDeliveryContact] = useState(sanitizeText(user?.contact_number ?? ''));

  const activeCert = catalog.find(c => c.id === selectedCertId) ?? catalog[0] ?? null;

  const resolvedPurpose = useMemo(() => {
    return purpose === 'Other / Specific Custom Purpose'
      ? customPurpose.trim()
      : purpose.trim();
  }, [purpose, customPurpose]);

  // ── 1:1 Duplicate Active Request Check ───────────────────────────────────
  const duplicateRequest = useMemo(() => {
    if (!activeCert || !resolvedPurpose) return null;
    const normPurpose = normalizeText(resolvedPurpose);
    const isOther = requestFor === 'other';
    const normRecipient = normalizeText(recipientName);

    return existingRequests.find(r => {
      if (r.status === 'rejected') return false;
      if (r.certificate_id !== activeCert.id) return false;
      if (normalizeText(r.purpose) !== normPurpose) return false;

      const existingIsOther = r.request_for === 'other';
      if (isOther !== existingIsOther) return false;
      if (isOther && normalizeText(r.recipient_name) !== normRecipient) return false;

      return true;
    }) ?? null;
  }, [activeCert, resolvedPurpose, requestFor, recipientName, existingRequests]);

  // ── Validation per step ──────────────────────────────────────────────────
  const validateStep = useCallback((s) => {
    if (s === 1) {
      if (!activeCert) return 'No certificate available to select.';
      if (requestFor === 'other') {
        if (recipientName.trim().length < 2) return "Please enter the recipient's full name.";
        if (!recipientRelationship.trim()) return 'Please select your relationship to the recipient.';
        if (recipientAddress.trim().length < 5) return "Please enter the recipient's complete address.";
        if (!/^[0-9+\s\-()]{7,20}$/.test(recipientContact.trim())) {
          return "Please enter a valid contact number for the recipient.";
        }
      }
      if (!resolvedPurpose) return 'Please select or describe the purpose of this request.';
      if (resolvedPurpose.length > 300) return 'Purpose must be under 300 characters.';
      if (duplicateRequest) {
        return `You already have an active ${activeCert.name} request (${duplicateRequest.id}) for "${duplicateRequest.purpose}". Choose a different purpose to submit another request.`;
      }
    }
    if (s === 2) {
      if (applicantId.uploading || recipientIdDoc.uploading || authLetterDoc.uploading) {
        return 'Please wait for file uploads to finish.';
      }
      if (!applicantId.url) {
        return requestFor === 'other'
          ? 'Please upload your own Valid Government ID as the authorized representative.'
          : 'Please upload your Valid Government ID.';
      }
      if (requestFor === 'other') {
        if (!recipientIdDoc.url) return "Please upload the recipient's Valid Government ID.";
        if (!authLetterDoc.url) return 'Please upload a signed Authorization Letter.';
      }
    }
    if (s === 3) {
      if (deliveryMethod === 'delivery') {
        if (deliveryAddress.trim().length < 5) return 'Please enter your complete delivery address.';
        if (!/^[0-9+\s\-()]{7,20}$/.test(deliveryContact.trim())) {
          return 'Enter a valid contact number for courier delivery.';
        }
      }
      if (deliveryMethod === 'pickup' && !pickupDate) {
        return 'Please select a pickup date.';
      }
    }
    return '';
  }, [
    activeCert, requestFor, recipientName, recipientRelationship, recipientAddress,
    recipientContact, resolvedPurpose, duplicateRequest, applicantId, recipientIdDoc,
    authLetterDoc, deliveryMethod, deliveryAddress, deliveryContact, pickupDate,
  ]);

  const currentStepInvalid = Boolean(validateStep(step));

  const advance = () => {
    const msg = validateStep(step);
    if (msg) { setError(msg); return; }
    setError('');
    setStep(s => s + 1);
  };

  const back = () => { setError(''); setStep(s => s - 1); };

  // ── Generic upload handler ───────────────────────────────────────────────
  const createUploadHandler = (setter) => async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME.includes(file.type)) {
      setter(prev => ({ ...prev, error: 'Only JPEG, PNG, WEBP, or PDF files are allowed.' }));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setter(prev => ({ ...prev, error: 'File must be under 10 MB.' }));
      return;
    }

    const blobPreview = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
    setter({ url: null, preview: blobPreview, name: file.name, uploading: true, error: '' });

    try {
      const data = await api.uploadFile(file);
      if (data.success && data.url) {
        setter({ url: data.url, preview: blobPreview, name: file.name, uploading: false, error: '' });
      } else {
        setter({
          url: null,
          preview: null,
          name: '',
          uploading: false,
          error: data.message || 'Upload failed. Please try again.',
        });
      }
    } catch {
      setter({
        url: null,
        preview: null,
        name: '',
        uploading: false,
        error: 'Upload failed due to connection error.',
      });
    }
  };

  // ── Submit ───────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    const msg = validateStep(3);
    if (msg) { setError(msg); return; }

    setLoading(true);
    setError('');

    try {
      const payload = {
        user_id: user.id,
        certificate_id: activeCert.id,
        purpose: sanitizeText(resolvedPurpose),
        request_for: requestFor,
        ...(requestFor === 'other'
          ? {
              recipient_name: sanitizeText(recipientName),
              recipient_relationship: sanitizeText(recipientRelationship),
              recipient_address: sanitizeText(recipientAddress),
              recipient_barangay: recipientBarangay,
              recipient_contact: sanitizeText(recipientContact),
              recipient_id_url: recipientIdDoc.url,
              authorization_letter_url: authLetterDoc.url,
            }
          : {}),
        delivery_method: deliveryMethod,
        pickup_date: deliveryMethod === 'pickup' ? pickupDate : null,
        pickup_time: deliveryMethod === 'pickup' ? pickupTime : null,
        delivery_address: deliveryMethod === 'delivery' ? sanitizeText(deliveryAddress) : null,
        delivery_contact: deliveryMethod === 'delivery' ? sanitizeText(deliveryContact) : null,
        delivery_fee: 0,
        total_amount: 0,
        id_document_url: applicantId.url,
      };

      const data = await api.createRequest(payload);
      if (data.success) {
        setSubmittedRequest(data.request);
        onSuccess?.(data.request);
      } else {
        setError(data.message ?? 'Failed to submit request. Please try again.');
      }
    } catch {
      setError('Connection error. Please check your internet and try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── End-of-Transaction Confirmation Screen ───────────────────────────────
  if (submittedRequest) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Transaction Complete"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      >
        <div className="w-full max-w-md bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 overflow-hidden text-slate-100">
          <div className="bg-cainta-blue px-5 py-4 text-white border-b border-white/10">
            <span className="text-[10px] uppercase font-bold tracking-wider text-cainta-gold">
              Transaction Complete &bull; ONEcainTAP
            </span>
            <h2 className="text-base sm:text-lg font-bold leading-tight mt-0.5">
              Certificate Request Submitted
            </h2>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex flex-col items-center text-center pt-1">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mb-3">
                <CheckCircle2 size={30} aria-hidden="true" />
              </div>
              <p className="text-sm font-extrabold text-white">
                Your request has been logged!
              </p>
              <p className="text-xs text-slate-300 mt-1">
                Reference No:{' '}
                <span className="font-mono font-bold text-cainta-gold">
                  {submittedRequest.id}
                </span>
              </p>
            </div>

            <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700 space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Certificate:</span>
                <span className="font-semibold text-white text-right max-w-[60%]">
                  {submittedRequest.certificate_name || activeCert?.name}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Applicant:</span>
                <span className="font-semibold text-white text-right max-w-[60%]">
                  {requestFor === 'other' ? `On Behalf of ${recipientName}` : 'Self (Personal)'}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Purpose:</span>
                <span className="font-semibold text-white text-right max-w-[60%] truncate">
                  {resolvedPurpose}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Release Method:</span>
                <span className="font-semibold text-white">
                  {deliveryMethod === 'pickup' ? 'Barangay Hall Pick-up' : 'Door-to-Door Courier'}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed">
              What would you like to do next? Return to the main dashboard to track your request, or end your session if you are finished.
            </p>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 px-4 rounded-xl bg-cainta-gold hover:bg-cainta-gold-hover text-slate-900 font-extrabold text-xs tracking-wide shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-cainta-gold"
              >
                <Home size={16} aria-hidden="true" />
                <span>Back to Menu (Dashboard)</span>
              </button>

              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onLogout();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/40 font-bold text-xs tracking-wide transition-all active:scale-[0.98] flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                  <LogOut size={15} aria-hidden="true" />
                  <span>End Transaction (Log Out)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const STEP_LABELS = [
    'Certificate, Applicant & Purpose',
    'Supporting Documents',
    'Release & Claiming Method',
  ];

  const progressPct = `${(step / 3) * 100}%`;

  if (!activeCert && catalog.length === 0) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Certificate Request"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      >
        <div className="w-full max-w-sm bg-slate-900 rounded-2xl p-6 text-center space-y-4 border border-slate-700">
          <FileText size={40} className="mx-auto text-slate-500" />
          <p className="text-sm text-slate-300 font-medium">
            No certificates are available at this time. Please try again later.
          </p>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Certificate Request Wizard"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-xl bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 flex flex-col max-h-[92vh]">

        {/* ── Header ── */}
        <div className="bg-cainta-blue px-5 py-4 flex items-start justify-between text-white border-b border-white/10 rounded-t-2xl">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-cainta-gold">
              Step {step} of 3 &bull; Online Application
            </span>
            <h2 className="text-base sm:text-lg font-bold leading-tight mt-0.5">
              {STEP_LABELS[step - 1]}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close wizard"
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors mt-0.5 shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* ── Progress bar ── */}
        <div className="w-full bg-slate-800 h-1.5" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={3}>
          <div
            className="h-full bg-cainta-gold transition-all duration-300 ease-out"
            style={{ width: progressPct }}
          />
        </div>

        {/* ── Body ── */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4 text-slate-100">

          {error && (
            <div role="alert" className="p-3 bg-red-500/20 border border-red-500/40 rounded-xl text-red-200 text-xs flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* ══ STEP 1: Certificate, Self vs. Someone Else, & Purpose ══ */}
          {step === 1 && (
            <div className="space-y-4">
              {/* Self vs. Someone Else Selector */}
              <fieldset>
                <legend className="block text-xs font-semibold text-slate-300 mb-2">
                  Who is this certificate for? <span aria-hidden="true" className="text-red-400">*</span>
                </legend>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={requestFor === 'self'}
                    onClick={() => { setRequestFor('self'); setError(''); }}
                    className={`p-3 rounded-xl border-2 transition-all flex items-center gap-2.5 text-left ${
                      requestFor === 'self'
                        ? 'bg-blue-950/80 border-cainta-gold shadow-sm'
                        : 'bg-slate-800/60 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <div className={`p-2 rounded-lg shrink-0 ${requestFor === 'self' ? 'bg-cainta-gold text-slate-900' : 'bg-slate-700 text-slate-300'}`}>
                      <User size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">For Myself</p>
                      <p className="text-[10px] text-slate-400">Personal request</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={requestFor === 'other'}
                    onClick={() => { setRequestFor('other'); setError(''); }}
                    className={`p-3 rounded-xl border-2 transition-all flex items-center gap-2.5 text-left ${
                      requestFor === 'other'
                        ? 'bg-blue-950/80 border-cainta-gold shadow-sm'
                        : 'bg-slate-800/60 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <div className={`p-2 rounded-lg shrink-0 ${requestFor === 'other' ? 'bg-cainta-gold text-slate-900' : 'bg-slate-700 text-slate-300'}`}>
                      <Users size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">For Someone Else</p>
                      <p className="text-[10px] text-slate-400">Family / authorized rep</p>
                    </div>
                  </button>
                </div>
              </fieldset>

              {/* Conditional Third-Party Details */}
              {requestFor === 'other' && (
                <div className="p-3.5 rounded-xl bg-slate-800/70 border border-amber-500/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-cainta-gold">
                      Beneficiary / Recipient Details
                    </p>
                    <span className="text-[10px] text-amber-300">
                      Requires Recipient ID + Authorization Letter in Step 2
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="recipient-name" className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Recipient Full Name <span aria-hidden="true" className="text-red-400">*</span>
                      </label>
                      <input
                        id="recipient-name"
                        type="text"
                        required
                        maxLength={120}
                        placeholder="e.g. Elena Reyes dela Cruz"
                        value={recipientName}
                        onChange={e => { setRecipientName(e.target.value); setError(''); }}
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="recipient-relationship" className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Relationship to You <span aria-hidden="true" className="text-red-400">*</span>
                      </label>
                      <select
                        id="recipient-relationship"
                        value={recipientRelationship}
                        onChange={e => { setRecipientRelationship(e.target.value); setError(''); }}
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                      >
                        {RELATIONSHIPS.map(rel => (
                          <option key={rel} value={rel}>{rel}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="recipient-address" className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Recipient Complete Address <span aria-hidden="true" className="text-red-400">*</span>
                    </label>
                    <input
                      id="recipient-address"
                      type="text"
                      required
                      maxLength={200}
                      placeholder="House No., Street, Subdivision/Sitio, Cainta, Rizal"
                      value={recipientAddress}
                      onChange={e => { setRecipientAddress(e.target.value); setError(''); }}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="recipient-barangay" className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Recipient Barangay <span aria-hidden="true" className="text-red-400">*</span>
                      </label>
                      <select
                        id="recipient-barangay"
                        value={recipientBarangay}
                        onChange={e => setRecipientBarangay(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                      >
                        {BARANGAYS.map(b => (
                          <option key={b} value={b}>Brgy. {b}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="recipient-contact" className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Recipient Contact Number <span aria-hidden="true" className="text-red-400">*</span>
                      </label>
                      <input
                        id="recipient-contact"
                        type="tel"
                        required
                        maxLength={20}
                        placeholder="09XX XXX XXXX"
                        value={recipientContact}
                        onChange={e => { setRecipientContact(e.target.value); setError(''); }}
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Certificate Selector */}
              <fieldset>
                <legend className="block text-xs font-semibold text-slate-300 mb-2">
                  Select Certificate Type <span aria-hidden="true" className="text-red-400">*</span>
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-52 overflow-y-auto pr-1">
                  {catalog.map(cert => {
                    const Icon = ICON_MAP[cert.icon] ?? FileCheck;
                    const isSelected = selectedCertId === cert.id;
                    return (
                      <button
                        key={cert.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => { setSelectedCertId(cert.id); setError(''); }}
                        className={`p-3 rounded-xl border-2 transition-all text-left flex items-start gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-cainta-gold ${
                          isSelected
                            ? 'bg-blue-950/80 border-cainta-gold shadow-md'
                            : 'bg-slate-800/60 border-slate-700/80 hover:border-slate-500'
                        }`}
                      >
                        <div className={`p-2 rounded-lg shrink-0 ${isSelected ? 'bg-cainta-gold text-slate-900' : 'bg-slate-700 text-cainta-gold'}`}>
                          <Icon size={18} aria-hidden="true" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white leading-snug">{cert.name}</p>
                          <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-snug">{cert.description}</p>
                          <div className="flex items-center justify-between mt-1.5 text-[10px]">
                            <span className="font-bold text-emerald-400">
                              {Number(cert.fee) === 0 ? 'NO FEE' : `₱${Number(cert.fee).toFixed(2)}`}
                            </span>
                            <span className="text-slate-400">{cert.processing_time}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Purpose Selector */}
              <div>
                <label htmlFor="purpose-select" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Purpose of Request <span aria-hidden="true" className="text-red-400">*</span>
                </label>
                <select
                  id="purpose-select"
                  value={purpose}
                  onChange={e => { setPurpose(e.target.value); setError(''); }}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-medium focus:border-cainta-gold focus:outline-none focus-visible:ring-2 focus-visible:ring-cainta-gold"
                >
                  <option value="">— Select purpose —</option>
                  {PURPOSES.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>

                {purpose === 'Other / Specific Custom Purpose' && (
                  <div className="mt-2">
                    <label htmlFor="custom-purpose" className="sr-only">Custom purpose</label>
                    <input
                      id="custom-purpose"
                      type="text"
                      maxLength={300}
                      required
                      placeholder="Describe your specific purpose (e.g. Health Certificate, Meralco meter)"
                      value={customPurpose}
                      onChange={e => { setCustomPurpose(e.target.value); setError(''); }}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none focus-visible:ring-2 focus-visible:ring-cainta-gold"
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5 text-right">
                      {customPurpose.length}/300
                    </p>
                  </div>
                )}
              </div>

              {/* Real-time 1:1 Duplicate Request Warning */}
              {duplicateRequest && (
                <div
                  role="alert"
                  className="p-3 bg-red-500/15 border border-red-500/50 rounded-xl text-xs text-red-200 flex items-start gap-2.5"
                >
                  <AlertCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-red-300">Duplicate Active Request Not Allowed</p>
                    <p className="mt-0.5 leading-relaxed">
                      You already have an active <strong>{activeCert?.name}</strong> request (
                      <span className="font-mono">{duplicateRequest.id}</span> ·{' '}
                      <span className="uppercase">{duplicateRequest.status}</span>) for{' '}
                      <strong>"{duplicateRequest.purpose}"</strong>. Please select a different purpose if you need another copy for a separate requirement.
                    </p>
                  </div>
                </div>
              )}

              {/* Requirements preview */}
              {activeCert && (
                <div className="p-3 bg-blue-950/40 border border-blue-800/40 rounded-xl text-xs space-y-1">
                  <p className="font-bold text-amber-300">Requirements for {activeCert.name}:</p>
                  <p className="text-slate-300 leading-relaxed">
                    {activeCert.requirements}
                    {requestFor === 'other' && (
                      <span className="block text-amber-200 mt-1">
                        + Third-Party Requirement: Recipient&apos;s Valid ID &amp; Signed Authorization Letter
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ══ STEP 2: Supporting Documents ══ */}
          {step === 2 && (
            <div className="space-y-4">
              {activeCert && (
                <div className="p-3 bg-blue-950/40 border border-blue-800/40 rounded-xl text-xs">
                  <p className="font-bold text-amber-300 mb-0.5">
                    {requestFor === 'other'
                      ? `Third-Party Verification for ${recipientName}`
                      : `Identity Verification for ${activeCert.name}`}
                  </p>
                  <p className="text-slate-300">
                    {requestFor === 'other'
                      ? 'Please upload your own Valid ID as the authorized representative, the recipient’s Valid ID, and a signed Authorization Letter.'
                      : activeCert.requirements}
                  </p>
                </div>
              )}

              <DocumentUploader
                id="applicant-id-input"
                label={requestFor === 'other' ? '1. Your Valid Government ID (Representative)' : 'Upload Valid Government ID'}
                sublabel="Driver's License, UMID, Passport, National ID, or Voter's ID"
                fileUrl={applicantId.url}
                previewUrl={applicantId.preview}
                fileName={applicantId.name}
                uploading={applicantId.uploading}
                error={applicantId.error}
                onSelectFile={createUploadHandler(setApplicantId)}
                onClear={() => setApplicantId({ url: null, preview: null, name: '', uploading: false, error: '' })}
              />

              {requestFor === 'other' && (
                <>
                  <DocumentUploader
                    id="recipient-id-input"
                    label={`2. Recipient's Valid Government ID (${recipientName || 'Beneficiary'})`}
                    sublabel="Clear photo or PDF of the beneficiary's valid government-issued ID"
                    fileUrl={recipientIdDoc.url}
                    previewUrl={recipientIdDoc.preview}
                    fileName={recipientIdDoc.name}
                    uploading={recipientIdDoc.uploading}
                    error={recipientIdDoc.error}
                    onSelectFile={createUploadHandler(setRecipientIdDoc)}
                    onClear={() => setRecipientIdDoc({ url: null, preview: null, name: '', uploading: false, error: '' })}
                  />

                  <DocumentUploader
                    id="auth-letter-input"
                    label="3. Signed Authorization Letter"
                    sublabel="Signed letter from the recipient authorizing you to request and claim this certificate"
                    fileUrl={authLetterDoc.url}
                    previewUrl={authLetterDoc.preview}
                    fileName={authLetterDoc.name}
                    uploading={authLetterDoc.uploading}
                    error={authLetterDoc.error}
                    onSelectFile={createUploadHandler(setAuthLetterDoc)}
                    onClear={() => setAuthLetterDoc({ url: null, preview: null, name: '', uploading: false, error: '' })}
                  />
                </>
              )}
            </div>
          )}

          {/* ══ STEP 3: Release / Claiming Method ══ */}
          {step === 3 && (
            <div className="space-y-4">
              <fieldset>
                <legend className="block text-xs font-semibold text-slate-300 mb-2">
                  Choose Release Method <span aria-hidden="true" className="text-red-400">*</span>
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      value: 'pickup',
                      Icon: Calendar,
                      label: 'Barangay Hall Pick-up',
                      sub: 'No Barangay Fee · Claim at Hall',
                    },
                    {
                      value: 'delivery',
                      Icon: MapPin,
                      label: 'Door-to-Door Courier',
                      sub: 'Courier Fee Shouldered by Resident',
                    },
                  ].map(({ value, Icon, label, sub }) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={deliveryMethod === value}
                      onClick={() => { setDeliveryMethod(value); setError(''); }}
                      className={`p-3.5 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-cainta-gold ${
                        deliveryMethod === value
                          ? 'bg-blue-950/80 border-cainta-gold'
                          : 'bg-slate-800/60 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      <Icon className="text-cainta-gold" size={22} aria-hidden="true" />
                      <p className="text-xs font-bold text-white text-center leading-snug">{label}</p>
                      <p className={`text-[10px] font-semibold text-center ${value === 'pickup' ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {sub}
                      </p>
                    </button>
                  ))}
                </div>
              </fieldset>

              {deliveryMethod === 'pickup' ? (
                <div className="space-y-3 bg-slate-800/50 p-3.5 rounded-xl border border-slate-700">
                  <p className="text-xs font-bold text-cainta-gold">Preferred Pickup Schedule</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="pickup-date" className="block text-[11px] text-slate-400 mb-1">
                        Date <span aria-hidden="true" className="text-red-400">*</span>
                      </label>
                      <input
                        id="pickup-date"
                        type="date"
                        value={pickupDate}
                        min={getMinPickupDate()}
                        onChange={e => { setPickupDate(e.target.value); setError(''); }}
                        className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="pickup-time" className="block text-[11px] text-slate-400 mb-1">
                        Time Slot <span aria-hidden="true" className="text-red-400">*</span>
                      </label>
                      <select
                        id="pickup-time"
                        value={pickupTime}
                        onChange={e => setPickupTime(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                      >
                        {PICKUP_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 italic">
                    Claim Location: Barangay Hall of {requestFor === 'other' ? recipientBarangay : (user.barangay || 'San Roque')}, Cainta, Rizal (Present Valid ID upon claiming)
                  </p>
                </div>
              ) : (
                <div className="space-y-3 bg-slate-800/50 p-3.5 rounded-xl border border-slate-700">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-cainta-gold">Courier Delivery Details</p>
                    <span className="text-[10px] text-amber-300 font-semibold">Rider Fee Paid by Resident</span>
                  </div>
                  <div>
                    <label htmlFor="delivery-address" className="block text-[11px] text-slate-400 mb-1">
                      Complete Drop-off Address <span aria-hidden="true" className="text-red-400">*</span>
                    </label>
                    <input
                      id="delivery-address"
                      type="text"
                      value={deliveryAddress}
                      maxLength={200}
                      onChange={e => { setDeliveryAddress(e.target.value); setError(''); }}
                      placeholder="House No., Street, Subdivision/Sitio, Cainta"
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="delivery-contact" className="block text-[11px] text-slate-400 mb-1">
                      Contact Number for Courier Rider <span aria-hidden="true" className="text-red-400">*</span>
                    </label>
                    <input
                      id="delivery-contact"
                      type="tel"
                      value={deliveryContact}
                      maxLength={20}
                      onChange={e => { setDeliveryContact(e.target.value); setError(''); }}
                      placeholder="+63 9XX XXX XXXX"
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs focus:border-cainta-gold focus:outline-none"
                    />
                  </div>
                  <p className="text-[10px] text-amber-200/90 leading-relaxed">
                    Note: While certificate issuance has no barangay processing fee, door-to-door courier delivery is not free—standard rider delivery fees are shouldered by the resident upon receipt.
                  </p>
                </div>
              )}

              {/* Summary card */}
              {activeCert && (
                <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-2 text-xs">
                  <p className="font-bold text-slate-200 mb-2">Request Summary</p>
                  <div className="flex justify-between text-slate-300">
                    <span>Applicant Type:</span>
                    <span className="font-semibold text-white">
                      {requestFor === 'other' ? `On Behalf of ${recipientName}` : 'Self (Personal)'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Certificate:</span>
                    <span className="font-semibold text-white text-right max-w-[60%]">{activeCert.name}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Purpose:</span>
                    <span className="font-semibold text-white text-right max-w-[60%] truncate">
                      {resolvedPurpose}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Release Method:</span>
                    <span className="font-semibold text-white">
                      {deliveryMethod === 'pickup' ? 'Barangay Hall Pick-up' : 'Door-to-Door Courier'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-700 flex justify-between items-center text-xs font-bold">
                    <span className="text-white">Barangay Issuance Fee:</span>
                    <span className="text-emerald-400 text-sm">₱0.00 (No Barangay Fee)</span>
                  </div>
                  {deliveryMethod === 'delivery' && (
                    <div className="flex justify-between items-center text-[11px] text-amber-300">
                      <span>Courier Delivery Charge:</span>
                      <span className="font-semibold">Shouldered by Resident (COD)</span>
                    </div>
                  )}
                </div>
              )}

              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-[11px] text-emerald-200 leading-relaxed">
                ✓ Once submitted, your application is logged into the Cainta Barangay Database with a live tracking number. Digital E-Certificates can also be downloaded directly once approved.
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="bg-slate-800/90 px-5 py-3 border-t border-slate-700 flex items-center justify-between rounded-b-2xl">
          {step > 1 ? (
            <button
              type="button"
              onClick={back}
              className="px-3.5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white flex items-center gap-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ChevronLeft size={16} aria-hidden="true" /> Back
            </button>
          ) : (
            <div aria-hidden="true" />
          )}

          {step < 3 ? (
            <button
              type="button"
              disabled={currentStepInvalid}
              onClick={advance}
              className="px-5 py-2 rounded-lg bg-cainta-gold hover:bg-cainta-gold-hover text-slate-900 text-xs font-bold flex items-center gap-1 transition-all disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-cainta-gold"
            >
              Next <ChevronRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={loading || currentStepInvalid}
              onClick={handleSubmit}
              aria-busy={loading}
              className="px-6 py-2.5 rounded-lg bg-cainta-gold hover:bg-cainta-gold-hover text-slate-900 text-xs font-extrabold flex items-center gap-2 transition-all shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-cainta-gold"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  <span>Submitting…</span>
                </>
              ) : (
                <span>Submit Request</span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}