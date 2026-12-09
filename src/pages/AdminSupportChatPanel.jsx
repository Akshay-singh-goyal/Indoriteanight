import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Stack,
  Avatar,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  Search,
  Send,
  RefreshCw,
  UserCheck,
  CheckCircle2,
  MessageSquare,
  Phone,
  Package,
  Headphones,
  ArrowLeft,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';
import * as apiService from '../services/api';

const THEME = {
  canvas: '#F7F7F5',
  surface: '#FFFFFF',
  surfaceSubtle: '#FAFAF8',
  surfaceActive: '#F2F1EC',
  ink: '#18181B',
  inkMuted: '#52525B',
  inkSubtle: '#71717A',
  border: '#E4E4E0',
  borderStrong: '#D4D4CE',
  accent: '#9A3412',
  accentHover: '#7C2D12',
  accentSoft: '#FFF7ED',
  accentText: '#FED7AA',
  success: '#15803D',
  successSoft: '#F0FDF4',
};

const STATUS_OPTIONS = ['All', 'Open', 'Assigned', 'Resolved', 'Closed'];

const QUICK_ADMIN_REPLIES = [
  'Namaste! Aapka order kitchen mein fresh prepare ho raha hai.',
  'Aapki UPI payment verify ho gayi hai, rider jaldi nikalega.',
  'Kripya apna exact landmark ya Order ID share karein.',
  'Aapka issue resolve kar diya gaya hai. Kuch aur madad chahiye?',
];

function getStatusStyle(status) {
  switch (status) {
    case 'Open':
      return { color: '#B45309', bgcolor: '#FFFBEB' };
    case 'Assigned':
      return { color: '#9A3412', bgcolor: '#FFF7ED' };
    case 'Resolved':
      return { color: '#15803D', bgcolor: '#F0FDF4' };
    case 'Closed':
      return { color: '#52525B', bgcolor: '#F4F4F5' };
    default:
      return { color: THEME.inkMuted, bgcolor: THEME.canvas };
  }
}

function formatTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function unwrapHttpData(res) {
  if (!res) return {};
  return res?.data && typeof res.data === 'object' ? res.data : res;
}

function normalizeTicket(raw) {
  if (!raw || !raw.ticketId) return null;
  return {
    ...raw,
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    unreadForAdmin: Number(raw.unreadForAdmin || 0),
  };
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

export default function AdminSupportChatPanel({
  socket: externalSocket,
  adminName = 'Tapri Admin',
  agents = [],
}) {
  const http = apiService.http;
  const activeSocket = externalSocket || apiService.socket;
  const connectSocketFn = apiService.connectSocket;

  const [tickets, setTickets] = useState([]);
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [replyText, setReplyText] = useState('');
  const [agentNameInput, setAgentNameInput] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');

  const [loadingTickets, setLoadingTickets] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const messagesEndRef = useRef(null);
  const selectedTicketIdRef = useRef(selectedTicketId);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    selectedTicketIdRef.current = selectedTicketId;
  }, [selectedTicketId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.ticketId === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  useEffect(() => {
    if (!selectedTicket) {
      setAgentNameInput('');
      setSelectedAgentId('');
      return;
    }
    const agName = selectedTicket.assignedAgent?.name;
    setAgentNameInput(agName && agName !== 'Unassigned' ? agName : '');
    setSelectedAgentId(selectedTicket.assignedAgent?.agentId || '');
  }, [
    selectedTicket?.ticketId,
    selectedTicket?.assignedAgent?.name,
    selectedTicket?.assignedAgent?.agentId,
  ]);

  const fetchTickets = useCallback(
    async (opts = {}) => {
      if (!http) return;
      const qVal = opts.q !== undefined ? opts.q : searchQuery;
      const stVal = opts.status !== undefined ? opts.status : statusFilter;
      const silent = Boolean(opts.silent);

      if (!silent) {
        setLoadingTickets(true);
        setError('');
      }
      try {
        const params = new URLSearchParams();
        if (qVal.trim()) params.set('q', qVal.trim());
        if (stVal && stVal !== 'All') params.set('status', stVal);

        const queryString = params.toString();
        const res = await http.get(
          `/support/admin/tickets${queryString ? `?${queryString}` : ''}`
        );
        const data = unwrapHttpData(res);
        const list = Array.isArray(data?.tickets)
          ? data.tickets.map(normalizeTicket).filter(Boolean)
          : [];
        setTickets(list);

        if (list.length > 0) {
          setSelectedTicketId((prev) =>
            prev && list.some((item) => item.ticketId === prev) ? prev : list[0].ticketId
          );
        } else {
          setSelectedTicketId('');
          setMobileShowChat(false);
        }
      } catch (err) {
        if (!silent) {
          setError(err?.response?.data?.message || err?.message || 'Tickets load nahi ho paye.');
        }
      } finally {
        if (!silent) setLoadingTickets(false);
      }
    },
    [http, searchQuery, statusFilter]
  );

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const markTicketAsRead = useCallback(
    async (ticketId) => {
      if (!ticketId || !http) return;
      try {
        const res = await http.patch(
          `/support/admin/tickets/${encodeURIComponent(ticketId)}/status`,
          { markRead: true }
        );
        const data = unwrapHttpData(res);
        const updated = normalizeTicket(data?.ticket);
        if (updated) {
          setTickets((prev) =>
            prev.map((t) => (t.ticketId === updated.ticketId ? updated : t))
          );
        }
      } catch {
        // ignore read sync error
      }
    },
    [http]
  );

  const handleSelectTicket = (ticket) => {
    if (!ticket?.ticketId) return;
    setSelectedTicketId(ticket.ticketId);
    setMobileShowChat(true);
    setError('');
    setNotice('');

    if (Number(ticket.unreadForAdmin || 0) > 0) {
      markTicketAsRead(ticket.ticketId);
    }
  };

  useEffect(() => {
    if (!activeSocket) return;

    try {
      connectSocketFn?.();
    } catch {
      // ignore connect helper error
    }

    const joinAdminRoom = () => {
      try {
        if (activeSocket.connected) {
          activeSocket.emit('support:join_admin');
        }
      } catch {
        // ignore emit error
      }
    };

    joinAdminRoom();
    activeSocket.on('connect', joinAdminRoom);

    const upsertTicketFromSocket = (payload) => {
      if (!payload) return;
      const rawTicket = payload?.ticket || (Array.isArray(payload?.messages) ? payload : null);
      const targetTicketId =
        rawTicket?.ticketId || payload?.ticketId || payload?.ticket?.ticketId || '';

      if (!targetTicketId) return;

      setTickets((prev) => {
        const idx = prev.findIndex((item) => item.ticketId === targetTicketId);
        let nextList;

        if (rawTicket) {
          const incoming = normalizeTicket(rawTicket);
          if (!incoming) return prev;
          if (idx >= 0) {
            const existing = prev[idx];
            nextList = [...prev];
            nextList[idx] = {
              ...existing,
              ...incoming,
              messages:
                incoming.messages.length > 0 ? incoming.messages : existing.messages || [],
            };
          } else {
            nextList = [incoming, ...prev];
          }
        } else if (payload?.message) {
          if (idx >= 0) {
            const existing = prev[idx];
            const isIncomingUserMsg = payload.message.senderType === 'user';
            const isCurrentlyOpen = selectedTicketIdRef.current === targetTicketId;
            nextList = [...prev];
            nextList[idx] = {
              ...existing,
              lastMessageAt: payload.message.createdAt || new Date().toISOString(),
              unreadForAdmin:
                isIncomingUserMsg && !isCurrentlyOpen
                  ? Number(existing.unreadForAdmin || 0) + 1
                  : Number(existing.unreadForAdmin || 0),
              messages: appendUniqueMessage(existing.messages, payload.message),
            };
          } else {
            fetchTickets({ silent: true });
            return prev;
          }
        } else if (idx >= 0 && (payload.status || payload.assignedAgent)) {
          nextList = [...prev];
          nextList[idx] = {
            ...prev[idx],
            ...(payload.status ? { status: payload.status } : {}),
            ...(payload.assignedAgent ? { assignedAgent: payload.assignedAgent } : {}),
          };
        } else {
          return prev;
        }

        return nextList.sort(
          (a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
        );
      });

      setSelectedTicketId((currId) => currId || targetTicketId);
    };

    activeSocket.on('support:ticket_created', upsertTicketFromSocket);
    activeSocket.on('support:new_message', upsertTicketFromSocket);
    activeSocket.on('support:agent_assigned', upsertTicketFromSocket);
    activeSocket.on('support:ticket_updated', upsertTicketFromSocket);

    const pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchTickets({ silent: true });
      }
    }, 10000);

    return () => {
      clearInterval(pollTimer);
      activeSocket.off('connect', joinAdminRoom);
      activeSocket.off('support:ticket_created', upsertTicketFromSocket);
      activeSocket.off('support:new_message', upsertTicketFromSocket);
      activeSocket.off('support:agent_assigned', upsertTicketFromSocket);
      activeSocket.off('support:ticket_updated', upsertTicketFromSocket);
    };
  }, [activeSocket, connectSocketFn, fetchTickets]);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(rafId);
  }, [selectedTicket?.messages?.length, selectedTicketId, mobileShowChat]);

  const sendReplyMessage = async (textVal) => {
    const textToSend = String(textVal || '').trim();
    if (!selectedTicket?.ticketId || !textToSend || sendingReply || !http) return;

    setError('');
    setNotice('');
    setSendingReply(true);
    try {
      const res = await http.post(
        `/support/tickets/${encodeURIComponent(selectedTicket.ticketId)}/messages`,
        {
          senderType: 'admin',
          senderName: adminName,
          text: textToSend,
        }
      );
      const data = unwrapHttpData(res);
      const updated = normalizeTicket(data?.ticket);
      if (updated) {
        setTickets((prev) => prev.map((t) => (t.ticketId === updated.ticketId ? updated : t)));
      } else {
        setTickets((prev) =>
          prev.map((t) =>
            t.ticketId === selectedTicket.ticketId
              ? {
                  ...t,
                  lastMessageAt: new Date().toISOString(),
                  messages: appendUniqueMessage(t.messages, {
                    _id: `local-${Date.now()}`,
                    senderType: 'admin',
                    senderName: adminName,
                    text: textToSend,
                    createdAt: new Date().toISOString(),
                  }),
                }
              : t
          )
        );
      }
      setReplyText('');
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Reply bhejne mein error aaya.');
    } finally {
      setSendingReply(false);
    }
  };

  const sendAdminReply = (e) => {
    e.preventDefault();
    sendReplyMessage(replyText);
  };

  const handleAssignAgent = async () => {
    if (!selectedTicket?.ticketId || !http) return;
    const matchedAgent = agents.find((a) => String(a._id || a.id) === String(selectedAgentId));
    const finalName = (agentNameInput || matchedAgent?.name || '').trim();

    if (!finalName) {
      setError('Agent ka naam select ya enter karein.');
      return;
    }

    setError('');
    setNotice('');
    setUpdatingMeta(true);
    try {
      const res = await http.patch(
        `/support/admin/tickets/${encodeURIComponent(selectedTicket.ticketId)}/assign`,
        {
          agentId: selectedAgentId || matchedAgent?._id || matchedAgent?.id || null,
          agentName: finalName,
          agentPhone: matchedAgent?.phone || '',
        }
      );
      const data = unwrapHttpData(res);
      const updated = normalizeTicket(data?.ticket);
      if (updated) {
        setTickets((prev) => prev.map((t) => (t.ticketId === updated.ticketId ? updated : t)));
      }
      setNotice(`Assigned to ${finalName}.`);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Agent assign nahi ho paya.');
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selectedTicket?.ticketId || !newStatus || !http) return;
    setError('');
    setNotice('');
    setUpdatingMeta(true);
    try {
      const res = await http.patch(
        `/support/admin/tickets/${encodeURIComponent(selectedTicket.ticketId)}/status`,
        {
          status: newStatus,
          markRead: true,
        }
      );
      const data = unwrapHttpData(res);
      const updated = normalizeTicket(data?.ticket);
      if (updated) {
        setTickets((prev) => prev.map((t) => (t.ticketId === updated.ticketId ? updated : t)));
      }
      setNotice(`Ticket marked ${newStatus}.`);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Status update nahi ho paya.');
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleCopyTicketId = async (ticketId) => {
    if (!ticketId) return;
    try {
      await navigator.clipboard?.writeText(ticketId);
      setCopiedId(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const totalUnread = useMemo(
    () => tickets.reduce((sum, t) => sum + Number(t.unreadForAdmin || 0), 0),
    [tickets]
  );

  const validAgentSelectValue = useMemo(() => {
    if (!selectedAgentId) return '';
    return agents.some((a) => String(a._id || a.id) === String(selectedAgentId))
      ? String(selectedAgentId)
      : '';
  }, [agents, selectedAgentId]);

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: THEME.surface,
      borderRadius: 1.75,
      fontSize: { xs: '16px', sm: '0.82rem' },
      color: THEME.ink,
      '& fieldset': { borderColor: THEME.border },
      '&:hover fieldset': { borderColor: THEME.borderStrong },
      '&.Mui-focused fieldset': { borderColor: THEME.accent, borderWidth: '1.5px' },
    },
    '& .MuiInputLabel-root': {
      fontSize: { xs: '0.84rem', sm: '0.78rem' },
      color: THEME.inkSubtle,
      '&.Mui-focused': { color: THEME.accent },
    },
  };

  const isSelectedClosed = selectedTicket?.status === 'Closed';

  return (
    <Paper
      elevation={0}
      sx={{
        bgcolor: THEME.surface,
        borderRadius: 2.5,
        border: `1px solid ${THEME.border}`,
        overflow: 'hidden',
        width: '100%',
        maxWidth: '100%',
        boxShadow: '0 4px 20px -4px rgba(24, 24, 27, 0.06)',
      }}
    >
      {/* Crisp Workspace Header */}
      <Box
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 1.5,
          bgcolor: THEME.ink,
          color: THEME.surface,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1.25,
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 36,
              height: 36,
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
            <Headphones size={18} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography
                variant="subtitle1"
                sx={{
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  letterSpacing: '-0.01em',
                  color: THEME.surface,
                }}
                noWrap
              >
                Support Desk
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: totalUnread > 0 ? THEME.accentText : 'rgba(255,255,255,0.65)',
                }}
              >
                · {tickets.length} tickets
                {totalUnread > 0 ? ` · ${totalUnread} unread` : ''}
              </Typography>
            </Stack>
            <Typography
              variant="caption"
              sx={{
                color: 'rgba(255, 255, 255, 0.65)',
                display: { xs: 'none', sm: 'block' },
                fontSize: '0.72rem',
              }}
            >
              Customer messages, agent assignment &amp; order resolution
            </Typography>
          </Box>
        </Stack>

        <Button
          size="small"
          variant="outlined"
          startIcon={
            loadingTickets ? <CircularProgress size={13} color="inherit" /> : <RefreshCw size={13} />
          }
          onClick={() => fetchTickets()}
          disabled={loadingTickets}
          sx={{
            borderColor: 'rgba(255, 255, 255, 0.22)',
            color: THEME.surface,
            fontWeight: 600,
            fontSize: '0.78rem',
            textTransform: 'none',
            whiteSpace: 'nowrap',
            borderRadius: 1.5,
            px: 1.5,
            '&:hover': {
              borderColor: 'rgba(255, 255, 255, 0.45)',
              bgcolor: 'rgba(255, 255, 255, 0.08)',
            },
          }}
        >
          Refresh
        </Button>
      </Box>

      {error && (
        <Alert
          severity="error"
          onClose={() => setError('')}
          sx={{ borderRadius: 0, py: 0.5, borderBottom: `1px solid ${THEME.border}` }}
        >
          {error}
        </Alert>
      )}
      {notice && (
        <Alert
          severity="success"
          onClose={() => setNotice('')}
          sx={{ borderRadius: 0, py: 0.5, borderBottom: `1px solid ${THEME.border}` }}
        >
          {notice}
        </Alert>
      )}

      {/* Master / Detail Split Workspace */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '330px minmax(0, 1fr)' },
          height: { xs: 'calc(100dvh - 200px)', md: 'min(74dvh, 640px)' },
          minHeight: { xs: 440, md: 520 },
          overflow: 'hidden',
        }}
      >
        {/* Left Sidebar: Search, Filters & Ticket Queue */}
        <Box
          sx={{
            display: { xs: mobileShowChat ? 'none' : 'flex', md: 'flex' },
            flexDirection: 'column',
            minWidth: 0,
            minHeight: 0,
            borderRight: { md: `1px solid ${THEME.border}` },
            bgcolor: THEME.surface,
          }}
        >
          <Box
            sx={{
              p: 1.5,
              borderBottom: `1px solid ${THEME.border}`,
              bgcolor: THEME.surfaceSubtle,
              flexShrink: 0,
            }}
          >
            <TextField
              size="small"
              fullWidth
              placeholder="Search name, phone, ticket, order..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <Search size={15} color={THEME.inkSubtle} style={{ marginRight: 8 }} />
                ),
              }}
              sx={{ ...fieldSx, mb: 1.1 }}
            />

            {/* Segmented Filter Bar (No Pill Spam) */}
            <Box
              sx={{
                display: 'flex',
                gap: 0.5,
                overflowX: 'auto',
                pb: 0.25,
                '&::-webkit-scrollbar': { height: 0 },
              }}
            >
              {STATUS_OPTIONS.map((st) => {
                const active = statusFilter === st;
                return (
                  <Box
                    key={st}
                    component="button"
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    sx={{
                      px: 1.1,
                      py: 0.5,
                      borderRadius: 1.25,
                      border: `1px solid ${active ? THEME.ink : THEME.border}`,
                      bgcolor: active ? THEME.ink : THEME.surface,
                      color: active ? THEME.surface : THEME.inkMuted,
                      fontSize: '0.72rem',
                      fontWeight: active ? 600 : 500,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 140ms ease',
                      '&:hover': {
                        borderColor: active ? THEME.ink : THEME.borderStrong,
                        color: active ? THEME.surface : THEME.ink,
                      },
                    }}
                  >
                    {st}
                  </Box>
                );
              })}
            </Box>
          </Box>

          {/* Ticket Queue List */}
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {loadingTickets && tickets.length === 0 ? (
              <Box sx={{ py: 7, textAlign: 'center' }}>
                <CircularProgress size={22} sx={{ color: THEME.accent }} />
                <Typography
                  variant="caption"
                  display="block"
                  sx={{ mt: 1, color: THEME.inkSubtle }}
                >
                  Loading tickets...
                </Typography>
              </Box>
            ) : tickets.length === 0 ? (
              <Box sx={{ py: 7, px: 3, textAlign: 'center' }}>
                <MessageSquare size={26} color={THEME.inkSubtle} style={{ marginBottom: 8 }} />
                <Typography variant="body2" fontWeight={600} sx={{ color: THEME.ink }}>
                  No tickets found
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ color: THEME.inkSubtle, display: 'block', mt: 0.4, mb: 1.5 }}
                >
                  Try clearing your search or switching status filters.
                </Typography>
                {(searchQuery || statusFilter !== 'All') && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('All');
                    }}
                    sx={{
                      textTransform: 'none',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: THEME.ink,
                      borderColor: THEME.borderStrong,
                      borderRadius: 1.5,
                    }}
                  >
                    Clear Filters
                  </Button>
                )}
              </Box>
            ) : (
              tickets.map((t) => {
                const isSelected = t.ticketId === selectedTicketId;
                const lastMsg = t.messages.length > 0 ? t.messages[t.messages.length - 1] : null;
                const stStyle = getStatusStyle(t.status || 'Open');
                const unread = Number(t.unreadForAdmin || 0);

                return (
                  <Box
                    key={t.ticketId}
                    onClick={() => handleSelectTicket(t)}
                    sx={{
                      px: 1.75,
                      py: 1.35,
                      cursor: 'pointer',
                      borderBottom: `1px solid ${THEME.border}`,
                      bgcolor: isSelected ? THEME.surfaceActive : 'transparent',
                      transition: 'background-color 140ms ease',
                      '&:hover': {
                        bgcolor: isSelected ? THEME.surfaceActive : THEME.surfaceSubtle,
                      },
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="flex-start"
                      spacing={1}
                    >
                      <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
                        <Avatar
                          sx={{
                            width: 34,
                            height: 34,
                            bgcolor: isSelected ? THEME.ink : THEME.canvas,
                            color: isSelected ? THEME.surface : THEME.ink,
                            border: `1px solid ${THEME.border}`,
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          {(t.customerName || 'C')[0].toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Typography
                              variant="subtitle2"
                              fontWeight={600}
                              noWrap
                              sx={{ color: THEME.ink, fontSize: '0.85rem' }}
                            >
                              {t.customerName}
                            </Typography>
                            {unread > 0 && (
                              <Box
                                sx={{
                                  minWidth: 18,
                                  height: 18,
                                  px: 0.6,
                                  borderRadius: 1,
                                  bgcolor: THEME.accent,
                                  color: THEME.surface,
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  fontVariantNumeric: 'tabular-nums',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {unread}
                              </Box>
                            )}
                          </Stack>
                          <Typography
                            variant="caption"
                            noWrap
                            sx={{
                              color: THEME.inkSubtle,
                              display: 'block',
                              fontSize: '0.71rem',
                              fontFamily:
                                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                            }}
                          >
                            {t.ticketId} · {t.phone}
                          </Typography>
                        </Box>
                      </Stack>

                      <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                        <Typography
                          component="span"
                          sx={{
                            display: 'inline-block',
                            px: 0.75,
                            py: 0.2,
                            borderRadius: 1,
                            fontSize: '0.67rem',
                            fontWeight: 600,
                            color: stStyle.color,
                            bgcolor: stStyle.bgcolor,
                          }}
                        >
                          {t.status || 'Open'}
                        </Typography>
                        {lastMsg?.createdAt && (
                          <Typography
                            variant="caption"
                            sx={{
                              display: 'block',
                              mt: 0.25,
                              fontSize: '0.64rem',
                              color: THEME.inkSubtle,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {formatTime(lastMsg.createdAt)}
                          </Typography>
                        )}
                      </Box>
                    </Stack>

                    {lastMsg && (
                      <Typography
                        variant="caption"
                        noWrap
                        sx={{
                          mt: 0.65,
                          display: 'block',
                          fontSize: '0.75rem',
                          color: unread > 0 ? THEME.ink : THEME.inkMuted,
                          fontWeight: unread > 0 ? 600 : 400,
                        }}
                      >
                        {lastMsg.senderName}: {lastMsg.text}
                      </Typography>
                    )}
                  </Box>
                );
              })
            )}
          </Box>
        </Box>

        {/* Right Detail Pane: Active Conversation */}
        <Box
          sx={{
            display: { xs: mobileShowChat ? 'flex' : 'none', md: 'flex' },
            flexDirection: 'column',
            minWidth: 0,
            minHeight: 0,
            bgcolor: THEME.canvas,
          }}
        >
          {!selectedTicket ? (
            <Box
              sx={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                p: 4,
                textAlign: 'center',
              }}
            >
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 2,
                  bgcolor: THEME.surface,
                  border: `1px solid ${THEME.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mb: 1.5,
                  color: THEME.inkSubtle,
                }}
              >
                <MessageSquare size={20} />
              </Box>
              <Typography variant="subtitle1" fontWeight={600} sx={{ color: THEME.ink }}>
                Select a conversation
              </Typography>
              <Typography variant="body2" sx={{ color: THEME.inkSubtle, maxWidth: 340, mt: 0.5 }}>
                Choose a ticket from the queue to inspect order context, assign an agent, or reply
                in real time.
              </Typography>
            </Box>
          ) : (
            <>
              {/* Customer Context + Controls Toolbar */}
              <Box
                sx={{
                  px: { xs: 1.5, sm: 2.25 },
                  py: 1.35,
                  bgcolor: THEME.surface,
                  borderBottom: `1px solid ${THEME.border}`,
                  display: 'flex',
                  flexDirection: { xs: 'column', lg: 'row' },
                  justifyContent: 'space-between',
                  alignItems: { xs: 'stretch', lg: 'center' },
                  gap: 1.25,
                  flexShrink: 0,
                }}
              >
                <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ minWidth: 0 }}>
                  <IconButton
                    size="small"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Back to tickets"
                    sx={{
                      display: { xs: 'inline-flex', md: 'none' },
                      mt: 0.2,
                      bgcolor: THEME.canvas,
                      color: THEME.ink,
                      border: `1px solid ${THEME.border}`,
                    }}
                  >
                    <ArrowLeft size={16} />
                  </IconButton>

                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Typography
                        variant="subtitle1"
                        fontWeight={700}
                        noWrap
                        sx={{ color: THEME.ink, fontSize: '0.96rem' }}
                      >
                        {selectedTicket.customerName}
                      </Typography>

                      <Tooltip title={copiedId ? 'Copied' : 'Copy Ticket ID'}>
                        <Box
                          component="button"
                          type="button"
                          onClick={() => handleCopyTicketId(selectedTicket.ticketId)}
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.45,
                            px: 0.75,
                            py: 0.2,
                            borderRadius: 1,
                            border: `1px solid ${THEME.border}`,
                            bgcolor: THEME.surfaceSubtle,
                            cursor: 'pointer',
                            fontFamily:
                              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                            fontSize: '0.71rem',
                            fontWeight: 600,
                            color: THEME.inkMuted,
                            '&:hover': { borderColor: THEME.borderStrong, color: THEME.ink },
                          }}
                        >
                          <span>{selectedTicket.ticketId}</span>
                          {copiedId ? (
                            <Check size={11} color={THEME.success} />
                          ) : (
                            <Copy size={11} style={{ opacity: 0.6 }} />
                          )}
                        </Box>
                      </Tooltip>
                    </Stack>

                    {/* Unboxed Metadata Strip */}
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      flexWrap="wrap"
                      useFlexGap
                      sx={{ mt: 0.4, fontSize: '0.74rem', color: THEME.inkSubtle }}
                    >
                      <Box
                        component="a"
                        href={`tel:${selectedTicket.phone}`}
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.4,
                          color: THEME.inkMuted,
                          textDecoration: 'none',
                          '&:hover': { color: THEME.accent, textDecoration: 'underline' },
                        }}
                      >
                        <Phone size={12} />
                        <span>{selectedTicket.phone}</span>
                      </Box>

                      {selectedTicket.trackingId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <Stack direction="row" spacing={0.4} alignItems="center">
                            <Package size={12} color={THEME.accent} />
                            <Typography
                              component="span"
                              sx={{
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                color: THEME.accent,
                                fontFamily:
                                  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                              }}
                            >
                              {selectedTicket.trackingId}
                            </Typography>
                          </Stack>
                        </>
                      )}

                      <span aria-hidden="true">·</span>
                      <Typography component="span" sx={{ fontSize: '0.73rem', color: THEME.inkMuted }}>
                        Agent:{' '}
                        <strong style={{ color: THEME.ink }}>
                          {selectedTicket.assignedAgent?.name || 'Unassigned'}
                        </strong>
                      </Typography>
                    </Stack>
                  </Box>
                </Stack>

                {/* Status & Agent Actions */}
                <Stack
                  direction="row"
                  spacing={0.85}
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                >
                  <FormControl size="small" sx={{ minWidth: 112, ...fieldSx }}>
                    <InputLabel id="admin-ticket-status">Status</InputLabel>
                    <Select
                      labelId="admin-ticket-status"
                      label="Status"
                      value={selectedTicket.status || 'Open'}
                      disabled={updatingMeta}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      sx={{ fontWeight: 600 }}
                    >
                      {STATUS_OPTIONS.filter((s) => s !== 'All').map((st) => (
                        <MenuItem key={st} value={st}>
                          {st}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  {agents.length > 0 ? (
                    <FormControl size="small" sx={{ minWidth: 132, ...fieldSx }}>
                      <InputLabel id="admin-assign-agent">Agent</InputLabel>
                      <Select
                        labelId="admin-assign-agent"
                        label="Agent"
                        value={validAgentSelectValue}
                        onChange={(e) => {
                          const idVal = e.target.value;
                          setSelectedAgentId(idVal);
                          const found = agents.find(
                            (a) => String(a._id || a.id) === String(idVal)
                          );
                          if (found?.name) setAgentNameInput(found.name);
                        }}
                      >
                        {agents.map((ag) => {
                          const idVal = String(ag._id || ag.id);
                          return (
                            <MenuItem key={idVal} value={idVal}>
                              {ag.name}
                            </MenuItem>
                          );
                        })}
                      </Select>
                    </FormControl>
                  ) : (
                    <TextField
                      size="small"
                      placeholder="Agent name"
                      value={agentNameInput}
                      onChange={(e) => setAgentNameInput(e.target.value)}
                      sx={{ width: 126, ...fieldSx }}
                    />
                  )}

                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<UserCheck size={14} />}
                    onClick={handleAssignAgent}
                    disabled={updatingMeta}
                    sx={{
                      borderColor: THEME.borderStrong,
                      color: THEME.ink,
                      bgcolor: THEME.surface,
                      fontWeight: 600,
                      fontSize: '0.78rem',
                      textTransform: 'none',
                      whiteSpace: 'nowrap',
                      borderRadius: 1.5,
                      '&:hover': { borderColor: THEME.ink, bgcolor: THEME.surfaceSubtle },
                    }}
                  >
                    Assign
                  </Button>

                  {selectedTicket.status !== 'Resolved' && (
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<CheckCircle2 size={14} />}
                      onClick={() => handleStatusChange('Resolved')}
                      disabled={updatingMeta}
                      sx={{
                        bgcolor: THEME.success,
                        color: THEME.surface,
                        fontWeight: 600,
                        fontSize: '0.78rem',
                        textTransform: 'none',
                        whiteSpace: 'nowrap',
                        borderRadius: 1.5,
                        boxShadow: 'none',
                        '&:hover': { bgcolor: '#166534', boxShadow: 'none' },
                      }}
                    >
                      Resolve
                    </Button>
                  )}
                </Stack>
              </Box>

              {/* Conversation Thread */}
              <Box
                sx={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  px: { xs: 1.5, sm: 2.25 },
                  py: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.25,
                }}
              >
                {selectedTicket.messages.length === 0 ? (
                  <Box sx={{ py: 6, textAlign: 'center' }}>
                    <Typography variant="body2" fontWeight={600} sx={{ color: THEME.inkMuted }}>
                      No messages in this ticket yet.
                    </Typography>
                  </Box>
                ) : (
                  selectedTicket.messages.map((m, idx) => {
                    const key = m._id || m.id || `${idx}-${m.createdAt || ''}`;
                    if (m.senderType === 'system') {
                      return (
                        <Typography
                          key={key}
                          variant="caption"
                          sx={{
                            textAlign: 'center',
                            color: THEME.inkSubtle,
                            py: 0.4,
                            fontSize: '0.71rem',
                          }}
                        >
                          {m.text}
                        </Typography>
                      );
                    }

                    const isStaff = m.senderType === 'admin' || m.senderType === 'agent';

                    return (
                      <Box
                        key={key}
                        sx={{
                          alignSelf: isStaff ? 'flex-end' : 'flex-start',
                          maxWidth: { xs: '86%', sm: '76%' },
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isStaff ? 'flex-end' : 'flex-start',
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
                              fontSize: '0.68rem',
                              color: THEME.inkMuted,
                            }}
                          >
                            {m.senderName || (isStaff ? adminName : selectedTicket.customerName)}
                          </Typography>
                          {m.createdAt && (
                            <Typography
                              variant="caption"
                              sx={{
                                fontSize: '0.65rem',
                                color: THEME.inkSubtle,
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {formatTime(m.createdAt)}
                            </Typography>
                          )}
                        </Stack>

                        <Box
                          sx={{
                            px: 1.55,
                            py: 1,
                            borderRadius: isStaff ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                            bgcolor: isStaff ? THEME.accent : THEME.surface,
                            color: isStaff ? THEME.surface : THEME.ink,
                            border: isStaff ? 'none' : `1px solid ${THEME.border}`,
                            boxShadow: isStaff
                              ? '0 2px 6px rgba(154, 52, 18, 0.16)'
                              : '0 1px 2px rgba(24, 24, 27, 0.04)',
                          }}
                        >
                          <Typography
                            variant="body2"
                            sx={{
                              fontSize: '0.84rem',
                              lineHeight: 1.48,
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

              {/* Quick Replies + Composer */}
              {isSelectedClosed ? (
                <Box
                  sx={{
                    px: 2,
                    py: 1.4,
                    bgcolor: THEME.surface,
                    borderTop: `1px solid ${THEME.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                    flexShrink: 0,
                  }}
                >
                  <Typography variant="caption" sx={{ color: THEME.inkMuted, fontWeight: 500 }}>
                    This ticket is Closed. Reopen it to send another message.
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<RotateCcw size={13} />}
                    onClick={() => handleStatusChange('Open')}
                    disabled={updatingMeta}
                    sx={{
                      textTransform: 'none',
                      fontWeight: 600,
                      fontSize: '0.78rem',
                      color: THEME.ink,
                      borderColor: THEME.borderStrong,
                      borderRadius: 1.5,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Reopen Ticket
                  </Button>
                </Box>
              ) : (
                <Box
                  sx={{
                    bgcolor: THEME.surface,
                    borderTop: `1px solid ${THEME.border}`,
                    p: { xs: 1.25, sm: 1.5 },
                    flexShrink: 0,
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={0.65}
                    sx={{ overflowX: 'auto', pb: 1, maxWidth: '100%' }}
                  >
                    {QUICK_ADMIN_REPLIES.map((qr) => (
                      <Box
                        key={qr}
                        component="button"
                        type="button"
                        onClick={() => setReplyText(qr)}
                        sx={{
                          flexShrink: 0,
                          px: 1.15,
                          py: 0.5,
                          borderRadius: 1.5,
                          border: `1px solid ${THEME.border}`,
                          bgcolor: THEME.surfaceSubtle,
                          color: THEME.inkMuted,
                          fontSize: '0.72rem',
                          fontWeight: 500,
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          transition: 'border-color 140ms ease, color 140ms ease',
                          '&:hover': {
                            borderColor: THEME.borderStrong,
                            color: THEME.ink,
                            bgcolor: THEME.canvas,
                          },
                        }}
                      >
                        {qr}
                      </Box>
                    ))}
                  </Stack>

                  <Box
                    component="form"
                    onSubmit={sendAdminReply}
                    sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}
                  >
                    <TextField
                      size="small"
                      fullWidth
                      multiline
                      maxRows={4}
                      placeholder={`Reply to ${selectedTicket.customerName}...`}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          if (replyText.trim() && !sendingReply) {
                            sendReplyMessage(replyText);
                          }
                        }
                      }}
                      disabled={sendingReply}
                      sx={fieldSx}
                    />
                    <Button
                      type="submit"
                      variant="contained"
                      disabled={sendingReply || !replyText.trim()}
                      endIcon={
                        sendingReply ? (
                          <CircularProgress size={15} color="inherit" />
                        ) : (
                          <Send size={14} />
                        )
                      }
                      sx={{
                        px: { xs: 1.75, sm: 2.25 },
                        py: 0.95,
                        height: 38,
                        flexShrink: 0,
                        borderRadius: 1.75,
                        fontWeight: 600,
                        fontSize: '0.82rem',
                        textTransform: 'none',
                        whiteSpace: 'nowrap',
                        bgcolor: THEME.accent,
                        color: THEME.surface,
                        boxShadow: 'none',
                        '&:hover': { bgcolor: THEME.accentHover, boxShadow: 'none' },
                      }}
                    >
                      Send
                    </Button>
                  </Box>
                </Box>
              )}
            </>
          )}
        </Box>
      </Box>
    </Paper>
  );
}