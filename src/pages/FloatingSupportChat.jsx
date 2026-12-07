import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  TextField,
  Button,
  Stack,
  Chip,
  Alert,
  CircularProgress,
  Fade,
  Badge,
} from '@mui/material';
import { MessageCircle, X, Send, RotateCcw, Coffee } from 'lucide-react';
import * as apiService from '../services/api';

const TICKET_STORAGE_KEY = 'active_support_ticket_id';
const CUSTOMER_PROFILE_STORAGE_KEY = 'ck_customer_profile_v1';

const THEME = {
  cream: '#FDF8F2',
  white: '#FFFDF9',
  warm: '#FBF2E6',
  border: '#E6D5C1',
  terracotta: '#9A3412',
  terracottaDark: '#7C2D12',
  amber: '#D97706',
  espresso: '#29150A',
  muted: '#78553E',
  userBubble: '#9A3412',
  supportBubble: '#FBF2E6',
};

const QUICK_PROMPTS = [
  'Order kab tak aayega?',
  'UPI payment verify karna hai',
  'Order mein kuch add karna hai',
];

function resolveApiBaseUrl(explicitUrl) {
  const raw =
    explicitUrl ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
    'http://localhost:5000/api';
  return String(raw).replace(/\/+$/, '');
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
}) {
  const baseUrl = resolveApiBaseUrl(apiBaseUrl);
  const activeSocket = externalSocket || apiService.socket;
  const connectSocketFn = apiService.connectSocket;

  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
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
      trackingId: '',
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
  const currentTicketId = ticket?.ticketId || '';

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      setUnreadCount(0);
    }
  }, [isOpen]);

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

    // Safety poll while chat window is open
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
    if (!isOpen) return;
    const rafId = requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(rafId);
  }, [ticket?.messages?.length, isOpen]);

  const startChat = async (e) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.phone.trim() || !form.message.trim()) {
      setError('Naam, mobile number aur message zaroori hai.');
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
          message: form.message.trim(),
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
        messages: [
          {
            _id: `local-${Date.now()}`,
            senderType: 'user',
            senderName: form.customerName.trim(),
            text: form.message.trim(),
            createdAt: new Date().toISOString(),
          },
        ],
      };

      setTicket(createdTicket);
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
    setUnreadCount(0);
    setError('');
    setReplyText('');
    setForm((prev) => ({ ...prev, message: '' }));
  };

  const hasActiveTicket = Boolean(currentTicketId);
  const messagesList = Array.isArray(ticket?.messages) ? ticket.messages : [];

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: THEME.white,
      borderRadius: 2.25,
      fontSize: { xs: '16px', sm: '0.84rem' }, // 16px on mobile prevents iOS Safari auto-zoom
      '& fieldset': { borderColor: THEME.border },
      '&:hover fieldset': { borderColor: THEME.amber },
      '&.Mui-focused fieldset': { borderColor: THEME.terracotta },
    },
    '& .MuiInputLabel-root': {
      fontSize: { xs: '0.88rem', sm: '0.82rem' },
      color: THEME.muted,
      '&.Mui-focused': { color: THEME.terracotta },
    },
  };

  return (
    <Box
      sx={{
        position: 'fixed',
        bottom: bottomOffset || {
          xs: 'calc(14px + env(safe-area-inset-bottom, 0px))',
          sm: 24,
        },
        right: { xs: 12, sm: 24 },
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
          elevation={8}
          sx={{
            pointerEvents: 'auto',
            width: { xs: '100%', sm: 370, md: 385 },
            maxWidth: '100%',
            height: { xs: 'min(74dvh, 520px)', sm: 'min(78dvh, 540px)' },
            maxHeight: 'calc(100dvh - 88px)',
            mb: 1.25,
            borderRadius: { xs: 3, sm: 3.5 },
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            bgcolor: THEME.cream,
            color: THEME.espresso,
            border: `1px solid ${THEME.border}`,
            boxShadow: '0 16px 36px rgba(41, 21, 10, 0.18)',
          }}
        >
          {/* Minimal, Clean Kulhad Header */}
          <Box
            sx={{
              px: { xs: 1.75, sm: 2 },
              py: 1.35,
              bgcolor: THEME.espresso,
              color: THEME.white,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: `2px solid ${THEME.amber}`,
              flexShrink: 0,
            }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: 2,
                  bgcolor: THEME.terracotta,
                  color: THEME.white,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Coffee size={17} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Typography variant="subtitle2" fontWeight={700} noWrap>
                    {brandName}
                  </Typography>
                  <Box
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      bgcolor: '#4ADE80',
                      flexShrink: 0,
                    }}
                  />
                </Stack>
                <Typography
                  variant="caption"
                  sx={{ color: '#E7D3BE', display: 'block', fontSize: '0.7rem' }}
                  noWrap
                >
                  {hasActiveTicket
                    ? `${currentTicketId} • ${ticket?.assignedAgent?.name || 'Team Active'}`
                    : 'Order & delivery assistance'}
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
              {hasActiveTicket && (
                <Button
                  size="small"
                  onClick={resetChat}
                  startIcon={<RotateCcw size={12} />}
                  sx={{
                    minWidth: 'auto',
                    px: 1,
                    py: 0.35,
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'none',
                    color: '#FDE68A',
                    bgcolor: 'rgba(255, 253, 249, 0.08)',
                    borderRadius: 1.5,
                    '&:hover': { bgcolor: 'rgba(255, 253, 249, 0.16)' },
                  }}
                >
                  New
                </Button>
              )}
              <IconButton
                size="small"
                onClick={() => setIsOpen(false)}
                aria-label="Close Support Chat"
                sx={{ color: '#E7D3BE', '&:hover': { color: THEME.white } }}
              >
                <X size={17} />
              </IconButton>
            </Stack>
          </Box>

          {error && (
            <Alert
              severity="error"
              onClose={() => setError('')}
              sx={{ borderRadius: 0, py: 0.4, fontSize: '0.76rem', flexShrink: 0 }}
            >
              {error}
            </Alert>
          )}

          {!hasActiveTicket ? (
            <Box
              component="form"
              onSubmit={startChat}
              sx={{
                p: { xs: 1.75, sm: 2 },
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25,
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <Box>
                <Typography
                  variant="caption"
                  sx={{ color: THEME.muted, fontWeight: 700, display: 'block', mb: 0.75 }}
                >
                  Quick Topics
                </Typography>
                <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
                  {QUICK_PROMPTS.map((qText) => (
                    <Chip
                      key={qText}
                      size="small"
                      label={qText}
                      clickable
                      onClick={() => setForm((prev) => ({ ...prev, message: qText }))}
                      sx={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        bgcolor: THEME.warm,
                        color: THEME.terracotta,
                        border: `1px solid ${THEME.border}`,
                        '&:hover': { bgcolor: '#F5E4CE' },
                      }}
                    />
                  ))}
                </Stack>
              </Box>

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

              <TextField
                size="small"
                fullWidth
                label="Order ID (Optional)"
                value={form.trackingId}
                onChange={(e) => setForm((prev) => ({ ...prev, trackingId: e.target.value }))}
                sx={inputSx}
              />

              <TextField
                required
                multiline
                rows={2}
                size="small"
                fullWidth
                label="Message"
                placeholder="Apna sawal likhein..."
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
                  mt: 0.25,
                  py: 1.1,
                  borderRadius: 2.25,
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  textTransform: 'none',
                  bgcolor: THEME.terracotta,
                  color: THEME.white,
                  boxShadow: 'none',
                  flexShrink: 0,
                  '&:hover': { bgcolor: THEME.terracottaDark, boxShadow: 'none' },
                }}
              >
                {startingChat ? 'Starting...' : 'Start Chat'}
              </Button>
            </Box>
          ) : (
            <>
              <Box
                sx={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  px: { xs: 1.5, sm: 1.75 },
                  py: 1.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                }}
              >
                {fetchingTicket && messagesList.length === 0 ? (
                  <Box sx={{ py: 5, textAlign: 'center' }}>
                    <CircularProgress size={22} sx={{ color: THEME.terracotta }} />
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{ mt: 1, color: THEME.muted }}
                    >
                      Loading messages...
                    </Typography>
                  </Box>
                ) : messagesList.length === 0 ? (
                  <Box sx={{ py: 4, textAlign: 'center' }}>
                    <Typography variant="body2" fontWeight={700} sx={{ color: THEME.espresso }}>
                      Ticket {currentTicketId}
                    </Typography>
                    <Typography variant="caption" sx={{ color: THEME.muted }}>
                      Send a message below to chat with our team.
                    </Typography>
                  </Box>
                ) : (
                  messagesList.map((m, idx) => {
                    const msgKey = m._id || m.id || `${idx}-${m.createdAt || ''}`;
                    const senderType = m.senderType || 'agent';
                    if (senderType === 'system') {
                      return (
                        <Typography
                          key={msgKey}
                          variant="caption"
                          sx={{
                            textAlign: 'center',
                            color: THEME.muted,
                            py: 0.4,
                            fontSize: '0.7rem',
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
                          px: 1.5,
                          py: 0.95,
                          borderRadius: isUser ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                          bgcolor: isUser ? THEME.userBubble : THEME.supportBubble,
                          color: isUser ? THEME.white : THEME.espresso,
                          border: isUser ? 'none' : `1px solid ${THEME.border}`,
                        }}
                      >
                        <Typography
                          variant="caption"
                          sx={{
                            fontWeight: 700,
                            fontSize: '0.67rem',
                            color: isUser ? '#FDE68A' : THEME.terracotta,
                            display: 'block',
                            mb: 0.2,
                          }}
                        >
                          {m.senderName || (isUser ? 'You' : 'Support')}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            fontSize: '0.84rem',
                            lineHeight: 1.4,
                            wordBreak: 'break-word',
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {m.text}
                        </Typography>
                        {timeLabel && (
                          <Typography
                            variant="caption"
                            sx={{
                              fontSize: '0.62rem',
                              color: isUser ? 'rgba(255,253,249,0.75)' : THEME.muted,
                              display: 'block',
                              textAlign: 'right',
                              mt: 0.25,
                            }}
                          >
                            {timeLabel}
                          </Typography>
                        )}
                      </Box>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </Box>

              <Box
                component="form"
                onSubmit={handleReplySubmit}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  p: 1.25,
                  bgcolor: THEME.white,
                  borderTop: `1px solid ${THEME.border}`,
                  flexShrink: 0,
                }}
              >
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Write a reply..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  disabled={sendingReply}
                  sx={inputSx}
                />
                <IconButton
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  aria-label="Send Message"
                  sx={{
                    bgcolor: THEME.terracotta,
                    color: THEME.white,
                    borderRadius: 2.25,
                    width: 40,
                    height: 40,
                    flexShrink: 0,
                    '&:hover': { bgcolor: THEME.terracottaDark },
                    '&.Mui-disabled': {
                      bgcolor: THEME.warm,
                      color: THEME.muted,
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
            </>
          )}
        </Paper>
      </Fade>

      <Badge
        badgeContent={unreadCount}
        color="error"
        overlap="circular"
        sx={{ pointerEvents: 'auto' }}
      >
        <Button
          type="button"
          variant="contained"
          onClick={() => setIsOpen((prev) => !prev)}
          startIcon={isOpen ? <X size={17} /> : <MessageCircle size={17} />}
          sx={{
            borderRadius: 999,
            px: { xs: 1.75, sm: 2.1 },
            py: { xs: 1, sm: 1.1 },
            fontWeight: 700,
            fontSize: '0.84rem',
            textTransform: 'none',
            bgcolor: THEME.terracotta,
            color: THEME.white,
            boxShadow: '0 8px 20px rgba(41, 21, 10, 0.22)',
            '&:hover': {
              bgcolor: THEME.terracottaDark,
              boxShadow: '0 10px 24px rgba(41, 21, 10, 0.28)',
            },
          }}
        >
          {isOpen ? 'Close' : 'Support'}
        </Button>
      </Badge>
    </Box>
  );
}