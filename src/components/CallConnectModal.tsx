'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Video,
  PhoneCall,
  Mail,
  Phone,
  Building,
  ExternalLink,
  Copy,
  Check,
  User,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneOff,
  Headphones,
  Info,
  MessageCircle,
  FileText,
  Send,
} from 'lucide-react';
import { Device, Call } from '@twilio/voice-sdk';
import { Lead } from '@/types';

export type CallPlatform = 'twilio' | 'whatsapp' | 'gmeet' | 'teams';
type TwilioMode = 'browser' | 'bridge';

interface CallConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  initialPlatform?: CallPlatform;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const CallConnectModal: React.FC<CallConnectModalProps> = ({
  isOpen,
  onClose,
  lead,
  initialPlatform = 'twilio',
}) => {
  const [selectedPlatform, setSelectedPlatform] = useState<CallPlatform>(initialPlatform);
  const [twilioMode, setTwilioMode] = useState<TwilioMode>('bridge');
  const [copiedField, setCopiedField] = useState<'email' | 'phone' | null>(null);

  // Shared client phone number & Teams email
  const [toNumber, setToNumber] = useState('');
  const [teamsEmail, setTeamsEmail] = useState('');

  // Browser WebRTC (@twilio/voice-sdk) State
  const deviceRef = useRef<Device | null>(null);
  const activeCallRef = useRef<Call | null>(null);
  const [browserCallState, setBrowserCallState] = useState<
    'idle' | 'connecting' | 'ringing' | 'connected' | 'disconnected'
  >('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [missingEnvVars, setMissingEnvVars] = useState<string[]>([]);
  const [browserError, setBrowserError] = useState<string | null>(null);

  // 2-Number Phone Bridge State
  const [fromNumber, setFromNumber] = useState('+17372508034');
  const [agentPhone, setAgentPhone] = useState('');
  const [showAgentBridge, setShowAgentBridge] = useState(false);
  const [isCallingTwilio, setIsCallingTwilio] = useState(false);
  const [callSid, setCallSid] = useState<string | null>(null);
  const [callStatus, setCallStatus] = useState<string | null>(null);
  const [callError, setCallError] = useState<string | null>(null);

  // WhatsApp Business Calling (Option 2) State
  const [waFromNumber, setWaFromNumber] = useState('+17372508034');
  const [waPermissionStatus, setWaPermissionStatus] = useState<string | null>(null);
  const [isSendingWaPermission, setIsSendingWaPermission] = useState(false);
  const [isStartingWaCall, setIsStartingWaCall] = useState(false);
  const [waCallSid, setWaCallSid] = useState<string | null>(null);
  const [waCallStatus, setWaCallStatus] = useState<string | null>(null);
  const [waError, setWaError] = useState<string | null>(null);
  const [waTranscript, setWaTranscript] = useState('');
  const [waRecordingUrl, setWaRecordingUrl] = useState<string | null>(null);
  const [isSavingWaTranscript, setIsSavingWaTranscript] = useState(false);
  const [waTranscriptSaved, setWaTranscriptSaved] = useState(false);

  const cleanupBrowserDevice = useCallback(() => {
    try {
      if (activeCallRef.current) {
        activeCallRef.current.disconnect();
        activeCallRef.current = null;
      }
      if (deviceRef.current) {
        deviceRef.current.destroy();
        deviceRef.current = null;
      }
    } catch {
      // Ignore cleanup errors
    }
    setBrowserCallState('idle');
    setIsMuted(false);
    setCallDurationSec(0);
  }, []);

  useEffect(() => {
    setSelectedPlatform(initialPlatform);
  }, [initialPlatform, isOpen]);

  useEffect(() => {
    if (!isOpen || !lead) {
      cleanupBrowserDevice();
      return;
    }

    setToNumber(lead.phone || '');
    setTeamsEmail(lead.email || '');
    setAgentPhone('');
    setShowAgentBridge(false);
    setCallSid(null);
    setCallStatus(null);
    setCallError(null);
    setBrowserError(null);
    setMissingEnvVars([]);
    setWaPermissionStatus(null);
    setWaCallSid(null);
    setWaCallStatus(null);
    setWaError(null);
    setWaTranscript('');
    setWaRecordingUrl(null);
    setWaTranscriptSaved(false);

    if (typeof window !== 'undefined') {
      const savedFrom = localStorage.getItem('twilio_from_number') || '';
      if (savedFrom) setFromNumber(savedFrom);
      localStorage.removeItem('twilio_agent_phone');
    }

    // Fetch default Twilio Caller ID & WhatsApp Business Calling config
    fetch('/api/twilio/call')
      .then((r) => r.json())
      .then((data) => {
        if (data?.defaultFromNumber) {
          setFromNumber((prev) => prev || data.defaultFromNumber);
        }
      })
      .catch(() => {});

    fetch('/api/twilio/whatsapp-call')
      .then((r) => r.json())
      .then((data) => {
        if (data?.whatsappNumber) {
          setWaFromNumber(data.whatsappNumber);
        }
      })
      .catch(() => {});
  }, [isOpen, lead, cleanupBrowserDevice]);

  // Live call duration timer when browser call is connected
  useEffect(() => {
    if (browserCallState !== 'connected') return;
    const interval = setInterval(() => {
      setCallDurationSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [browserCallState]);

  // Poll live Twilio call status for 2-number bridge
  useEffect(() => {
    if (!isOpen || !callSid) return;
    const terminalStatuses = ['completed', 'failed', 'busy', 'no-answer', 'canceled'];
    if (callStatus && terminalStatuses.includes(callStatus)) return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/twilio/call?callSid=${encodeURIComponent(callSid)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.status) setCallStatus(data.status);
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [isOpen, callSid, callStatus]);

  // Poll live WhatsApp Business call status, recording & transcript
  useEffect(() => {
    if (!isOpen || !waCallSid) return;
    const terminalStatuses = ['completed', 'failed', 'busy', 'no-answer', 'canceled'];
    if (waCallStatus && terminalStatuses.includes(waCallStatus)) return;

    const timer = setInterval(async () => {
      try {
        const [statusRes, transcriptRes] = await Promise.all([
          fetch(`/api/twilio/whatsapp-call?callSid=${encodeURIComponent(waCallSid)}`),
          fetch(`/api/twilio/whatsapp-transcript?callSid=${encodeURIComponent(waCallSid)}`),
        ]);

        if (statusRes.ok) {
          const sData = await statusRes.json();
          if (sData.status) setWaCallStatus(sData.status);
          if (sData.recordingUrl) setWaRecordingUrl(sData.recordingUrl);
        }
        if (transcriptRes.ok) {
          const tData = await transcriptRes.json();
          if (tData.transcript) setWaTranscript(tData.transcript);
          if (tData.recordingUrl) setWaRecordingUrl(tData.recordingUrl);
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [isOpen, waCallSid, waCallStatus]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cleanupBrowserDevice();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, cleanupBrowserDevice]);

  if (!isOpen || !lead) return null;

  const handleCopy = async (value: string, field: 'email' | 'phone') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  /**
   * Browser-to-Phone Call via @twilio/voice-sdk (uses computer mic & speaker)
   */
  const handleBrowserCall = async () => {
    setBrowserError(null);
    setMissingEnvVars([]);

    const cleanedTarget = toNumber.trim();
    if (!cleanedTarget) {
      setBrowserError('Please enter a client phone number.');
      return;
    }

    setBrowserCallState('connecting');
    setCallDurationSec(0);
    setIsMuted(false);

    try {
      const tokenRes = await fetch('/api/twilio/token');
      const tokenData = await tokenRes.json();

      if (!tokenRes.ok) {
        if (Array.isArray(tokenData.missingVars)) {
          setMissingEnvVars(tokenData.missingVars);
        }
        setBrowserError(tokenData.error || 'Unable to initialize browser voice token.');
        setBrowserCallState('idle');
        return;
      }

      if (deviceRef.current) {
        deviceRef.current.destroy();
      }

      const device = new Device(tokenData.token, {
        logLevel: 1,
      });
      deviceRef.current = device;

      device.on('error', (err) => {
        setBrowserError(err?.message || 'Twilio browser audio error.');
        setBrowserCallState('idle');
      });

      const call = await device.connect({
        params: {
          To: cleanedTarget,
        },
      });
      activeCallRef.current = call;

      call.on('ringing', () => {
        setBrowserCallState('ringing');
      });

      call.on('accept', () => {
        setBrowserCallState('connected');
      });

      call.on('disconnect', () => {
        activeCallRef.current = null;
        setBrowserCallState('disconnected');
        setIsMuted(false);
      });

      call.on('cancel', () => {
        activeCallRef.current = null;
        setBrowserCallState('idle');
        setIsMuted(false);
      });

      call.on('error', (err) => {
        setBrowserError(err?.message || 'Call connection failed.');
        activeCallRef.current = null;
        setBrowserCallState('idle');
      });
    } catch (err) {
      setBrowserError(
        err instanceof Error ? err.message : 'Failed to start browser audio call.'
      );
      setBrowserCallState('idle');
    }
  };

  const handleToggleMute = () => {
    if (!activeCallRef.current) return;
    const nextMuted = !isMuted;
    activeCallRef.current.mute(nextMuted);
    setIsMuted(nextMuted);
  };

  const handleHangupBrowserCall = () => {
    if (activeCallRef.current) {
      activeCallRef.current.disconnect();
      activeCallRef.current = null;
    }
    setBrowserCallState('disconnected');
    setIsMuted(false);
  };

  /**
   * 2-Number Phone Bridge via Twilio REST API
   */
  const handleTwilioBridgeCall = async () => {
    setCallError(null);
    setCallStatus(null);
    setCallSid(null);

    if (!toNumber.trim()) {
      setCallError('Please enter a client phone number.');
      return;
    }

    if (typeof window !== 'undefined') {
      if (fromNumber.trim()) localStorage.setItem('twilio_from_number', fromNumber.trim());
    }

    setIsCallingTwilio(true);
    try {
      const res = await fetch('/api/twilio/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numberA: showAgentBridge && agentPhone.trim() ? agentPhone.trim() : undefined,
          numberB: toNumber.trim(),
          from: fromNumber.trim() || undefined,
          record: false,
          leadName: lead.customer,
          company: lead.company,
          leadId: lead.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCallError(data.error || 'Failed to place Twilio call.');
        return;
      }
      setCallSid(data.callSid);
      setCallStatus(data.status || 'queued');
    } catch {
      setCallError('Network error while connecting to Twilio.');
    } finally {
      setIsCallingTwilio(false);
    }
  };

  /**
   * WhatsApp Business Calling (Option 2): Step 1 - Request Call Permission
   */
  const handleWaRequestPermission = async () => {
    setWaError(null);
    setWaPermissionStatus(null);
    if (!toNumber.trim()) {
      setWaError('Please enter a client WhatsApp phone number.');
      return;
    }

    setIsSendingWaPermission(true);
    try {
      const res = await fetch('/api/twilio/whatsapp-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_permission',
          to: toNumber.trim(),
          from: waFromNumber.trim() || undefined,
          leadName: lead.customer,
          leadId: lead.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWaError(data.error || 'Failed to send WhatsApp call permission request.');
        return;
      }
      setWaPermissionStatus(`Permission request sent (${data.status || 'queued'})`);
    } catch {
      setWaError('Network error while requesting WhatsApp call permission.');
    } finally {
      setIsSendingWaPermission(false);
    }
  };

  /**
   * WhatsApp Business Calling (Option 2): Step 2 - Start WhatsApp Voice Call + Transcript
   */
  const handleWaStartCall = async () => {
    setWaError(null);
    setWaCallSid(null);
    setWaCallStatus(null);
    setWaTranscript('');
    setWaRecordingUrl(null);
    setWaTranscriptSaved(false);

    if (!toNumber.trim()) {
      setWaError('Please enter a client WhatsApp phone number.');
      return;
    }

    setIsStartingWaCall(true);
    try {
      const res = await fetch('/api/twilio/whatsapp-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start_call',
          to: toNumber.trim(),
          from: waFromNumber.trim() || undefined,
          leadName: lead.customer,
          leadId: lead.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWaError(data.error || 'Failed to initiate WhatsApp Business call.');
        return;
      }
      setWaCallSid(data.callSid);
      setWaCallStatus(data.status || 'queued');
    } catch {
      setWaError('Network error while starting WhatsApp Business call.');
    } finally {
      setIsStartingWaCall(false);
    }
  };

  const handleSaveWaTranscript = async () => {
    if (!waTranscript.trim()) return;
    setIsSavingWaTranscript(true);
    try {
      const existingNotes = (lead.levelData?.level1CallDiscussion || '').trim();
      const waSection = `[WhatsApp Call Transcript]\n${waTranscript.trim()}`;
      const nextDiscussion = existingNotes ? `${existingNotes}\n\n${waSection}` : waSection;

      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          levelData: {
            ...(lead.levelData || {}),
            level1CallDiscussion: nextDiscussion,
          },
        }),
      });
      if (res.ok) {
        setWaTranscriptSaved(true);
        setTimeout(() => setWaTranscriptSaved(false), 3000);
      }
    } catch {
      setWaError('Failed to save transcript to lead notes.');
    } finally {
      setIsSavingWaTranscript(false);
    }
  };

  const gmeetUrl = 'https://meet.google.com/new';
  const teamsTarget = teamsEmail.trim() || lead.email || '';
  const teamsUrl = `https://teams.microsoft.com/l/call/0/0?users=${encodeURIComponent(
    teamsTarget
  )}`;

  const isBrowserCallActive =
    browserCallState === 'connecting' ||
    browserCallState === 'ringing' ||
    browserCallState === 'connected';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => {
        cleanupBrowserDevice();
        onClose();
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200/90 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                selectedPlatform === 'twilio'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                  : selectedPlatform === 'gmeet'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
              }`}
            >
              {selectedPlatform === 'gmeet' ? (
                <Video className="w-4 h-4" />
              ) : (
                <PhoneCall className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">
                Connect Call with Client
              </h3>
              <p className="text-[11px] text-slate-300">
                Browser Voice, Phone Bridge, Google Meet, or Teams
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              cleanupBrowserDevice();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Client Details Card */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-orange-100 text-orange-700 font-bold text-sm flex items-center justify-center shrink-0">
                  {lead.customer?.charAt(0) || <User className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {lead.customer}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1 truncate">
                    <Building className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{lead.company || 'N/A'}</span>
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-slate-200 text-slate-700 shrink-0">
                Level {lead.workflowLevel || 1}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5 pt-2 border-t border-slate-200/70 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-700 min-w-0">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate font-medium">{lead.email || 'No email'}</span>
                </div>
                {lead.email && (
                  <button
                    type="button"
                    onClick={() => handleCopy(lead.email, 'email')}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                    title="Copy email"
                  >
                    {copiedField === 'email' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-700 min-w-0">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate font-medium">{lead.phone || 'No phone number'}</span>
                </div>
                {lead.phone && (
                  <button
                    type="button"
                    onClick={() => handleCopy(lead.phone || '', 'phone')}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                    title="Copy phone"
                  >
                    {copiedField === 'phone' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Platform Tabs */}
          <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => setSelectedPlatform('twilio')}
              className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                selectedPlatform === 'twilio'
                  ? 'bg-white text-rose-700 shadow-xs border border-rose-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Phone className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Twilio</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedPlatform('whatsapp')}
              className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                selectedPlatform === 'whatsapp'
                  ? 'bg-white text-emerald-700 shadow-xs border border-emerald-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedPlatform('gmeet')}
              className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                selectedPlatform === 'gmeet'
                  ? 'bg-white text-teal-700 shadow-xs border border-teal-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Meet</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedPlatform('teams')}
              className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                selectedPlatform === 'teams'
                  ? 'bg-white text-indigo-700 shadow-xs border border-indigo-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Teams</span>
            </button>
          </div>

          {/* Selected Platform Action Box */}
          {selectedPlatform === 'twilio' ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-3">
              {/* Sub-mode Toggle: Twilio API Call (Default) vs Browser Mic */}
              <div className="grid grid-cols-2 gap-1 bg-rose-100/70 p-1 rounded-lg border border-rose-200/80">
                <button
                  type="button"
                  onClick={() => setTwilioMode('bridge')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    twilioMode === 'bridge'
                      ? 'bg-white text-rose-800 shadow-2xs'
                      : 'text-rose-700/80 hover:text-rose-950'
                  }`}
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Twilio API Call</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTwilioMode('browser')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    twilioMode === 'browser'
                      ? 'bg-white text-rose-800 shadow-2xs'
                      : 'text-rose-700/80 hover:text-rose-950'
                  }`}
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>Browser Mic &amp; Speaker</span>
                </button>
              </div>

              {twilioMode === 'browser' ? (
                <div className="space-y-3">
                  <p className="text-[11px] text-rose-900/80 leading-relaxed">
                    Dial <strong>{lead.customer}</strong> directly from your browser and talk using your computer&apos;s microphone and speakers.
                  </p>

                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Client Phone Number (To) *
                    </label>
                    <input
                      type="tel"
                      value={toNumber}
                      disabled={isBrowserCallActive}
                      onChange={(e) => setToNumber(e.target.value)}
                      placeholder="+91 9600142372"
                      className="w-full bg-white border border-rose-200 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-400 disabled:bg-slate-100"
                    />
                  </div>

                  {browserError && (
                    <div className="p-2.5 bg-rose-100 border border-rose-300 text-rose-950 rounded-lg text-[11px] space-y-1.5">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{browserError}</span>
                      </div>
                      {missingEnvVars.length > 0 && (
                        <div className="pl-6 text-[10px] text-rose-800 space-y-1">
                          <div>
                            Set <code className="bg-white/70 px-1 rounded">{missingEnvVars.join(', ')}</code> in <code className="bg-white/70 px-1 rounded">.env.local</code> and point your Twilio TwiML App Voice URL to <code className="bg-white/70 px-1 rounded">/api/twilio/voice</code>.
                          </div>
                          <button
                            type="button"
                            onClick={() => setTwilioMode('bridge')}
                            className="underline font-bold text-rose-900 cursor-pointer"
                          >
                            Use 2-Number Phone Bridge instead →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {browserCallState !== 'idle' && (
                    <div className="p-2.5 bg-slate-900 text-white rounded-lg text-xs flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            browserCallState === 'connected'
                              ? 'bg-emerald-400 animate-pulse'
                              : browserCallState === 'disconnected'
                              ? 'bg-slate-400'
                              : 'bg-amber-400 animate-ping'
                          }`}
                        />
                        <span className="font-bold capitalize">
                          {browserCallState === 'connected'
                            ? 'Live Call Connected'
                            : browserCallState === 'ringing'
                            ? 'Ringing Client...'
                            : browserCallState === 'connecting'
                            ? 'Connecting Audio...'
                            : 'Call Ended'}
                        </span>
                      </div>
                      {browserCallState === 'connected' && (
                        <span className="font-mono text-emerald-300 font-bold">
                          {formatDuration(callDurationSec)}
                        </span>
                      )}
                    </div>
                  )}

                  {isBrowserCallActive ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          isMuted
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        <span>{isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleHangupBrowserCall}
                        className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                      >
                        <PhoneOff className="w-4 h-4" />
                        <span>End Call</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={handleBrowserCall}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <Mic className="w-4 h-4" />
                        <span>Start Browser Voice Call</span>
                      </button>

                      {toNumber.trim() && (
                        <a
                          href={`tel:${toNumber.replace(/[\s\-()]/g, '')}`}
                          className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold shadow-2xs transition-all"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Call Directly via Device Dialer ({toNumber.trim()})</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 bg-white rounded-xl p-3.5 border border-slate-200/90">
                  <div className="text-sm font-semibold text-slate-700">
                    Set up call
                  </div>

                  {/* To */}
                  <div className="space-y-1">
                    <label
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                      title="Destination phone number in E.164 format (e.g. +919600142372)"
                    >
                      <span>To</span>
                      <Info className="w-3.5 h-3.5 text-blue-600" />
                    </label>
                    <input
                      type="tel"
                      list="twilio-to-options"
                      value={toNumber}
                      onChange={(e) => setToNumber(e.target.value)}
                      placeholder="+919600142372"
                      className="w-full bg-white border border-blue-500 rounded-lg px-3 py-2 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <datalist id="twilio-to-options">
                      {lead.phone && <option value={lead.phone} />}
                      <option value="+919600142372" />
                    </datalist>
                  </div>

                  {/* From */}
                  <div className="space-y-1">
                    <label
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                      title="Twilio Caller ID number"
                    >
                      <span>From</span>
                      <Info className="w-3.5 h-3.5 text-blue-600" />
                    </label>
                    <input
                      type="tel"
                      value={fromNumber}
                      onChange={(e) => setFromNumber(e.target.value)}
                      placeholder="+17372508034"
                      className="w-full bg-slate-100 border border-slate-200/80 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>

                  {/* Optional Agent Phone Bridge Toggle */}
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAgentBridge((prev) => {
                          const next = !prev;
                          if (!next) {
                            setAgentPhone('');
                            if (typeof window !== 'undefined') {
                              localStorage.removeItem('twilio_agent_phone');
                            }
                          }
                          return next;
                        });
                      }}
                      className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                    >
                      {showAgentBridge ? '− Hide Agent Bridge Number' : '+ Add Agent Phone to Bridge Live (Optional)'}
                    </button>
                    {showAgentBridge && (
                      <div className="mt-1.5">
                        <input
                          type="tel"
                          value={agentPhone}
                          onChange={(e) => setAgentPhone(e.target.value)}
                          placeholder="+91 9876543210 (calls your phone first, then bridges)"
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                    )}
                  </div>

                  {callError && (
                    <div className="p-2.5 bg-rose-100 border border-rose-300 text-rose-900 rounded-lg text-[11px] flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{callError}</span>
                    </div>
                  )}

                  {callSid && (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-[11px] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Call Status: <strong className="uppercase">{callStatus || 'queued'}</strong></span>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-700 truncate max-w-[130px]">
                        {callSid}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleTwilioBridgeCall}
                    disabled={isCallingTwilio}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                  >
                    {isCallingTwilio ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Initiating Twilio Call...</span>
                      </>
                    ) : (
                      <>
                        <PhoneCall className="w-4 h-4" />
                        <span>Click to Call via Twilio</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ) : selectedPlatform === 'whatsapp' ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>WhatsApp Business Calling</span>
                </div>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  API + Transcript
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Client WhatsApp (To) *
                  </label>
                  <input
                    type="tel"
                    value={toNumber}
                    onChange={(e) => setToNumber(e.target.value)}
                    placeholder="+919600142372"
                    className="w-full bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    WABA Sender (From)
                  </label>
                  <input
                    type="tel"
                    value={waFromNumber}
                    onChange={(e) => setWaFromNumber(e.target.value)}
                    placeholder="+17372508034"
                    className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                  />
                </div>
              </div>

              {waError && (
                <div className="p-2.5 bg-rose-100 border border-rose-300 text-rose-900 rounded-lg text-[11px] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{waError}</span>
                </div>
              )}

              {waPermissionStatus && (
                <div className="p-2 bg-emerald-100/80 border border-emerald-300 text-emerald-900 rounded-lg text-[11px] flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{waPermissionStatus}</span>
                </div>
              )}

              {waCallSid && (
                <div className="p-2.5 bg-white border border-emerald-200 text-emerald-900 rounded-lg text-[11px] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>WhatsApp Call: <strong className="uppercase">{waCallStatus || 'queued'}</strong></span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-700 truncate max-w-[120px]">
                    {waCallSid}
                  </span>
                </div>
              )}

              {/* Step 1 & Step 2 Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleWaRequestPermission}
                  disabled={isSendingWaPermission}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 bg-white hover:bg-emerald-50 disabled:opacity-60 text-emerald-800 border border-emerald-300 rounded-xl text-[11px] font-bold transition-all cursor-pointer"
                >
                  {isSendingWaPermission ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>1. Request Permission</span>
                </button>

                <button
                  type="button"
                  onClick={handleWaStartCall}
                  disabled={isStartingWaCall}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-[11px] font-bold shadow-sm transition-all cursor-pointer"
                >
                  {isStartingWaCall ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <PhoneCall className="w-3.5 h-3.5" />
                  )}
                  <span>2. Start WA Voice Call</span>
                </button>
              </div>

              {/* Live / Post-Call Transcript & Recording Box */}
              {(waTranscript || waRecordingUrl || waCallSid) && (
                <div className="bg-white rounded-lg border border-emerald-200 p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    <span className="flex items-center gap-1">
                      <FileText className="w-3 h-3 text-emerald-600" />
                      <span>WhatsApp Call Transcript</span>
                    </span>
                    {waRecordingUrl && (
                      <a
                        href={waRecordingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 hover:underline flex items-center gap-0.5 normal-case"
                      >
                        <span>Recording</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200/80 rounded p-2 max-h-24 overflow-y-auto whitespace-pre-wrap">
                    {waTranscript || 'Waiting for live speech transcript from /api/twilio/whatsapp-transcript (requires PUBLIC_BASE_URL + approved WABA)...'}
                  </div>
                  {waTranscript && (
                    <button
                      type="button"
                      onClick={handleSaveWaTranscript}
                      disabled={isSavingWaTranscript}
                      className="w-full py-1.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      {waTranscriptSaved
                        ? '✓ Saved to Lead Call Discussion'
                        : isSavingWaTranscript
                        ? 'Saving Transcript...'
                        : 'Save Transcript to Lead Notes'}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : selectedPlatform === 'gmeet' ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-emerald-600" />
                  <span>Google Meet Instant Call</span>
                </div>
                <p className="text-[11px] text-emerald-800/80 leading-relaxed">
                  Launch a Google Meet room and invite{' '}
                  <strong>{lead.customer}</strong> ({lead.email}).
                </p>
              </div>
              <a
                href={gmeetUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all active:scale-[0.98]"
              >
                <Video className="w-4 h-4" />
                <span>Call via Google Meet</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            </div>
          ) : (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                  <PhoneCall className="w-4 h-4 text-indigo-600" />
                  <span>Microsoft Teams Direct Call</span>
                </div>
                <p className="text-[11px] text-indigo-800/80 leading-relaxed">
                  Connect directly with <strong>{lead.customer}</strong> on Microsoft Teams using their client email ID.
                </p>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-indigo-900/70 block mb-1">
                  Client Email ID *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-indigo-400 absolute left-2.5 top-2.5" />
                  <input
                    type="email"
                    value={teamsEmail}
                    onChange={(e) => setTeamsEmail(e.target.value)}
                    placeholder="client@company.com"
                    className="w-full bg-white border border-indigo-200 rounded-lg pl-8 pr-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  />
                </div>
              </div>

              <a
                href={teamsTarget ? teamsUrl : '#'}
                target={teamsTarget ? '_blank' : undefined}
                rel={teamsTarget ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (!teamsTarget) {
                    e.preventDefault();
                    return;
                  }
                  onClose();
                }}
                aria-disabled={!teamsTarget}
                className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold shadow-sm transition-all ${
                  teamsTarget
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white active:scale-[0.98]'
                    : 'bg-indigo-300 text-white cursor-not-allowed'
                }`}
              >
                <PhoneCall className="w-4 h-4" />
                <span>Call on Microsoft Teams</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
