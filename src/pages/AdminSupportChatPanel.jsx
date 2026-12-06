import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Stack,
  Chip,
  Avatar,
  Divider,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress,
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
  Coffee,
} from 'lucide-react';
import { http, socket as defaultSocket } from '../services/api';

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
  adminBubble: '#9A3412',
  userBubble: '#FFFDF9',
};

const STATUS_OPTIONS = ['All', 'Open', 'Assigned', 'Resolved', 'Closed'];

const QUICK_ADMIN_REPLIES = [
  'Namaste! Aapka order kulhad kitchen mein fresh prepare ho raha hai.',
  'Aapki UPI payment verify ho gayi hai, delivery partner jaldi nikalega.',
  'Kripya apna exact landmark ya order ID share karein.',
  'Aapka issue resolve kar diya gaya hai. Kuch aur madad chahiye?',
];

function getStatusBadgeStyle(status) {
  switch (status) {
    case 'Open':
      return { bgcolor: '#FEF3C7', color: '#92400E', border: '#F59E0B' };
    case 'Assigned':
      return { bgcolor: '#FFEDD5', color: '#9A3412', border: '#FB923C' };
    case 'Resolved':
      return { bgcolor: '#DCFCE7', color: '#166534', border: '#4ADE80' };
    case 'Closed':
      return { bgcolor: '#F3F4F6', color: '#374151', border: '#D1D5DB' };
    default:
      return { bgcolor: THEME.warm, color: THEME.muted, border: THEME.border };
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

function normalizeTicket(raw) {
  if (!raw || !raw.ticketId) return null;
  return {
    ...raw,
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    unreadForAdmin: Number(raw.unreadForAdmin || 0),
  };
}

export default function AdminSupportChatPanel({
  socket: externalSocket,
  adminName = 'Tapri Admin',
  agents = [],
}) {
  const activeSocket = externalSocket || defaultSocket;

  const [tickets, setTickets] = useState([]);
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [replyText, setReplyText] = useState('');
  const [agentNameInput, setAgentNameInput] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');

  const [loadingTickets, setLoadingTickets] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const messagesEndRef = useRef(null);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.ticketId === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  const fetchTickets = useCallback(
    async (opts = {}) => {
      const qVal = opts.q !== undefined ? opts.q : searchQuery;
      const stVal = opts.status !== undefined ? opts.status : statusFilter;

      setLoadingTickets(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (qVal.trim()) params.set('q', qVal.trim());
        if (stVal && stVal !== 'All') params.set('status', stVal);

        const queryString = params.toString();
        const res = await http.get(`/support/admin/tickets${queryString ? `?${queryString}` : ''}`);
        const list = Array.isArray(res?.tickets)
          ? res.tickets.map(normalizeTicket).filter(Boolean)
          : [];
        setTickets(list);

        if (list.length > 0) {
          setSelectedTicketId((prev) =>
            prev && list.some((item) => item.ticketId === prev) ? prev : list[0].ticketId
          );
        } else {
          setSelectedTicketId('');
        }
      } catch (err) {
        setError(err?.message || 'Tickets load nahi ho paye.');
      } finally {
        setLoadingTickets(false);
      }
    },
    [searchQuery, statusFilter]
  );

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const markTicketAsRead = useCallback(async (ticketId) => {
    if (!ticketId) return;
    try {
      const res = await http.patch(`/support/admin/tickets/${encodeURIComponent(ticketId)}/status`, {
        markRead: true,
      });
      const updated = normalizeTicket(res?.ticket);
      if (updated) {
        setTickets((prev) => prev.map((t) => (t.ticketId === updated.ticketId ? updated : t)));
      }
    } catch {
      // ignore read sync error
    }
  }, []);

  const handleSelectTicket = (ticket) => {
    if (!ticket?.ticketId) return;
    setSelectedTicketId(ticket.ticketId);
    setError('');
    setNotice('');
    setAgentNameInput(
      ticket.assignedAgent?.name && ticket.assignedAgent.name !== 'Unassigned'
        ? ticket.assignedAgent.name
        : ''
    );
    setSelectedAgentId(ticket.assignedAgent?.agentId || '');

    if (Number(ticket.unreadForAdmin || 0) > 0) {
      markTicketAsRead(ticket.ticketId);
    }
  };

  useEffect(() => {
    if (!activeSocket) return;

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
      const rawTicket = payload?.ticket || payload;
      const incoming = normalizeTicket(rawTicket);
      if (!incoming) return;

      setTickets((prev) => {
        const idx = prev.findIndex((item) => item.ticketId === incoming.ticketId);
        let nextList;
        if (idx >= 0) {
          nextList = [...prev];
          nextList[idx] = incoming;
        } else {
          nextList = [incoming, ...prev];
        }
        return nextList.sort(
          (a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
        );
      });

      setSelectedTicketId((currId) => currId || incoming.ticketId);
    };

    activeSocket.on('support:ticket_created', upsertTicketFromSocket);
    activeSocket.on('support:new_message', upsertTicketFromSocket);
    activeSocket.on('support:agent_assigned', upsertTicketFromSocket);
    activeSocket.on('support:ticket_updated', upsertTicketFromSocket);

    return () => {
      activeSocket.off('connect', joinAdminRoom);
      activeSocket.off('support:ticket_created', upsertTicketFromSocket);
      activeSocket.off('support:new_message', upsertTicketFromSocket);
      activeSocket.off('support:agent_assigned', upsertTicketFromSocket);
      activeSocket.off('support:ticket_updated', upsertTicketFromSocket);
    };
  }, [activeSocket]);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(rafId);
  }, [selectedTicket?.messages?.length, selectedTicketId]);

  const sendAdminReply = async (e) => {
    e.preventDefault();
    if (!selectedTicket?.ticketId || !replyText.trim() || sendingReply) return;

    setError('');
    setNotice('');
    setSendingReply(true);
    try {
      const res = await http.post(
        `/support/tickets/${encodeURIComponent(selectedTicket.ticketId)}/messages`,
        {
          senderType: 'admin',
          senderName: adminName,
          text: replyText.trim(),
        }
      );
      const updated = normalizeTicket(res?.ticket);
      if (updated) {
        setTickets((prev) => prev.map((t) => (t.ticketId === updated.ticketId ? updated : t)));
      }
      setReplyText('');
    } catch (err) {
      setError(err?.message || 'Reply bhejne mein error aaya.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleAssignAgent = async () => {
    if (!selectedTicket?.ticketId) return;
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
      const updated = normalizeTicket(res?.ticket);
      if (updated) {
        setTickets((prev) => prev.map((t) => (t.ticketId === updated.ticketId ? updated : t)));
      }
      setNotice(`Agent "${finalName}" assigned.`);
    } catch (err) {
      setError(err?.message || 'Agent assign nahi ho paya.');
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selectedTicket?.ticketId || !newStatus) return;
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
      const updated = normalizeTicket(res?.ticket);
      if (updated) {
        setTickets((prev) => prev.map((t) => (t.ticketId === updated.ticketId ? updated : t)));
      }
      setNotice(`Status updated to ${newStatus}.`);
    } catch (err) {
      setError(err?.message || 'Status update nahi ho paya.');
    } finally {
      setUpdatingMeta(false);
    }
  };

  const totalUnread = useMemo(
    () => tickets.reduce((sum, t) => sum + Number(t.unreadForAdmin || 0), 0),
    [tickets]
  );

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: THEME.white,
      borderRadius: 2.25,
      fontSize: '0.84rem',
      '& fieldset': { borderColor: THEME.border },
      '&:hover fieldset': { borderColor: THEME.amber },
      '&.Mui-focused fieldset': { borderColor: THEME.terracotta },
    },
    '& .MuiInputLabel-root': {
      fontSize: '0.82rem',
      color: THEME.muted,
      '&.Mui-focused': { color: THEME.terracotta },
    },
  };

  return (
    <Paper
      elevation={0}
      sx={{
        bgcolor: THEME.cream,
        borderRadius: 3.5,
        border: `1px solid ${THEME.border}`,
        overflow: 'hidden',
      }}
    >
      {/* Top Bar */}
      <Box
        sx={{
          px: { xs: 2, sm: 2.75 },
          py: 1.75,
          bgcolor: THEME.espresso,
          color: THEME.white,
          borderBottom: `2px solid ${THEME.amber}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1.5,
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              bgcolor: THEME.terracotta,
              color: THEME.white,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Coffee size={18} />
          </Box>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="subtitle1" fontWeight={700}>
                Support Inbox
              </Typography>
              <Chip
                size="small"
                label={`${totalUnread} unread`}
                sx={{
                  height: 20,
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  bgcolor: totalUnread > 0 ? THEME.amber : 'rgba(255,253,249,0.14)',
                  color: totalUnread > 0 ? THEME.espresso : THEME.white,
                }}
              />
            </Stack>
            <Typography variant="caption" sx={{ color: '#E7D3BE' }}>
              Live customer messages, agent assignment &amp; order support
            </Typography>
          </Box>
        </Stack>

        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshCw size={14} />}
          onClick={() => fetchTickets()}
          disabled={loadingTickets}
          sx={{
            borderColor: 'rgba(255,253,249,0.28)',
            color: THEME.white,
            fontWeight: 700,
            textTransform: 'none',
            borderRadius: 2,
            '&:hover': { borderColor: THEME.amber, bgcolor: 'rgba(255,253,249,0.08)' },
          }}
        >
          Refresh
        </Button>
      </Box>

      {error && (
        <Alert severity="error" onClose={() => setError('')} sx={{ borderRadius: 0, py: 0.6 }}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" onClose={() => setNotice('')} sx={{ borderRadius: 0, py: 0.6 }}>
          {notice}
        </Alert>
      )}

      {/* Split Inbox & Chat Workspace */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '330px 1fr' },
          minHeight: 540,
        }}
      >
        {/* Left List */}
        <Box
          sx={{
            borderRight: { md: `1px solid ${THEME.border}` },
            borderBottom: { xs: `1px solid ${THEME.border}`, md: 'none' },
            bgcolor: THEME.white,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box sx={{ p: 1.75, borderBottom: `1px solid ${THEME.border}` }}>
            <TextField
              size="small"
              fullWidth
              placeholder="Search name, phone, ticket, order..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <Search size={15} color={THEME.muted} style={{ marginRight: 8 }} />
                ),
              }}
              sx={{ ...fieldSx, mb: 1.1 }}
            />

            <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
              {STATUS_OPTIONS.map((st) => {
                const active = statusFilter === st;
                return (
                  <Chip
                    key={st}
                    size="small"
                    label={st}
                    clickable
                    onClick={() => setStatusFilter(st)}
                    sx={{
                      height: 24,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      bgcolor: active ? THEME.terracotta : THEME.warm,
                      color: active ? THEME.white : THEME.espresso,
                      border: `1px solid ${active ? THEME.terracotta : THEME.border}`,
                    }}
                  />
                );
              })}
            </Stack>
          </Box>

          <Box sx={{ flex: 1, overflowY: 'auto', maxHeight: { xs: 270, md: 520 } }}>
            {loadingTickets && tickets.length === 0 ? (
              <Box sx={{ py: 6, textAlign: 'center' }}>
                <CircularProgress size={22} sx={{ color: THEME.terracotta }} />
              </Box>
            ) : tickets.length === 0 ? (
              <Box sx={{ py: 6, px: 2, textAlign: 'center' }}>
                <MessageSquare size={26} color={THEME.muted} style={{ marginBottom: 6 }} />
                <Typography variant="body2" fontWeight={700} sx={{ color: THEME.espresso }}>
                  No tickets found
                </Typography>
                <Typography variant="caption" sx={{ color: THEME.muted }}>
                  Try changing search or status filter.
                </Typography>
              </Box>
            ) : (
              tickets.map((t) => {
                const isSelected = t.ticketId === selectedTicketId;
                const lastMsg = t.messages.length > 0 ? t.messages[t.messages.length - 1] : null;
                const badge = getStatusBadgeStyle(t.status);
                const unread = Number(t.unreadForAdmin || 0);

                return (
                  <Box
                    key={t.ticketId}
                    onClick={() => handleSelectTicket(t)}
                    sx={{
                      px: 1.75,
                      py: 1.4,
                      cursor: 'pointer',
                      borderBottom: `1px solid ${THEME.border}`,
                      bgcolor: isSelected ? THEME.warm : 'transparent',
                      borderLeft: isSelected
                        ? `3px solid ${THEME.terracotta}`
                        : '3px solid transparent',
                      '&:hover': { bgcolor: THEME.warm },
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
                        <Avatar
                          sx={{
                            width: 34,
                            height: 34,
                            bgcolor: THEME.warm,
                            color: THEME.terracotta,
                            border: `1px solid ${THEME.border}`,
                            fontSize: '0.82rem',
                            fontWeight: 700,
                          }}
                        >
                          {(t.customerName || 'C')[0].toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Typography
                              variant="subtitle2"
                              fontWeight={700}
                              noWrap
                              sx={{ color: THEME.espresso }}
                            >
                              {t.customerName}
                            </Typography>
                            {unread > 0 && (
                              <Box
                                sx={{
                                  px: 0.7,
                                  py: 0.1,
                                  borderRadius: 99,
                                  bgcolor: THEME.terracotta,
                                  color: THEME.white,
                                  fontSize: '0.64rem',
                                  fontWeight: 700,
                                }}
                              >
                                {unread}
                              </Box>
                            )}
                          </Stack>
                          <Typography variant="caption" noWrap sx={{ color: THEME.muted, display: 'block' }}>
                            {t.ticketId} • {t.phone}
                          </Typography>
                        </Box>
                      </Stack>

                      <Chip
                        size="small"
                        label={t.status || 'Open'}
                        sx={{
                          height: 20,
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          bgcolor: badge.bgcolor,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                        }}
                      />
                    </Stack>

                    {lastMsg && (
                      <Typography
                        variant="caption"
                        noWrap
                        sx={{
                          mt: 0.6,
                          display: 'block',
                          color: unread > 0 ? THEME.espresso : THEME.muted,
                          fontWeight: unread > 0 ? 700 : 400,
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

        {/* Right Conversation Pane */}
        <Box sx={{ display: 'flex', flexDirection: 'column', bgcolor: THEME.cream }}>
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
              <Typography variant="subtitle1" fontWeight={700} sx={{ color: THEME.espresso }}>
                Select a support ticket
              </Typography>
              <Typography variant="body2" sx={{ color: THEME.muted, maxWidth: 340, mt: 0.5 }}>
                Choose a customer conversation from the left to assign an agent, update status, or reply live.
              </Typography>
            </Box>
          ) : (
            <>
              {/* Customer & Controls Header */}
              <Box
                sx={{
                  px: 2,
                  py: 1.5,
                  bgcolor: THEME.white,
                  borderBottom: `1px solid ${THEME.border}`,
                  display: 'flex',
                  flexDirection: { xs: 'column', lg: 'row' },
                  justifyContent: 'space-between',
                  alignItems: { xs: 'flex-start', lg: 'center' },
                  gap: 1.5,
                }}
              >
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography variant="subtitle1" fontWeight={700} sx={{ color: THEME.espresso }}>
                      {selectedTicket.customerName}
                    </Typography>
                    <Chip
                      size="small"
                      label={selectedTicket.ticketId}
                      sx={{
                        height: 21,
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        bgcolor: THEME.warm,
                        color: THEME.terracotta,
                      }}
                    />
                  </Stack>

                  <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.35 }}>
                    <Stack direction="row" spacing={0.4} alignItems="center">
                      <Phone size={12} color={THEME.muted} />
                      <Typography variant="caption" sx={{ color: THEME.muted }}>
                        {selectedTicket.phone}
                      </Typography>
                    </Stack>
                    {selectedTicket.trackingId && (
                      <Stack direction="row" spacing={0.4} alignItems="center">
                        <Package size={12} color={THEME.terracotta} />
                        <Typography variant="caption" fontWeight={700} sx={{ color: THEME.terracotta }}>
                          {selectedTicket.trackingId}
                        </Typography>
                      </Stack>
                    )}
                    <Typography variant="caption" sx={{ color: THEME.muted }}>
                      Assigned: <strong>{selectedTicket.assignedAgent?.name || 'Unassigned'}</strong>
                    </Typography>
                  </Stack>
                </Box>

                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <FormControl size="small" sx={{ minWidth: 118, ...fieldSx }}>
                    <InputLabel id="admin-ticket-status">Status</InputLabel>
                    <Select
                      labelId="admin-ticket-status"
                      label="Status"
                      value={selectedTicket.status || 'Open'}
                      disabled={updatingMeta}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      sx={{ fontWeight: 700 }}
                    >
                      {STATUS_OPTIONS.filter((s) => s !== 'All').map((st) => (
                        <MenuItem key={st} value={st}>
                          {st}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  {agents.length > 0 ? (
                    <FormControl size="small" sx={{ minWidth: 140, ...fieldSx }}>
                      <InputLabel id="admin-assign-agent">Agent</InputLabel>
                      <Select
                        labelId="admin-assign-agent"
                        label="Agent"
                        value={selectedAgentId}
                        onChange={(e) => {
                          const idVal = e.target.value;
                          setSelectedAgentId(idVal);
                          const found = agents.find((a) => String(a._id || a.id) === String(idVal));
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
                      sx={{ width: 135, ...fieldSx }}
                    />
                  )}

                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<UserCheck size={14} />}
                    onClick={handleAssignAgent}
                    disabled={updatingMeta}
                    sx={{
                      borderColor: THEME.terracotta,
                      color: THEME.terracotta,
                      fontWeight: 700,
                      textTransform: 'none',
                      borderRadius: 2,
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
                        bgcolor: '#15803D',
                        color: THEME.white,
                        fontWeight: 700,
                        textTransform: 'none',
                        borderRadius: 2,
                        boxShadow: 'none',
                        '&:hover': { bgcolor: '#166534', boxShadow: 'none' },
                      }}
                    >
                      Resolve
                    </Button>
                  )}
                </Stack>
              </Box>

              {/* Messages Thread */}
              <Box
                sx={{
                  flex: 1,
                  overflowY: 'auto',
                  p: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.15,
                  maxHeight: 340,
                }}
              >
                {selectedTicket.messages.map((m, idx) => {
                  const key = m._id || m.id || `${idx}-${m.createdAt || ''}`;
                  if (m.senderType === 'system') {
                    return (
                      <Typography
                        key={key}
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

                  const isStaff = m.senderType === 'admin' || m.senderType === 'agent';

                  return (
                    <Box
                      key={key}
                      sx={{
                        alignSelf: isStaff ? 'flex-end' : 'flex-start',
                        maxWidth: '78%',
                        px: 1.6,
                        py: 1,
                        borderRadius: isStaff ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                        bgcolor: isStaff ? THEME.adminBubble : THEME.userBubble,
                        color: isStaff ? THEME.white : THEME.espresso,
                        border: isStaff ? 'none' : `1px solid ${THEME.border}`,
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontWeight: 700,
                          fontSize: '0.68rem',
                          color: isStaff ? '#FDE68A' : THEME.terracotta,
                          display: 'block',
                          mb: 0.2,
                        }}
                      >
                        {m.senderName || (isStaff ? adminName : selectedTicket.customerName)}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{ fontSize: '0.84rem', lineHeight: 1.45, wordBreak: 'break-word' }}
                      >
                        {m.text}
                      </Typography>
                      {m.createdAt && (
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            textAlign: 'right',
                            fontSize: '0.62rem',
                            color: isStaff ? 'rgba(255,253,249,0.75)' : THEME.muted,
                            mt: 0.3,
                          }}
                        >
                          {formatTime(m.createdAt)}
                        </Typography>
                      )}
                    </Box>
                  );
                })}
                <div ref={messagesEndRef} />
              </Box>

              <Divider sx={{ borderColor: THEME.border }} />

              {/* Quick Replies + Reply Form */}
              <Box sx={{ bgcolor: THEME.white, p: 1.5 }}>
                <Stack direction="row" spacing={0.65} sx={{ overflowX: 'auto', pb: 1 }}>
                  {QUICK_ADMIN_REPLIES.map((qr) => (
                    <Chip
                      key={qr}
                      size="small"
                      label={qr}
                      clickable
                      onClick={() => setReplyText(qr)}
                      sx={{
                        flexShrink: 0,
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

                <Box
                  component="form"
                  onSubmit={sendAdminReply}
                  sx={{ display: 'flex', gap: 1, alignItems: 'center' }}
                >
                  <TextField
                    size="small"
                    fullWidth
                    placeholder={`Reply to ${selectedTicket.customerName}...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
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
                      px: 2.2,
                      py: 0.95,
                      borderRadius: 2.25,
                      fontWeight: 700,
                      textTransform: 'none',
                      bgcolor: THEME.terracotta,
                      color: THEME.white,
                      boxShadow: 'none',
                      '&:hover': { bgcolor: THEME.terracottaDark, boxShadow: 'none' },
                    }}
                  >
                    Send
                  </Button>
                </Box>
              </Box>
            </>
          )}
        </Box>
      </Box>
    </Paper>
  );
}