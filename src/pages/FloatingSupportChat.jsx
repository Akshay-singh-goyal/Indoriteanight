import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  TextField,
  Button,
  Stack,
  Alert,
  CircularProgress,
  Fade,
  Badge,
  Tooltip,
  Collapse,
} from '@mui/material';
import {
  MessageCircle,
  X,
  Send,
  RotateCcw,
  Headphones,
  Copy,
  Check,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  HelpCircle,
  Search,
} from 'lucide-react';
import * as apiService from '../services/api';

const TICKET_STORAGE_KEY = 'active_support_ticket_id';
const CUSTOMER_PROFILE_STORAGE_KEY = 'ck_customer_profile_v1';

const THEME = {
  canvas: '#F7F7F5',
  surface: '#FFFFFF',
  surfaceMuted: '#FAFAF8',
  ink: '#18181B',
  inkMuted: '#52525B',
  inkSubtle: '#71717A',
  border: '#E4E4E0',
  borderStrong: '#D4D4CE',
  accent: '#9A3412',
  accentHover: '#7C2D12',
  accentSoft: '#FFF7ED',
  accentText: '#FED7AA',
};

const DEFAULT_WELCOME_TEXT =
  'Namaste! Indori Tea Night Support me aapka swagat hai. Order tracking, UPI payment verification, ya menu ke kisi bhi sawal ke liye hume message karein.';

const QUICK_PROMPTS = [
  'Order kab tak deliver hoga?',
  'UPI payment verify karwana hai',
  'Order mein kuch items add karne hain',
];

const FAQ_ITEMS = [
  {
    id: 'delivery-time',
    question: 'Order delivery mein kitna time lagta hai?',
    answer:
      'Usually 25–35 minutes lagte hain. Peak night hours me thoda extra time lag sakta hai — aap Track Order section me live ETA dekh sakte hain.',
    chatPrompt: 'Mera order kab tak deliver hoga?',
  },
  {
    id: 'upi-verify',
    question: 'UPI payment karne ke baad verify kaise hota hai?',
    answer:
      'UPI payment complete karke UTR / Transaction Reference submit karein. Kitchen team 1–2 minute me verify karke aapka order accept kar leti hai.',
    chatPrompt: 'Maine UPI payment kar diya hai, kripya verify karein.',
  },
  {
    id: 'cancel-modify',
    question: 'Order place karne ke baad cancel ya items add kar sakte hain?',
    answer:
      'Haan! Jab tak kitchen me khana banana shuru nahi hua hai (New, Scheduled ya Accepted stage par), aap apne Order Card se items add ya order cancel kar sakte hain.',
    chatPrompt: 'Mujhe apne active order ko modify ya cancel karna hai.',
  },
  {
    id: 'kitchen-timings',
    question: 'Kitchen closed hone par order kaise karein?',
    answer:
      'Agar kitchen abhi closed ya temporarily paused hai, toh aap apni pasand ke future slot ke liye Schedule Order place kar sakte hain.',
    chatPrompt: 'Kitchen timings aur scheduled order ke baare me jaankari chahiye.',
  },
  {
    id: 'cod-available',
    question: 'Kya Cash on Delivery (COD) available hai?',
    answer:
      'Haan, checkout par COD option available hai. Agar aapne UPI select kiya hai aur payment pending hai, toh aap Track Order card se bhi COD par switch kar sakte hain.',
    chatPrompt: 'Kya main apna payment method COD par switch kar sakta hoon?',
  },
  {
    id: 'refund-issue',
    question: 'Galat ya missing item / refund ke liye kya karein?',
    answer:
      'Apne Order ID (jaise CK-1042) ke saath yahan Live Chat start karein — hamari team turant replacement ya refund process check karegi.',
    chatPrompt: 'Mere order me item issue hai, kripya help karein.',
  },
];

function resolveApiBaseUrl(explicitUrl) {
  const fromApiModule =
    apiService?.API_BASE || apiService?.default?.defaults?.baseURL;
  const fromEnv =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
      ? import.meta.env.VITE_API_URL
      : '';

  const raw = explicitUrl || fromApiModule || fromEnv;
  if (raw) {
    const cleaned = String(raw).trim().replace(/\/+$/, '');
    return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:5000/api';
    }
  }
  return 'https://indoriteanight-backend-1.onrender.com/api';
}

function loadPrefilledProfile() {
  try {
    const saved = localStorage.getItem(CUSTOMER_PROFILE_STORAGE_KEY);
    if (!saved) return { customerName: '', phone: '' };
    const parsed = JSON.parse(saved);
    return {
      customerName: parsed.name || '',
      phone: parsed.phone || '',
    };
  } catch {
    return { customerName: '', phone: '' };
  }
}

function normalizeTicketPayload(data) {
  if (!data) return null;
  if (data.ticket && typeof data.ticket === 'object') {
    return {
      ...data.ticket,
      messages: Array.isArray(data.ticket.messages) ? data.ticket.messages : [],
    };
  }
  if (data.ticketId && Array.isArray(data.messages)) {
    return {
      ...data,
      messages: data.messages,
    };
  }
  return null;
}

function appendUniqueMessage(existingList, newMsg) {
  if (!newMsg) return existingList;
  const list = Array.isArray(existingList) ? existingList : [];
  const msgId = newMsg._id || newMsg.id;
  if (msgId && list.some((m) => (m._id || m.id) === msgId)) {
    return list;
  }
  if (
    list.some(
      (m) =>
        m.text === newMsg.text &&
        m.senderType === newMsg.senderType &&
        m.createdAt &&
        newMsg.createdAt &&
        Math.abs(new Date(m.createdAt).getTime() - new Date(newMsg.createdAt).getTime()) < 2000
    )
  ) {
    return list;
  }
  return [...list, newMsg];
}

function formatMsgTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function FloatingSupportChat({
  apiBaseUrl,
  socket: externalSocket,
  brandName = 'Chai Tapri Help',
  bottomOffset,
  defaultOrderId = '',
}) {
  const baseUrl = resolveApiBaseUrl(apiBaseUrl);
  const activeSocket = externalSocket || apiService.socket;
  const connectSocketFn = apiService.connectSocket;

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'faq'
  const [expandedFaqId, setExpandedFaqId] = useState(FAQ_ITEMS[0].id);
  const [faqQuery, setFaqQuery] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [copiedId, setCopiedId] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [ticket, setTicket] = useState(() => {
    try {
      const savedId = localStorage.getItem(TICKET_STORAGE_KEY);
      return savedId ? { ticketId: savedId, messages: [] } : null;
    } catch {
      return null;
    }
  });

  const [form, setForm] = useState(() => {
    const prefill = loadPrefilledProfile();
    return {
      customerName: prefill.customerName,
      phone: prefill.phone,
      trackingId: defaultOrderId || '',
      message: '',
    };
  });

  const [replyText, setReplyText] = useState('');
  const [startingChat, setStartingChat] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [fetchingTicket, setFetchingTicket] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef(null);
  const isOpenRef = useRef(isOpen);
  const copyTimerRef = useRef(null);
  const resetTimerRef = useRef(null);
  const currentTicketId = ticket?.ticketId || '';

  useEffect(() => {
    if (defaultOrderId && !form.trackingId) {
      setForm((prev) => ({ ...prev, trackingId: defaultOrderId }));
    }
  }, [defaultOrderId, form.trackingId]);

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      setUnreadCount(0);
    } else {
      setConfirmReset(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const fetchTicketById = useCallback(
    async (ticketId, silent = false) => {
      if (!ticketId) return;
      if (!silent) setFetchingTicket(true);
      setError('');
      try {
        const res = await fetch(`${baseUrl}/support/tickets/${encodeURIComponent(ticketId)}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          if (res.status === 404) {
            try {
              localStorage.removeItem(TICKET_STORAGE_KEY);
            } catch {
              // ignore storage error
            }
            setTicket(null);
          }
          return;
        }
        const normalized = normalizeTicketPayload(data);
        if (normalized) {
          setTicket(normalized);
        }
      } catch {
        // silent retry on next poll/open
      } finally {
        if (!silent) setFetchingTicket(false);
      }
    },
    [baseUrl]
  );

  useEffect(() => {
    if (isOpen && currentTicketId) {
      fetchTicketById(currentTicketId, false);
    }
  }, [isOpen, currentTicketId, fetchTicketById]);

  useEffect(() => {
    if (!currentTicketId) return;

    if (activeSocket) {
      try {
        connectSocketFn?.();
      } catch {
        // ignore connect helper error
      }
    }

    const joinTicketRoom = () => {
      if (!activeSocket) return;
      try {
        if (activeSocket.connected) {
          activeSocket.emit('support:join_ticket', { ticketId: currentTicketId });
          activeSocket.emit('join_ticket', currentTicketId);
        }
      } catch {
        // ignore socket emit error
      }
    };

    joinTicketRoom();
    activeSocket?.on('connect', joinTicketRoom);

    const handleUpdate = (payload) => {
      if (!payload) return;
      const incomingTicket = normalizeTicketPayload(payload);
      const incomingId =
        incomingTicket?.ticketId || payload?.ticketId || payload?.ticket?.ticketId || '';

      if (!incomingId || incomingId !== currentTicketId) return;

      if (payload?.message && !isOpenRef.current && payload.message.senderType !== 'user') {
        setUnreadCount((c) => c + 1);
      }

      if (incomingTicket && incomingTicket.messages.length > 0) {
        setTicket((prev) => ({
          ...(prev || {}),
          ...incomingTicket,
          messages: incomingTicket.messages,
        }));
      } else if (payload?.message) {
        setTicket((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            ...(payload.ticketMeta || {}),
            assignedAgent: payload.assignedAgent || prev.assignedAgent,
            status: payload.status || prev.status,
            messages: appendUniqueMessage(prev.messages, payload.message),
          };
        });
      } else if (payload?.assignedAgent || payload?.status) {
        setTicket((prev) =>
          prev
            ? {
                ...prev,
                assignedAgent: payload.assignedAgent || prev.assignedAgent,
                status: payload.status || prev.status,
              }
            : prev
        );
      }
    };

    activeSocket?.on('support:new_message', handleUpdate);
    activeSocket?.on('support:agent_assigned', handleUpdate);
    activeSocket?.on('support:ticket_updated', handleUpdate);

    const pollTimer = setInterval(() => {
      if (isOpenRef.current && document.visibilityState === 'visible') {
        fetchTicketById(currentTicketId, true);
      }
    }, 6000);

    return () => {
      clearInterval(pollTimer);
      activeSocket?.off('connect', joinTicketRoom);
      activeSocket?.off('support:new_message', handleUpdate);
      activeSocket?.off('support:agent_assigned', handleUpdate);
      activeSocket?.off('support:ticket_updated', handleUpdate);
    };
  }, [activeSocket, connectSocketFn, currentTicketId, fetchTicketById]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'chat') return;
    const rafId = requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(rafId);
  }, [ticket?.messages?.length, isOpen, activeTab]);

  const startChat = async (e) => {
    e.preventDefault();
    const cleanPhoneDigits = String(form.phone || '').replace(/\D/g, '');
    const initialMsg = form.message.trim() || 'Namaste! Mujhe apne order ke baare me help chahiye.';

    if (!form.customerName.trim() || !form.phone.trim()) {
      setError('Naam aur mobile number zaroori hai.');
      return;
    }
    if (cleanPhoneDigits.length < 10) {
      setError('Valid 10-digit mobile number daalein.');
      return;
    }

    setError('');
    setStartingChat(true);
    try {
      const res = await fetch(`${baseUrl}/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: form.customerName.trim(),
          phone: form.phone.trim(),
          trackingId: form.trackingId.trim(),
          message: initialMsg,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Chat start nahi ho paya.');
      }

      const createdTicket = normalizeTicketPayload(data) || {
        ticketId: data.ticketId || `TKT-${Date.now()}`,
        customerName: form.customerName.trim(),
        phone: form.phone.trim(),
        trackingId: form.trackingId.trim(),
        status: 'Open',
        messages: [
          {
            _id: `local-${Date.now()}`,
            senderType: 'user',
            senderName: form.customerName.trim(),
            text: initialMsg,
            createdAt: new Date().toISOString(),
          },
        ],
      };

      setTicket(createdTicket);
      setActiveTab('chat');
      try {
        localStorage.setItem(TICKET_STORAGE_KEY, createdTicket.ticketId);
      } catch {
        // ignore storage error
      }
      setForm((prev) => ({ ...prev, message: '' }));
    } catch (err) {
      setError(err.message || 'Chat start karne mein dikkat aayi.');
    } finally {
      setStartingChat(false);
    }
  };

  const sendMessageText = async (textToSend) => {
    const cleanText = String(textToSend || '').trim();
    if (!cleanText || !currentTicketId || sendingReply) return;

    setError('');
    setSendingReply(true);
    try {
      const res = await fetch(
        `${baseUrl}/support/tickets/${encodeURIComponent(currentTicketId)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderType: 'user',
            senderName: ticket?.customerName || form.customerName || 'Customer',
            text: cleanText,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Message send nahi ho paya.');
      }

      const updated = normalizeTicketPayload(data);
      if (updated) {
        setTicket(updated);
      } else {
        setTicket((prev) => ({
          ...(prev || {}),
          messages: appendUniqueMessage(prev?.messages, {
            _id: `msg-${Date.now()}`,
            senderType: 'user',
            senderName: ticket?.customerName || form.customerName || 'Customer',
            text: cleanText,
            createdAt: new Date().toISOString(),
          }),
        }));
      }
      setReplyText('');
    } catch (err) {
      setError(err.message || 'Message send nahi ho paya.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleReplySubmit = (e) => {
    e.preventDefault();
    sendMessageText(replyText);
  };

  const resetChat = () => {
    try {
      localStorage.removeItem(TICKET_STORAGE_KEY);
    } catch {
      // ignore storage error
    }
    setTicket(null);
    setConfirmReset(false);
    setUnreadCount(0);
    setError('');
    setReplyText('');
    setActiveTab('chat');
    setForm((prev) => ({ ...prev, message: '' }));
  };

  const handleResetTrigger = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    resetChat();
  };

  const handleCopyTicketId = async () => {
    if (!currentTicketId) return;
    try {
      await navigator.clipboard?.writeText(currentTicketId);
      setCopiedId(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard fallback error
    }
  };

  const handleAskFromFaq = (promptText) => {
    setActiveTab('chat');
    if (currentTicketId) {
      setReplyText(promptText);
    } else {
      setForm((prev) => ({ ...prev, message: promptText }));
    }
  };

  const hasActiveTicket = Boolean(currentTicketId);
  const rawMessages = Array.isArray(ticket?.messages) ? ticket.messages : [];

  // Default support welcome bubble at top of active ticket thread
  const displayedMessages = useMemo(() => {
    if (!hasActiveTicket) return [];
    const hasAgentOrWelcome = rawMessages.some(
      (m) =>
        m?.senderType === 'agent' ||
        String(m?.text || '')
          .toLowerCase()
          .includes('swagat')
    );
    if (hasAgentOrWelcome) return rawMessages;

    const welcomeBubble = {
      _id: `default-welcome-${currentTicketId}`,
      senderType: 'agent',
      senderName: 'Support Team',
      text: `Namaste${
        ticket?.customerName ? ` ${ticket.customerName}` : ''
      }! Aapka support ticket (${currentTicketId}) receive ho gaya hai. Hamari kitchen team jald hi yahan reply karegi.`,
      createdAt: ticket?.createdAt || rawMessages[0]?.createdAt || '',
    };
    return [welcomeBubble, ...rawMessages];
  }, [hasActiveTicket, rawMessages, currentTicketId, ticket?.customerName, ticket?.createdAt]);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const ticketStatusLower = String(ticket?.status || 'Open').trim().toLowerCase();
  const isTicketClosed = ['resolved', 'closed'].includes(ticketStatusLower);

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: THEME.surface,
      borderRadius: 1.75,
      fontSize: { xs: '16px', sm: '0.84rem' },
      color: THEME.ink,
      transition: 'border-color 150ms ease',
      '& fieldset': { borderColor: THEME.border },
      '&:hover fieldset': { borderColor: THEME.borderStrong },
      '&.Mui-focused fieldset': { borderColor: THEME.accent, borderWidth: '1.5px' },
    },
    '& .MuiInputLabel-root': {
      fontSize: { xs: '0.84rem', sm: '0.8rem' },
      color: THEME.inkSubtle,
      '&.Mui-focused': { color: THEME.accent },
    },
  };

  return (
    <Box
      sx={{
        position: 'fixed',
        bottom:
          bottomOffset !== undefined
            ? bottomOffset
            : {
                xs: 'calc(10px + env(safe-area-inset-bottom, 0px))',
                sm: 16,
              },
        right: { xs: 12, sm: 20 },
        left: { xs: 12, sm: 'auto' },
        zIndex: 1250,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        pointerEvents: 'none',
      }}
    >
      <Fade in={isOpen} unmountOnExit timeout={180}>
        <Paper
          elevation={0}
          sx={{
            pointerEvents: 'auto',
            width: { xs: '100%', sm: 386, md: 400 },
            maxWidth: '100%',
            // Auto height on Form/FAQ eliminates extra bottom whitespace; fixed clean height only for live chat thread
            height:
              hasActiveTicket && activeTab === 'chat'
                ? { xs: 'min(70dvh, 470px)', sm: 'min(74dvh, 510px)' }
                : 'auto',
            maxHeight: { xs: 'min(80dvh, 560px)', sm: 'min(82dvh, 580px)' },
            mb: 1,
            borderRadius: 2.75,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            bgcolor: THEME.canvas,
            color: THEME.ink,
            border: `1px solid ${THEME.border}`,
            boxShadow: '0 22px 48px -12px rgba(24, 24, 27, 0.24)',
          }}
        >
          {/* Crisp Architectural Header */}
          <Box
            sx={{
              px: 2,
              py: 1.35,
              bgcolor: THEME.ink,
              color: THEME.surface,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1.5,
              flexShrink: 0,
            }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: 1.75,
                  bgcolor: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: THEME.accentText,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Headphones size={17} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="subtitle2"
                  sx={{
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    letterSpacing: '-0.01em',
                    color: THEME.surface,
                  }}
                  noWrap
                >
                  {brandName}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: 'rgba(255, 255, 255, 0.68)',
                    display: 'block',
                    fontSize: '0.71rem',
                  }}
                  noWrap
                >
                  {hasActiveTicket
                    ? ticket?.assignedAgent?.name
                      ? `Assigned to ${ticket.assignedAgent.name}`
                      : 'Support queue active'
                    : 'Direct kitchen help & instant FAQs'}
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
              {hasActiveTicket && (
                <Button
                  size="small"
                  onClick={handleResetTrigger}
                  startIcon={<RotateCcw size={12} />}
                  sx={{
                    minWidth: 'auto',
                    px: 1,
                    py: 0.4,
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    textTransform: 'none',
                    whiteSpace: 'nowrap',
                    color: confirmReset ? '#FCA5A5' : 'rgba(255, 255, 255, 0.85)',
                    bgcolor: confirmReset
                      ? 'rgba(239, 68, 68, 0.16)'
                      : 'rgba(255, 255, 255, 0.08)',
                    borderRadius: 1.5,
                    '&:hover': {
                      bgcolor: confirmReset
                        ? 'rgba(239, 68, 68, 0.25)'
                        : 'rgba(255, 255, 255, 0.16)',
                    },
                  }}
                >
                  {confirmReset ? 'Reset?' : 'New'}
                </Button>
              )}
              <IconButton
                size="small"
                onClick={() => setIsOpen(false)}
                aria-label="Close Support Chat"
                sx={{
                  color: 'rgba(255, 255, 255, 0.72)',
                  borderRadius: 1.5,
                  '&:hover': {
                    color: THEME.surface,
                    bgcolor: 'rgba(255, 255, 255, 0.08)',
                  },
                }}
              >
                <X size={17} />
              </IconButton>
            </Stack>
          </Box>

          {/* Clean 2-Tab Bar: Live Chat | FAQs */}
          <Box
            role="tablist"
            sx={{
              px: 1.5,
              py: 0.75,
              bgcolor: THEME.surface,
              borderBottom: `1px solid ${THEME.border}`,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 0.75,
              flexShrink: 0,
            }}
          >
            <Box
              component="button"
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
              sx={{
                py: 0.7,
                px: 1.25,
                borderRadius: 1.5,
                border: `1px solid ${activeTab === 'chat' ? THEME.borderStrong : 'transparent'}`,
                bgcolor: activeTab === 'chat' ? THEME.canvas : 'transparent',
                color: activeTab === 'chat' ? THEME.ink : THEME.inkSubtle,
                fontSize: '0.78rem',
                fontWeight: activeTab === 'chat' ? 700 : 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.75,
                whiteSpace: 'nowrap',
                transition: 'background-color 140ms ease, color 140ms ease',
              }}
            >
              <MessageCircle size={14} />
              <span>{hasActiveTicket ? 'Active Chat' : 'Live Chat'}</span>
            </Box>

            <Box
              component="button"
              type="button"
              role="tab"
              aria-selected={activeTab === 'faq'}
              onClick={() => setActiveTab('faq')}
              sx={{
                py: 0.7,
                px: 1.25,
                borderRadius: 1.5,
                border: `1px solid ${activeTab === 'faq' ? THEME.borderStrong : 'transparent'}`,
                bgcolor: activeTab === 'faq' ? THEME.canvas : 'transparent',
                color: activeTab === 'faq' ? THEME.ink : THEME.inkSubtle,
                fontSize: '0.78rem',
                fontWeight: activeTab === 'faq' ? 700 : 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.75,
                whiteSpace: 'nowrap',
                transition: 'background-color 140ms ease, color 140ms ease',
              }}
            >
              <HelpCircle size={14} />
              <span>FAQs</span>
            </Box>
          </Box>

          {/* Unboxed Ticket Metadata Strip */}
          {activeTab === 'chat' && hasActiveTicket && (
            <Box
              sx={{
                px: 2,
                py: 0.8,
                bgcolor: THEME.surfaceMuted,
                borderBottom: `1px solid ${THEME.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                flexShrink: 0,
              }}
            >
              <Stack
                direction="row"
                spacing={0.75}
                alignItems="center"
                sx={{ minWidth: 0, fontSize: '0.73rem', color: THEME.inkMuted }}
              >
                <Tooltip title={copiedId ? 'Copied' : 'Copy Ticket ID'}>
                  <Box
                    component="button"
                    type="button"
                    onClick={handleCopyTicketId}
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.5,
                      p: 0,
                      border: 'none',
                      bgcolor: 'transparent',
                      cursor: 'pointer',
                      fontFamily:
                        'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                      fontSize: '0.73rem',
                      fontWeight: 600,
                      color: THEME.ink,
                      '&:hover': { color: THEME.accent },
                    }}
                  >
                    <span>{currentTicketId}</span>
                    {copiedId ? (
                      <Check size={12} color="#15803D" />
                    ) : (
                      <Copy size={11} style={{ opacity: 0.6 }} />
                    )}
                  </Box>
                </Tooltip>
                {ticket?.trackingId && (
                  <>
                    <span aria-hidden="true">·</span>
                    <Typography
                      component="span"
                      sx={{ fontSize: '0.72rem', color: THEME.inkSubtle }}
                      noWrap
                    >
                      Order {ticket.trackingId}
                    </Typography>
                  </>
                )}
              </Stack>

              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.71rem',
                  fontWeight: 600,
                  color: isTicketClosed ? '#15803D' : THEME.accent,
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                }}
              >
                {ticket?.status || 'Open'}
              </Typography>
            </Box>
          )}

          {error && (
            <Alert
              severity="error"
              onClose={() => setError('')}
              sx={{
                borderRadius: 0,
                py: 0.45,
                fontSize: '0.76rem',
                borderBottom: `1px solid ${THEME.border}`,
                flexShrink: 0,
              }}
            >
              {error}
            </Alert>
          )}

          {/* ==================== TAB 1: FAQs ==================== */}
          {activeTab === 'faq' ? (
            <Box
              sx={{
                p: 1.75,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                maxHeight: { xs: 'min(66dvh, 450px)', sm: '460px' },
              }}
            >
              <TextField
                size="small"
                fullWidth
                placeholder="Search questions (e.g. UPI, delivery, cancel)..."
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <Search
                      size={15}
                      style={{ color: THEME.inkSubtle, marginRight: 8, flexShrink: 0 }}
                    />
                  ),
                }}
                sx={inputSx}
              />

              {filteredFaqs.length === 0 ? (
                <Box sx={{ py: 3, textAlign: 'center' }}>
                  <Typography variant="body2" fontWeight={600} sx={{ color: THEME.ink }}>
                    No matching FAQ found
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: THEME.inkSubtle, display: 'block', mt: 0.5, mb: 1.5 }}
                  >
                    Aap direct Live Chat me apna sawal pooch sakte hain.
                  </Typography>
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => handleAskFromFaq(faqQuery)}
                    sx={{
                      bgcolor: THEME.accent,
                      color: THEME.surface,
                      textTransform: 'none',
                      fontWeight: 600,
                      borderRadius: 1.75,
                      boxShadow: 'none',
                      '&:hover': { bgcolor: THEME.accentHover, boxShadow: 'none' },
                    }}
                  >
                    Ask in Live Chat
                  </Button>
                </Box>
              ) : (
                <Stack spacing={0.85}>
                  {filteredFaqs.map((item) => {
                    const isExpanded = expandedFaqId === item.id;
                    return (
                      <Box
                        key={item.id}
                        sx={{
                          bgcolor: THEME.surface,
                          border: `1px solid ${isExpanded ? THEME.borderStrong : THEME.border}`,
                          borderRadius: 2,
                          overflow: 'hidden',
                        }}
                      >
                        <Box
                          component="button"
                          type="button"
                          onClick={() =>
                            setExpandedFaqId((prev) => (prev === item.id ? '' : item.id))
                          }
                          sx={{
                            width: '100%',
                            px: 1.5,
                            py: 1.15,
                            border: 'none',
                            bgcolor: 'transparent',
                            textAlign: 'left',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1.25,
                            color: THEME.ink,
                          }}
                        >
                          <Typography
                            sx={{
                              fontSize: '0.81rem',
                              fontWeight: 600,
                              lineHeight: 1.35,
                              color: isExpanded ? THEME.accent : THEME.ink,
                            }}
                          >
                            {item.question}
                          </Typography>
                          <ChevronDown
                            size={15}
                            style={{
                              flexShrink: 0,
                              color: THEME.inkSubtle,
                              transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                              transition: 'transform 160ms ease',
                            }}
                          />
                        </Box>

                        <Collapse in={isExpanded} timeout={160}>
                          <Box
                            sx={{
                              px: 1.5,
                              pb: 1.35,
                              pt: 0.25,
                              borderTop: `1px solid ${THEME.canvas}`,
                            }}
                          >
                            <Typography
                              sx={{
                                fontSize: '0.78rem',
                                lineHeight: 1.5,
                                color: THEME.inkMuted,
                              }}
                            >
                              {item.answer}
                            </Typography>
                            <Box
                              component="button"
                              type="button"
                              onClick={() => handleAskFromFaq(item.chatPrompt)}
                              sx={{
                                mt: 1,
                                p: 0,
                                border: 'none',
                                bgcolor: 'transparent',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 0.4,
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                color: THEME.accent,
                                '&:hover': { textDecoration: 'underline' },
                              }}
                            >
                              <span>Still need help? Ask in Chat</span>
                              <ChevronRight size={13} />
                            </Box>
                          </Box>
                        </Collapse>
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </Box>
          ) : !hasActiveTicket ? (
            /* ==================== TAB 2A: NEW CHAT FORM (ZERO BOTTOM GAP) ==================== */
            <Box
              component="form"
              onSubmit={startChat}
              sx={{
                p: 1.75,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.2,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {/* Default Welcome Greeting Message */}
              <Box
                sx={{
                  px: 1.4,
                  py: 1.1,
                  borderRadius: '12px 12px 12px 4px',
                  bgcolor: THEME.surface,
                  border: `1px solid ${THEME.border}`,
                }}
              >
                <Typography
                  sx={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: THEME.accent,
                    mb: 0.25,
                  }}
                >
                  Support Team
                </Typography>
                <Typography
                  sx={{
                    fontSize: '0.78rem',
                    lineHeight: 1.45,
                    color: THEME.ink,
                  }}
                >
                  {DEFAULT_WELCOME_TEXT}
                </Typography>
              </Box>

              {/* Quick 1-Tap Topics */}
              <Box>
                <Typography
                  variant="caption"
                  sx={{
                    color: THEME.inkMuted,
                    fontWeight: 600,
                    fontSize: '0.72rem',
                    display: 'block',
                    mb: 0.6,
                  }}
                >
                  Quick Select
                </Typography>
                <Stack spacing={0.55}>
                  {QUICK_PROMPTS.map((qText) => {
                    const isSelected = form.message.trim() === qText;
                    return (
                      <Box
                        key={qText}
                        component="button"
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, message: qText }))}
                        sx={{
                          width: '100%',
                          textAlign: 'left',
                          px: 1.25,
                          py: 0.7,
                          borderRadius: 1.5,
                          border: `1px solid ${isSelected ? THEME.accent : THEME.border}`,
                          bgcolor: isSelected ? THEME.accentSoft : THEME.surface,
                          color: isSelected ? THEME.accent : THEME.ink,
                          fontSize: '0.78rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 1,
                          transition: 'border-color 140ms ease, background-color 140ms ease',
                          '&:hover': {
                            borderColor: THEME.borderStrong,
                            bgcolor: isSelected ? THEME.accentSoft : THEME.surfaceMuted,
                          },
                        }}
                      >
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {qText}
                        </span>
                        <ChevronRight size={14} style={{ flexShrink: 0, opacity: 0.55 }} />
                      </Box>
                    );
                  })}
                </Stack>
              </Box>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 1,
                }}
              >
                <TextField
                  required
                  size="small"
                  fullWidth
                  label="Your Name"
                  value={form.customerName}
                  onChange={(e) => setForm((prev) => ({ ...prev, customerName: e.target.value }))}
                  sx={inputSx}
                />
                <TextField
                  required
                  type="tel"
                  size="small"
                  fullWidth
                  label="Mobile Number"
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  sx={inputSx}
                />
              </Box>

              <TextField
                size="small"
                fullWidth
                label="Order ID (Optional)"
                placeholder="e.g. CK-1042"
                value={form.trackingId}
                onChange={(e) => setForm((prev) => ({ ...prev, trackingId: e.target.value }))}
                sx={inputSx}
              />

              <TextField
                multiline
                rows={2}
                size="small"
                fullWidth
                label="Message"
                placeholder="Namaste! Mujhe apne order ke baare me help chahiye..."
                value={form.message}
                onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                sx={inputSx}
              />

              <Button
                type="submit"
                variant="contained"
                disabled={startingChat}
                startIcon={
                  startingChat ? <CircularProgress size={15} color="inherit" /> : <Send size={14} />
                }
                sx={{
                  py: 1.05,
                  px: 2.25,
                  borderRadius: 1.75,
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  bgcolor: THEME.accent,
                  color: THEME.surface,
                  boxShadow: 'none',
                  flexShrink: 0,
                  '&:hover': { bgcolor: THEME.accentHover, boxShadow: 'none' },
                }}
              >
                {startingChat ? 'Connecting...' : 'Start Conversation'}
              </Button>
            </Box>
          ) : (
            /* ==================== TAB 2B: ACTIVE LIVE CHAT ==================== */
            <>
              <Box
                sx={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  px: 1.75,
                  py: 1.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.15,
                }}
              >
                {fetchingTicket && rawMessages.length === 0 ? (
                  <Box sx={{ py: 5, textAlign: 'center' }}>
                    <CircularProgress size={22} sx={{ color: THEME.accent }} />
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{ mt: 1.25, color: THEME.inkSubtle }}
                    >
                      Loading conversation...
                    </Typography>
                  </Box>
                ) : (
                  displayedMessages.map((m, idx) => {
                    const msgKey = m._id || m.id || `${idx}-${m.createdAt || ''}`;
                    const senderType = m.senderType || 'agent';

                    if (senderType === 'system') {
                      return (
                        <Typography
                          key={msgKey}
                          variant="caption"
                          sx={{
                            textAlign: 'center',
                            color: THEME.inkSubtle,
                            py: 0.4,
                            px: 1,
                            fontSize: '0.71rem',
                          }}
                        >
                          {m.text}
                        </Typography>
                      );
                    }

                    const isUser = senderType === 'user';
                    const timeLabel = formatMsgTime(m.createdAt);

                    return (
                      <Box
                        key={msgKey}
                        sx={{
                          alignSelf: isUser ? 'flex-end' : 'flex-start',
                          maxWidth: { xs: '86%', sm: '82%' },
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isUser ? 'flex-end' : 'flex-start',
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={0.75}
                          alignItems="center"
                          sx={{ mb: 0.3, px: 0.35 }}
                        >
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 600,
                              fontSize: '0.67rem',
                              color: THEME.inkMuted,
                            }}
                          >
                            {m.senderName || (isUser ? 'You' : 'Support Team')}
                          </Typography>
                          {timeLabel && (
                            <Typography
                              variant="caption"
                              sx={{
                                fontSize: '0.64rem',
                                color: THEME.inkSubtle,
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {timeLabel}
                            </Typography>
                          )}
                        </Stack>

                        <Box
                          sx={{
                            px: 1.45,
                            py: 0.95,
                            borderRadius: isUser ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                            bgcolor: isUser ? THEME.accent : THEME.surface,
                            color: isUser ? THEME.surface : THEME.ink,
                            border: isUser ? 'none' : `1px solid ${THEME.border}`,
                            boxShadow: isUser
                              ? '0 2px 6px rgba(154, 52, 18, 0.16)'
                              : '0 1px 2px rgba(24, 24, 27, 0.04)',
                          }}
                        >
                          <Typography
                            variant="body2"
                            sx={{
                              fontSize: '0.83rem',
                              lineHeight: 1.46,
                              wordBreak: 'break-word',
                              whiteSpace: 'pre-wrap',
                            }}
                          >
                            {m.text}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </Box>

              {isTicketClosed ? (
                <Box
                  sx={{
                    p: 1.4,
                    bgcolor: THEME.surface,
                    borderTop: `1px solid ${THEME.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.25,
                    flexShrink: 0,
                  }}
                >
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                    <CheckCircle2 size={16} color="#15803D" style={{ flexShrink: 0 }} />
                    <Typography
                      variant="caption"
                      sx={{ color: THEME.inkMuted, fontWeight: 500 }}
                      noWrap
                    >
                      Ticket {ticket?.status}
                    </Typography>
                  </Stack>
                  <Button
                    size="small"
                    variant="contained"
                    onClick={resetChat}
                    sx={{
                      bgcolor: THEME.ink,
                      color: THEME.surface,
                      textTransform: 'none',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      borderRadius: 1.5,
                      boxShadow: 'none',
                      flexShrink: 0,
                      '&:hover': { bgcolor: '#27272A', boxShadow: 'none' },
                    }}
                  >
                    New Ticket
                  </Button>
                </Box>
              ) : (
                <Box
                  component="form"
                  onSubmit={handleReplySubmit}
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: 1,
                    p: 1.15,
                    bgcolor: THEME.surface,
                    borderTop: `1px solid ${THEME.border}`,
                    flexShrink: 0,
                  }}
                >
                  <TextField
                    size="small"
                    fullWidth
                    multiline
                    maxRows={3}
                    placeholder="Write a reply..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (replyText.trim() && !sendingReply) {
                          sendMessageText(replyText);
                        }
                      }
                    }}
                    disabled={sendingReply}
                    sx={inputSx}
                  />
                  <IconButton
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    aria-label="Send Message"
                    sx={{
                      bgcolor: THEME.accent,
                      color: THEME.surface,
                      borderRadius: 1.75,
                      width: 38,
                      height: 38,
                      flexShrink: 0,
                      '&:hover': { bgcolor: THEME.accentHover },
                      '&.Mui-disabled': {
                        bgcolor: THEME.canvas,
                        color: THEME.inkSubtle,
                        border: `1px solid ${THEME.border}`,
                      },
                    }}
                  >
                    {sendingReply ? (
                      <CircularProgress size={15} color="inherit" />
                    ) : (
                      <Send size={15} />
                    )}
                  </IconButton>
                </Box>
              )}
            </>
          )}
        </Paper>
      </Fade>

      <Badge
        badgeContent={unreadCount}
        color="error"
        overlap="rectangular"
        sx={{ pointerEvents: 'auto' }}
      >
        <Button
          type="button"
          variant="contained"
          onClick={() => setIsOpen((prev) => !prev)}
          startIcon={isOpen ? <X size={16} /> : <MessageCircle size={16} />}
          sx={{
            borderRadius: 2.25,
            px: { xs: 1.65, sm: 2.1 },
            py: { xs: 0.9, sm: 1 },
            fontWeight: 600,
            fontSize: '0.83rem',
            letterSpacing: '-0.01em',
            textTransform: 'none',
            whiteSpace: 'nowrap',
            bgcolor: isOpen ? THEME.ink : THEME.accent,
            color: THEME.surface,
            border: '1px solid rgba(255, 255, 255, 0.12)',
            boxShadow: '0 10px 24px -6px rgba(24, 24, 27, 0.34)',
            transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1), background-color 160ms ease',
            '&:hover': {
              bgcolor: isOpen ? '#27272A' : THEME.accentHover,
              transform: 'translateY(-1px)',
              boxShadow: '0 14px 28px -6px rgba(24, 24, 27, 0.38)',
            },
          }}
        >
          {isOpen ? 'Close' : 'Help & Support'}
        </Button>
      </Badge>
    </Box>
  );
}