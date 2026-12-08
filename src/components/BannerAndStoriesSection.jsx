import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  Box,
  Typography,
  Button,
  IconButton,
  Chip,
  Dialog,
  TextField,
  MenuItem,
  Stack,
  Avatar,
  AvatarGroup,
  LinearProgress,
  Menu,
  ListItemIcon,
  ListItemText,
  Paper,
  Rating,
  Alert,
  CircularProgress,
  Tooltip,
  Slider,
} from '@mui/material';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Heart,
  X,
  Star,
  Sparkles,
  Music,
  Volume2,
  VolumeX,
  MoreHorizontal,
  Pencil,
  Trash2,
  Clock,
  Coffee,
  Type,
  Image as ImageIcon,
  Video,
  ExternalLink,
  Play,
  Pause,
  Check,
  Palette,
  Send,
  Users,
  RotateCcw,
} from 'lucide-react';
import { http } from '../services/api';

const STORY_DURATION_MS = 30000;
const STORY_CLIP_SECONDS = 30;
const MAX_VIDEO_SECONDS = 30;
const SEEN_STORIES_KEY = 'tapri_seen_story_ids_v1';
const LIKED_STORIES_KEY = 'tapri_liked_story_ids_v1';
const OWNER_STORIES_KEY = 'tapri_owned_story_ids_v1';
const USER_PHONE_KEY = 'tapri_user_phone_v1';
const USER_NAME_KEY = 'tapri_user_name_v1';
const VIEWER_ID_KEY = 'tapri_viewer_id_v1';
const CUSTOMER_PROFILE_KEY = 'ck_customer_profile_v1';
const ADMIN_TOKEN_KEY = 'ck_erp_token';
const ADMIN_USER_KEY = 'ck_erp_user';
const MAX_DURATION_MINUTES = 48 * 60; // 2880 minutes = 48 hours

const WAVEFORM_HEIGHTS = [
  26, 48, 72, 42, 88, 64, 38, 82, 95, 56, 44, 76, 90, 52, 34, 68,
  86, 62, 40, 92, 74, 48, 80, 58, 36, 70, 88, 54, 44, 76, 52, 32,
];

const DURATION_OPTIONS = [
  { label: '1m', fullLabel: '1 Minute (Quick)', minutes: 1 },
  { label: '15m', fullLabel: '15 Minutes', minutes: 15 },
  { label: '1h', fullLabel: '1 Hour', minutes: 60 },
  { label: '6h', fullLabel: '6 Hours', minutes: 360 },
  { label: '12h', fullLabel: '12 Hours', minutes: 720 },
  { label: '24h', fullLabel: '24 Hours (1 Day)', minutes: 1440 },
  { label: '48h', fullLabel: '48 Hours (Max 2 Days)', minutes: 2880 },
];

const MUSIC_PRESETS = [
  { id: '', title: 'No Music', artist: 'Original audio / silent', audioUrl: '' },
  {
    id: 'meri-chai-ki-tapri',
    title: 'Meri Chai Ki Tapri Pe Sabki Nazar',
    artist: 'HR VAIBHAW',
    audioUrl: '/music/MERI%20CHAI%20KI%20TAPRI%20PE(KoshalWorld.Com).mp3',
  },
  {
    id: 'pokito',
    title: 'POKITO',
    artist: 'Daddy Yankee & Diljit Dosanjh',
    audioUrl: '/music/POKITO(KoshalWorld.Com).mp3',
  },
  {
    id: 'dilruba-dilnasheen',
    title: 'DILRUBA DILNASHEEN',
    artist: 'Dilfek - Rito Riba | Siddhant Kaushal | Arjun & Zahabiya | Anshul Garg',
    audioUrl: '/music/Dilruba Dilnasheen(KoshalWorld.Com).mp3',
  },
  {
    id: 'chai-vibe',
    title: 'Late Night Chai',
    artist: 'Kitchen Lo-Fi',
    audioUrl:
      'https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3?filename=lofi-study-112191.mp3',
  },
  {
    id: 'foodie-groove',
    title: 'Tasty Moments',
    artist: 'Acoustic Chill',
    audioUrl:
      'https://cdn.pixabay.com/download/audio/2022/03/15/audio_c8c8a73467.mp3?filename=relaxing-vlog-music-110248.mp3',
  },
];

const TAPRI_CARD_COLORS = [
  {
    label: 'Espresso',
    hex: '#29150A',
    gradient: 'linear-gradient(155deg, #3D1F0D 0%, #1F0F06 60%, #0D0603 100%)',
  },
  {
    label: 'Kadak Chai',
    hex: '#7C2D12',
    gradient: 'linear-gradient(155deg, #C2410C 0%, #7C2D12 55%, #431407 100%)',
  },
  {
    label: 'Gur Kulhad',
    hex: '#92400E',
    gradient: 'linear-gradient(155deg, #D97706 0%, #92400E 55%, #451A03 100%)',
  },
  {
    label: 'Midnight Tapri',
    hex: '#18181B',
    gradient: 'linear-gradient(155deg, #27272A 0%, #18181B 55%, #09090B 100%)',
  },
  {
    label: 'Elaichi Leaf',
    hex: '#14532D',
    gradient: 'linear-gradient(155deg, #15803D 0%, #14532D 55%, #052E16 100%)',
  },
];

const CHAI_UI = {
  canvas: '#FDF8F2',
  surface: '#FFFFFF',
  warmSurface: '#FFF7ED',
  border: '#EAD7C0',
  primary: '#9A3412',
  primaryHover: '#7C2D12',
  accent: '#D97706',
  ink: '#29150A',
  inkMuted: '#6F4E37',
  igStoryRing:
    'linear-gradient(45deg, #FBBF24 0%, #F97316 32%, #E11D48 68%, #9333EA 100%)',
};

const normalizePhone = (phone = '') => String(phone).replace(/\D/g, '').slice(-10);

function getCustomerProfileFallback() {
  try {
    const raw = localStorage.getItem(CUSTOMER_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function getSavedPhone() {
  try {
    const direct = localStorage.getItem(USER_PHONE_KEY);
    if (direct) return normalizePhone(direct);
    const profile = getCustomerProfileFallback();
    return normalizePhone(profile?.phone || '');
  } catch (_) {
    return '';
  }
}

function saveUserPhone(phone) {
  const digits = normalizePhone(phone);
  if (!digits) return;
  try {
    localStorage.setItem(USER_PHONE_KEY, digits);
  } catch (_) {}
}

function getSavedUserName() {
  try {
    const direct = localStorage.getItem(USER_NAME_KEY);
    if (direct) return direct;
    const profile = getCustomerProfileFallback();
    return String(profile?.name || '').trim();
  } catch (_) {
    return '';
  }
}

function saveUserName(name) {
  const clean = String(name || '').trim();
  if (!clean) return;
  try {
    localStorage.setItem(USER_NAME_KEY, clean);
  } catch (_) {}
}

function detectIsAdmin() {
  try {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (!token) return false;
    const rawUser = localStorage.getItem(ADMIN_USER_KEY);
    if (!rawUser) return true;
    const parsed = JSON.parse(rawUser);
    const role = String(parsed?.role || '').toLowerCase();
    return ['admin', 'owner', 'superadmin', 'super_admin', 'manager', 'staff'].includes(role) || Boolean(parsed?.email);
  } catch (_) {
    return false;
  }
}

function getViewerKey() {
  const digits = normalizePhone(getSavedPhone());
  if (digits.length === 10) return `phone_${digits}`;
  try {
    let vid = localStorage.getItem(VIEWER_ID_KEY);
    if (!vid) {
      vid = `v_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem(VIEWER_ID_KEY, vid);
    }
    return vid;
  } catch (_) {
    return '';
  }
}

function getIdList(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch (_) {
    return [];
  }
}

function saveSeenStoryId(id) {
  if (!id) return [];
  const strId = String(id);
  const current = getIdList(SEEN_STORIES_KEY).filter((item) => item !== strId);
  current.push(strId);
  try {
    localStorage.setItem(SEEN_STORIES_KEY, JSON.stringify(current));
  } catch (_) {}
  return current;
}

function addIdToList(storageKey, id) {
  if (!id) return [];
  const strId = String(id);
  const current = getIdList(storageKey);
  if (!current.includes(strId)) current.push(strId);
  try {
    localStorage.setItem(storageKey, JSON.stringify(current));
  } catch (_) {}
  return current;
}

function formatTimeAgo(dateStr) {
  if (!dateStr) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

function formatAudioTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function getGradientForHex(hex) {
  const found = TAPRI_CARD_COLORS.find(
    (c) => c.hex.toLowerCase() === String(hex || '').toLowerCase()
  );
  return found ? found.gradient : hex || TAPRI_CARD_COLORS[0].gradient;
}

function getUserGroupKey(story) {
  if (story?.authorKey) return String(story.authorKey);
  const phone = normalizePhone(story?.userPhone || '');
  if (phone.length >= 10) return `phone_${phone}`;
  const cleanName = String(story?.userName || 'tapri_guest').trim().toLowerCase();
  return `name_${cleanName || 'tapri_guest'}`;
}

function validateVideoUnder30Sec(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      window.URL.revokeObjectURL(video.src);
      if (Number(video.duration) > MAX_VIDEO_SECONDS) {
        reject(new Error(`Video sirf ${MAX_VIDEO_SECONDS} seconds tak allowed hai.`));
      } else {
        resolve(Number(video.duration || 0));
      }
    };
    video.onerror = () => reject(new Error('Video duration read nahi ho paayi.'));
    video.src = URL.createObjectURL(file);
  });
}

const getInitialStoryForm = () => ({
  userName: getSavedUserName(),
  userPhone: getSavedPhone(),
  dishName: '',
  rating: 5,
  mediaType: 'image',
  mediaUrl: '',
  caption: '',
  bgColor: '#29150A',
  durationMinutes: 1440,
  musicTrackId: '',
  music: { title: '', artist: '', audioUrl: '', startTime: 0 },
});

function MusicEqualizer({ color = '#FFFDF9', size = 12 }) {
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'flex-end',
        gap: '2px',
        height: size,
        flexShrink: 0,
        '@keyframes igEq1': {
          '0%, 100%': { height: '35%' },
          '50%': { height: '100%' },
        },
        '@keyframes igEq2': {
          '0%, 100%': { height: '90%' },
          '50%': { height: '30%' },
        },
        '@keyframes igEq3': {
          '0%, 100%': { height: '50%' },
          '50%': { height: '95%' },
        },
      }}
    >
      <Box
        sx={{
          width: 2.5,
          borderRadius: 99,
          bgcolor: color,
          animation: 'igEq1 0.75s ease-in-out infinite',
        }}
      />
      <Box
        sx={{
          width: 2.5,
          borderRadius: 99,
          bgcolor: color,
          animation: 'igEq2 0.65s ease-in-out infinite',
        }}
      />
      <Box
        sx={{
          width: 2.5,
          borderRadius: 99,
          bgcolor: color,
          animation: 'igEq3 0.85s ease-in-out infinite',
        }}
      />
    </Box>
  );
}

export default function BannerAndStoriesSection({ onNavigateLink, isAdmin = false }) {
  const [banners, setBanners] = useState([]);
  const [activeSlide, setActiveSlide] = useState(0);

  const [stories, setStories] = useState([]);
  const [seenIds, setSeenIds] = useState(() => getIdList(SEEN_STORIES_KEY));
  const [likedIds, setLikedIds] = useState(() => getIdList(LIKED_STORIES_KEY));
  const [ownedIds, setOwnedIds] = useState(() => getIdList(OWNER_STORIES_KEY));

  // Instagram Story Studio (Create / Edit) state
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [editingStoryId, setEditingStoryId] = useState(null);
  const [storyForm, setStoryForm] = useState(getInitialStoryForm);
  const [studioSheet, setStudioSheet] = useState(null); // null | 'music' | 'dish' | 'duration'
  const [previewPlayingId, setPreviewPlayingId] = useState('');
  const [trackDurations, setTrackDurations] = useState({});

  // Viewer state
  const [viewingStoryId, setViewingStoryId] = useState(null);
  const [storyProgress, setStoryProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);
  const [likesSheetOpen, setLikesSheetOpen] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const audioRef = useRef(null);
  const previewAudioRef = useRef(null);
  const viewerVideoRef = useRef(null);
  const mediaInputRef = useRef(null);
  const elapsedRef = useRef(0);
  const lastTapRef = useRef(0);
  const singleTapTimerRef = useRef(null);
  const [isMuted, setIsMuted] = useState(false);

  const seenSet = useMemo(() => new Set(seenIds), [seenIds]);
  const likedSet = useMemo(() => new Set(likedIds), [likedIds]);
  const ownedSet = useMemo(() => new Set(ownedIds), [ownedIds]);
  const isAdminViewer = useMemo(() => Boolean(isAdmin || detectIsAdmin()), [isAdmin]);

  const canManageStory = useCallback(
    (story) => {
      if (!story) return false;
      if (story.isOwner === true) return true;
      const idStr = String(story._id);
      if (ownedSet.has(idStr)) return true;
      const myPhone = normalizePhone(getSavedPhone());
      const storyPhone = normalizePhone(story.userPhone || '');
      if (myPhone && storyPhone && myPhone === storyPhone) return true;
      return false;
    },
    [ownedSet]
  );

  // Group stories by user so multiple stories from the same user share ONE Instagram ring
  const groupedUsers = useMemo(() => {
    const map = new Map();

    stories.forEach((story) => {
      const key = getUserGroupKey(story);
      if (!map.has(key)) {
        map.set(key, {
          userKey: key,
          userName: story.userName || 'Tapri Guest',
          userPhone: story.userPhone || '',
          stories: [],
        });
      }
      const group = map.get(key);
      if (story.userName && group.userName === 'Tapri Guest') {
        group.userName = story.userName;
      }
      if (story.userPhone && !group.userPhone) {
        group.userPhone = story.userPhone;
      }
      group.stories.push(story);
    });

    const groups = Array.from(map.values()).map((group) => {
      const sortedStories = [...group.stories].sort(
        (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
      );
      const firstUnseenIndex = sortedStories.findIndex((s) => !seenSet.has(String(s._id)));
      const hasUnseen = firstUnseenIndex !== -1;
      const coverStory = hasUnseen
        ? sortedStories[firstUnseenIndex]
        : sortedStories[sortedStories.length - 1];
      const latestAt = sortedStories[sortedStories.length - 1]?.createdAt || 0;

      return {
        ...group,
        stories: sortedStories,
        firstUnseenIndex: firstUnseenIndex >= 0 ? firstUnseenIndex : 0,
        hasUnseen,
        coverStory,
        latestTime: new Date(latestAt).getTime() || 0,
      };
    });

    // Unseen user rings first (latest first), then already seen user rings
    return groups.sort((a, b) => {
      if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
      return b.latestTime - a.latestTime;
    });
  }, [stories, seenSet]);

  const viewingStory = useMemo(() => {
    if (!viewingStoryId) return null;
    return stories.find((s) => String(s._id) === String(viewingStoryId)) || null;
  }, [stories, viewingStoryId]);

  const { activeGroup, activeGroupIndex, activeStoryIndexInGroup } = useMemo(() => {
    if (!viewingStory) {
      return { activeGroup: null, activeGroupIndex: -1, activeStoryIndexInGroup: -1 };
    }
    const gIdx = groupedUsers.findIndex((g) =>
      g.stories.some((s) => String(s._id) === String(viewingStory._id))
    );
    if (gIdx === -1) {
      return { activeGroup: null, activeGroupIndex: -1, activeStoryIndexInGroup: -1 };
    }
    const group = groupedUsers[gIdx];
    const sIdx = group.stories.findIndex((s) => String(s._id) === String(viewingStory._id));
    return { activeGroup: group, activeGroupIndex: gIdx, activeStoryIndexInGroup: sIdx };
  }, [groupedUsers, viewingStory]);

  const stopPreviewAudio = useCallback(() => {
    const pEl = previewAudioRef.current;
    if (pEl) {
      pEl.pause();
      pEl.currentTime = 0;
    }
    setPreviewPlayingId('');
  }, []);

  const closeStoryViewer = useCallback(() => {
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    setMenuAnchorEl(null);
    setLikesSheetOpen(false);
    setIsPaused(false);
    setHeartBurst(false);
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
      el.removeAttribute('data-src');
    }
    elapsedRef.current = 0;
    setViewingStoryId(null);
    setStoryProgress(0);
  }, []);

  const handleOpenStory = useCallback(
    (story) => {
      if (!story) return;
      stopPreviewAudio();
      setMenuAnchorEl(null);
      setLikesSheetOpen(false);
      setIsPaused(false);
      setHeartBurst(false);
      elapsedRef.current = 0;
      setStoryProgress(0);
      setViewingStoryId(story._id);
      const updatedSeen = saveSeenStoryId(story._id);
      if (updatedSeen) setSeenIds(updatedSeen);
    },
    [stopPreviewAudio]
  );

  const handleOpenUserGroup = useCallback(
    (group) => {
      if (!group?.stories?.length) return;
      const startStory = group.stories[group.firstUnseenIndex] || group.stories[0];
      handleOpenStory(startStory);
    },
    [handleOpenStory]
  );

  const handleNextStory = useCallback(() => {
    if (activeGroup && activeStoryIndexInGroup + 1 < activeGroup.stories.length) {
      handleOpenStory(activeGroup.stories[activeStoryIndexInGroup + 1]);
      return;
    }
    if (activeGroupIndex >= 0 && activeGroupIndex + 1 < groupedUsers.length) {
      const nextGroup = groupedUsers[activeGroupIndex + 1];
      const nextStory = nextGroup.stories[nextGroup.firstUnseenIndex] || nextGroup.stories[0];
      handleOpenStory(nextStory);
      return;
    }
    closeStoryViewer();
  }, [
    activeGroup,
    activeStoryIndexInGroup,
    activeGroupIndex,
    groupedUsers,
    handleOpenStory,
    closeStoryViewer,
  ]);

  const handlePrevStory = useCallback(() => {
    if (activeGroup && activeStoryIndexInGroup > 0) {
      handleOpenStory(activeGroup.stories[activeStoryIndexInGroup - 1]);
      return;
    }
    if (activeGroupIndex > 0) {
      const prevGroup = groupedUsers[activeGroupIndex - 1];
      handleOpenStory(prevGroup.stories[prevGroup.stories.length - 1]);
      return;
    }
    elapsedRef.current = 0;
    setStoryProgress(0);
    if (viewerVideoRef.current) {
      viewerVideoRef.current.currentTime = 0;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = Number(viewingStory?.music?.startTime || 0);
    }
  }, [activeGroup, activeStoryIndexInGroup, activeGroupIndex, groupedUsers, handleOpenStory, viewingStory]);

  const viewerModalBusy = isPaused || Boolean(menuAnchorEl) || likesSheetOpen;

  // Sync viewer audio with selected music.startTime & clip looping
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    if (!viewingStory?.music?.audioUrl) {
      el.pause();
      el.currentTime = 0;
      el.removeAttribute('data-src');
      return;
    }

    const startSec = Math.max(0, Number(viewingStory.music.startTime || 0));
    const storyAudioKey = `${viewingStory._id}:${viewingStory.music.audioUrl}:${startSec}`;

    if (el.getAttribute('data-src') !== storyAudioKey) {
      el.src = viewingStory.music.audioUrl;
      el.setAttribute('data-src', storyAudioKey);
      el.load();

      const seekToSelectedStart = () => {
        try {
          if (startSec > 0 && (!el.duration || startSec < el.duration)) {
            el.currentTime = startSec;
          } else {
            el.currentTime = 0;
          }
        } catch (_) {}
      };

      if (el.readyState >= 1) {
        seekToSelectedStart();
      } else {
        el.addEventListener('loadedmetadata', seekToSelectedStart, { once: true });
      }
    }

    el.loop = true;
    el.muted = isMuted;

    if (!viewerModalBusy) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [viewingStory, isMuted, viewerModalBusy]);

  useEffect(() => {
    const vEl = viewerVideoRef.current;
    if (!vEl) return;
    vEl.muted = isMuted || Boolean(viewingStory?.music?.audioUrl);
    if (!viewerModalBusy) {
      vEl.play().catch(() => {});
    } else {
      vEl.pause();
    }
  }, [viewingStory, isMuted, viewerModalBusy]);

  // Cleanup viewer audio when modal closes
  useEffect(() => {
    if (!viewingStory && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.removeAttribute('data-src');
    }
  }, [viewingStory]);

  // Auto-advance timer with hold-to-pause precision
  useEffect(() => {
    if (!viewingStory) {
      elapsedRef.current = 0;
      setStoryProgress(0);
      return;
    }

    let lastTick = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      if (!viewerModalBusy) {
        elapsedRef.current += now - lastTick;
      }
      lastTick = now;

      const pct = Math.min(100, (elapsedRef.current / STORY_DURATION_MS) * 100);
      setStoryProgress(pct);

      if (elapsedRef.current >= STORY_DURATION_MS) {
        clearInterval(interval);
        handleNextStory();
      }
    }, 80);

    return () => clearInterval(interval);
  }, [viewingStory?._id, viewerModalBusy, handleNextStory]);

  const loadData = useCallback(async () => {
    const myPhone = normalizePhone(getSavedPhone());
    const viewerKey = getViewerKey();
    try {
      const [bRes, sRes] = await Promise.all([
        http.get('/banners').catch(() => ({ success: false, banners: [] })),
        http
          .get('/stories/feedback', {
            params: {
              ...(myPhone ? { viewerPhone: myPhone } : {}),
              ...(viewerKey ? { viewerKey } : {}),
            },
          })
          .catch(() => ({ success: false, stories: [] })),
      ]);
      if (bRes?.success) setBanners(bRes.banners || []);
      if (sRes?.success) setStories(sRes.stories || []);
    } catch (_) {}
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!banners.length) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % banners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [banners.length]);

  const closeStudioModal = () => {
    if (submitting) return;
    stopPreviewAudio();
    setStudioSheet(null);
    setStoryModalOpen(false);
  };

  const openCreateModal = (initialMode = 'image') => {
    stopPreviewAudio();
    setEditingStoryId(null);
    setStoryForm({
      ...getInitialStoryForm(),
      mediaType: initialMode,
    });
    setStudioSheet(null);
    setFeedbackMsg('');
    setStoryModalOpen(true);
  };

  const openEditModal = (story) => {
    if (!canManageStory(story)) return;
    stopPreviewAudio();
    setMenuAnchorEl(null);
    setLikesSheetOpen(false);
    const matchedPreset = MUSIC_PRESETS.find(
      (m) =>
        (story.music?.audioUrl && m.audioUrl === story.music.audioUrl) ||
        (story.music?.title && m.title === story.music.title)
    );

    const remainingMins = story.expiresAt
      ? Math.max(
          1,
          Math.min(
            MAX_DURATION_MINUTES,
            Math.round((new Date(story.expiresAt) - Date.now()) / 60000)
          )
        )
      : story.durationMinutes || 1440;

    setEditingStoryId(story._id);
    setStoryForm({
      userName: story.userName || getSavedUserName(),
      userPhone: story.userPhone || getSavedPhone(),
      dishName: story.dishName || '',
      rating: story.rating || 5,
      mediaType: story.mediaType || 'image',
      mediaUrl: story.mediaUrl || '',
      caption: story.caption || '',
      bgColor: story.bgColor || '#29150A',
      durationMinutes: remainingMins,
      musicTrackId: matchedPreset ? matchedPreset.id : '',
      music: story.music?.audioUrl
        ? {
            title: story.music.title || '',
            artist: story.music.artist || '',
            audioUrl: story.music.audioUrl || '',
            startTime: Number(story.music.startTime || 0),
          }
        : { title: '', artist: '', audioUrl: '', startTime: 0 },
    });
    setStudioSheet(null);
    setFeedbackMsg('');
    closeStoryViewer();
    setStoryModalOpen(true);
  };

  const triggerMediaPicker = (accept = 'image/*,video/*') => {
    if (!mediaInputRef.current) return;
    mediaInputRef.current.accept = accept;
    mediaInputRef.current.click();
  };

  const startPreviewTrackAt = (track, startSec = 0) => {
    const pEl = previewAudioRef.current;
    if (!pEl || !track?.audioUrl) return;

    const cleanStart = Math.max(0, Number(startSec) || 0);
    if (pEl.getAttribute('data-track-id') !== track.id) {
      pEl.src = track.audioUrl;
      pEl.setAttribute('data-track-id', track.id);
      pEl.load();
    }

    const seekAndPlay = () => {
      if (pEl.duration && !Number.isNaN(pEl.duration)) {
        setTrackDurations((prev) => ({
          ...prev,
          [track.id]: Math.floor(pEl.duration),
        }));
        pEl.currentTime = Math.min(cleanStart, Math.max(0, pEl.duration - 2));
      } else {
        pEl.currentTime = cleanStart;
      }
      pEl.play().catch(() => {});
    };

    if (pEl.readyState >= 1) {
      seekAndPlay();
    } else {
      pEl.addEventListener('loadedmetadata', seekAndPlay, { once: true });
    }
    setPreviewPlayingId(track.id);
  };

  const handleTogglePreviewMusic = (track, e) => {
    e?.stopPropagation();
    if (!track?.audioUrl) return;
    if (previewPlayingId === track.id) {
      stopPreviewAudio();
      return;
    }
    const startSec =
      storyForm.musicTrackId === track.id ? Number(storyForm.music?.startTime || 0) : 0;
    startPreviewTrackAt(track, startSec);
  };

  const handleMusicPresetSelect = (track) => {
    if (!track.id) {
      setStoryForm((prev) => ({
        ...prev,
        musicTrackId: '',
        music: { title: '', artist: '', audioUrl: '', startTime: 0 },
      }));
      stopPreviewAudio();
      setStudioSheet(null);
      return;
    }

    const isSameTrack = storyForm.musicTrackId === track.id;
    const nextStart = isSameTrack ? Number(storyForm.music?.startTime || 0) : 0;

    setStoryForm((prev) => ({
      ...prev,
      musicTrackId: track.id,
      music: {
        title: track.title,
        artist: track.artist,
        audioUrl: track.audioUrl,
        startTime: nextStart,
      },
    }));
    startPreviewTrackAt(track, nextStart);
  };

  const handleMusicStartTimeChange = (newStart) => {
    const cleanStart = Math.max(0, Math.floor(Number(newStart) || 0));
    setStoryForm((prev) => ({
      ...prev,
      music: {
        ...prev.music,
        startTime: cleanStart,
      },
    }));
    const track = MUSIC_PRESETS.find((m) => m.id === storyForm.musicTrackId);
    if (track?.audioUrl) {
      startPreviewTrackAt(track, cleanStart);
    }
  };

  const handleCycleThemeColor = () => {
    const idx = TAPRI_CARD_COLORS.findIndex(
      (c) => c.hex.toLowerCase() === String(storyForm.bgColor).toLowerCase()
    );
    const next = TAPRI_CARD_COLORS[(idx + 1) % TAPRI_CARD_COLORS.length];
    setStoryForm((p) => ({ ...p, bgColor: next.hex }));
  };

  const handlePhoneMediaChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');

    if (!isImage && !isVideo) {
      setFeedbackMsg('Please select a photo or a short video (max 30s).');
      e.target.value = '';
      return;
    }

    if (isImage && file.size > 5 * 1024 * 1024) {
      setFeedbackMsg('Photo size 5 MB se kam rakhein.');
      e.target.value = '';
      return;
    }

    if (isVideo) {
      if (file.size > 15 * 1024 * 1024) {
        setFeedbackMsg('Video size 15 MB se kam aur duration max 30s rakhein.');
        e.target.value = '';
        return;
      }
      try {
        await validateVideoUnder30Sec(file);
      } catch (vidErr) {
        setFeedbackMsg(vidErr.message || 'Video 30 seconds se zyada nahi honi chahiye.');
        e.target.value = '';
        return;
      }
    }

    setUploadingMedia(true);
    setFeedbackMsg('');
    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await http.post('/upload/story-media', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const uploadedUrl = res?.imageUrl || res?.mediaUrl;
      if (res?.success && uploadedUrl) {
        setStoryForm((prev) => ({
          ...prev,
          mediaType: isVideo ? 'video' : 'image',
          mediaUrl: uploadedUrl,
        }));
      } else {
        throw new Error(res?.message || 'Media upload failed.');
      }
    } catch (err) {
      setFeedbackMsg(err?.message || 'Could not upload media from phone.');
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleSaveStory = async (e) => {
    e.preventDefault();
    if (!storyForm.userName.trim()) {
      setFeedbackMsg('Kripya apna naam likhein.');
      return;
    }
    if (
      (storyForm.mediaType === 'image' || storyForm.mediaType === 'video') &&
      !storyForm.mediaUrl.trim()
    ) {
      setFeedbackMsg('Pehle + icon se Photo ya Video (<=30s) select karein, ya Aa Text choose karein.');
      return;
    }
    if (storyForm.mediaType === 'text' && !storyForm.caption.trim()) {
      setFeedbackMsg('Text story ke liye kuch caption likhein.');
      return;
    }

    const cleanName = storyForm.userName.trim();
    saveUserName(cleanName);

    const cleanPhone = normalizePhone(storyForm.userPhone || getSavedPhone());
    if (cleanPhone) saveUserPhone(cleanPhone);

    const viewerKey = getViewerKey();
    const mins = Math.min(
      MAX_DURATION_MINUTES,
      Math.max(1, Number(storyForm.durationMinutes) || 1440)
    );

    const payload = {
      ...storyForm,
      userName: cleanName,
      caption: storyForm.caption.trim() || `${cleanName}'s Chai Tapri vibe`,
      userPhone: cleanPhone,
      viewerKey,
      durationMinutes: mins,
      music: storyForm.music?.audioUrl
        ? {
            title: storyForm.music.title,
            artist: storyForm.music.artist,
            audioUrl: storyForm.music.audioUrl,
            startTime: Math.max(0, Number(storyForm.music.startTime || 0)),
          }
        : { title: '', artist: '', audioUrl: '', startTime: 0 },
    };

    setSubmitting(true);
    setFeedbackMsg('');
    try {
      if (editingStoryId) {
        const res = await http.patch(`/stories/feedback/${editingStoryId}`, payload);
        if (res?.success) {
          stopPreviewAudio();
          setStoryModalOpen(false);
          setEditingStoryId(null);
          setStoryForm(getInitialStoryForm());
          await loadData();
        }
      } else {
        const res = await http.post('/stories/feedback', payload);
        if (res?.success) {
          const createdId = res.story?._id;
          if (createdId) {
            setOwnedIds(addIdToList(OWNER_STORIES_KEY, createdId));
          }
          stopPreviewAudio();
          setStoryModalOpen(false);
          setStoryForm(getInitialStoryForm());
          await loadData();
        }
      }
    } catch (err) {
      setFeedbackMsg(err?.message || 'Could not save story.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStory = async (story) => {
    const storyId = typeof story === 'string' ? story : story?._id;
    if (!storyId) return;
    setMenuAnchorEl(null);
    const cleanPhone = normalizePhone(getSavedPhone());
    const viewerKey = getViewerKey();

    try {
      const res = await http.delete(`/stories/feedback/${storyId}`, {
        params: {
          ...(cleanPhone ? { userPhone: cleanPhone } : {}),
          ...(viewerKey ? { viewerKey } : {}),
        },
        data: {
          ...(cleanPhone ? { userPhone: cleanPhone } : {}),
          ...(viewerKey ? { viewerKey } : {}),
        },
      });
      if (res?.success) {
        setStories((prev) => prev.filter((s) => String(s._id) !== String(storyId)));
        if (viewingStoryId && String(viewingStoryId) === String(storyId)) {
          closeStoryViewer();
        }
      }
    } catch (_) {}
  };

  // Persistent Like + attaches liker's saved profile (name + phone) for Owner/Admin view
  const handleLikeStory = async (storyId) => {
    const idStr = String(storyId);
    const targetStory = stories.find((s) => String(s._id) === idStr);
    if (
      likedSet.has(idStr) ||
      targetStory?.isLikedByMe ||
      targetStory?.likedByMe
    ) {
      return;
    }

    const nextLiked = addIdToList(LIKED_STORIES_KEY, idStr);
    setLikedIds(nextLiked);

    const likerName = getSavedUserName() || (isAdminViewer ? 'Admin' : 'Tapri Guest');
    const likerPhone = normalizePhone(getSavedPhone());
    const viewerKey = getViewerKey();

    const optimisticEntry = {
      viewerKey,
      userName: likerName,
      userPhone: likerPhone,
      likedAt: new Date().toISOString(),
    };

    setStories((prev) =>
      prev.map((s) => {
        if (String(s._id) !== idStr) return s;
        const existingLikedBy = Array.isArray(s.likedBy) ? s.likedBy : [];
        return {
          ...s,
          isLikedByMe: true,
          likedByMe: true,
          likesCount: Number(s.likesCount || 0) + 1,
          likedBy: [optimisticEntry, ...existingLikedBy],
        };
      })
    );

    try {
      const res = await http.post(`/stories/feedback/${idStr}/like`, {
        viewerKey,
        userName: likerName,
        userPhone: likerPhone,
        action: 'like',
        toggle: false,
      });
      if (res?.success && res.story) {
        setStories((prev) =>
          prev.map((s) => (String(s._id) === idStr ? res.story : s))
        );
      }
    } catch (_) {}
  };

  // Single tap Left/Right navigation vs Double-Tap Heart Like
  const handleViewerZoneTap = (direction, e) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTapRef.current < 270) {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      lastTapRef.current = 0;
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 750);
      if (viewingStory?._id) handleLikeStory(viewingStory._id);
      return;
    }

    lastTapRef.current = now;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      if (direction === 'prev') handlePrevStory();
      else handleNextStory();
    }, 240);
  };

  const currentBanner = banners[activeSlide] || null;
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 600;
  const bannerImg = currentBanner
    ? (isMobile && currentBanner.mobileImageUrl) || currentBanner.imageUrl
    : '';

  const unseenUsersCount = groupedUsers.filter((g) => g.hasUnseen).length;
  const viewerIsOwner = viewingStory ? canManageStory(viewingStory) : false;
  const canSeeLikeProfiles = Boolean(
    viewingStory && (viewingStory.canViewLikes || viewerIsOwner || isAdminViewer)
  );
  const viewerHasLiked = viewingStory
    ? Boolean(
        viewingStory.isLikedByMe ||
          viewingStory.likedByMe ||
          likedSet.has(String(viewingStory._id))
      )
    : false;
  const likedProfiles = Array.isArray(viewingStory?.likedBy) ? viewingStory.likedBy : [];
  const totalLikesDisplay = Math.max(
    Number(viewingStory?.likesCount || 0),
    canSeeLikeProfiles ? likedProfiles.length : 0
  );

  const activeDurationObj =
    DURATION_OPTIONS.find((d) => d.minutes === Number(storyForm.durationMinutes)) ||
    DURATION_OPTIONS[5];

  const selectedTrackDuration = trackDurations[storyForm.musicTrackId] || 180;
  const maxClipStart = Math.max(0, selectedTrackDuration - STORY_CLIP_SECONDS);
  const currentClipStart = Math.min(Number(storyForm.music?.startTime || 0), maxClipStart);

  return (
    <Box sx={{ mb: 2.5 }}>
      {/* Viewer Audio (loops selected 30s music clip) */}
      <audio
        ref={audioRef}
        preload="none"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const startSec = Math.max(0, Number(viewingStory?.music?.startTime || 0));
          if (el.currentTime >= startSec + STORY_CLIP_SECONDS) {
            el.currentTime = startSec;
          }
        }}
      />

      {/* Studio Preview Audio (loops selected 30s music part live) */}
      <audio
        ref={previewAudioRef}
        preload="none"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          const tid = el.getAttribute('data-track-id');
          if (tid && el.duration && !Number.isNaN(el.duration)) {
            setTrackDurations((prev) => ({
              ...prev,
              [tid]: Math.floor(el.duration),
            }));
          }
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const startSec = Math.max(0, Number(storyForm.music?.startTime || 0));
          if (el.currentTime >= startSec + STORY_CLIP_SECONDS) {
            el.currentTime = startSec;
          }
        }}
      />

      {/* Hidden native picker triggered from Instagram + icons */}
      <input
        ref={mediaInputRef}
        type="file"
        hidden
        accept="image/*,video/*"
        onChange={handlePhoneMediaChange}
      />

      {/* Instagram-Style Chai Tapri Stories Tray */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.5, sm: 2 },
          mb: currentBanner ? 2 : 0,
          borderRadius: 3.5,
          bgcolor: CHAI_UI.surface,
          border: `1px solid ${CHAI_UI.border}`,
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 1.5 }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Box
              sx={{
                width: 28,
                height: 28,
                borderRadius: 2,
                bgcolor: CHAI_UI.warmSurface,
                border: `1px solid ${CHAI_UI.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: CHAI_UI.primary,
              }}
            >
              <Coffee size={15} />
            </Box>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle2" fontWeight={800} sx={{ color: CHAI_UI.ink }}>
                  Tapri Stories
                </Typography>
                {unseenUsersCount > 0 && (
                  <Chip
                    size="small"
                    label={`${unseenUsersCount} New`}
                    sx={{
                      height: 19,
                      fontSize: '0.65rem',
                      fontWeight: 800,
                      bgcolor: '#FEF3C7',
                      color: CHAI_UI.primary,
                    }}
                  />
                )}
              </Stack>
              <Typography variant="caption" sx={{ color: CHAI_UI.inkMuted }}>
                Photo, 30s video &amp; music clips
              </Typography>
            </Box>
          </Stack>

          <Tooltip title="Add Story (Photo / Video / Music)">
            <IconButton
              onClick={() => openCreateModal('image')}
              size="small"
              sx={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: CHAI_UI.igStoryRing,
                color: '#FFFFFF',
                boxShadow: '0 4px 12px rgba(225, 29, 72, 0.25)',
                '&:hover': { transform: 'scale(1.06)' },
                transition: 'transform 0.15s ease',
              }}
            >
              <Plus size={19} strokeWidth={2.6} />
            </IconButton>
          </Tooltip>
        </Stack>

        <Stack
          direction="row"
          spacing={1.85}
          sx={{
            overflowX: 'auto',
            pb: 0.75,
            '&::-webkit-scrollbar': { height: 4 },
            '&::-webkit-scrollbar-thumb': {
              bgcolor: CHAI_UI.border,
              borderRadius: 99,
            },
          }}
        >
          {/* Instagram-Style "Your Story" + Ring */}
          <Box
            onClick={() => openCreateModal('image')}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              width: 74,
              flexShrink: 0,
              cursor: 'pointer',
              '&:hover .ig-add-ring': { transform: 'scale(1.04)' },
            }}
          >
            <Box
              className="ig-add-ring"
              sx={{
                position: 'relative',
                p: '3px',
                borderRadius: '50%',
                border: `1.5px solid ${CHAI_UI.border}`,
                transition: 'transform 0.16s ease',
              }}
            >
              <Avatar
                sx={{
                  width: 60,
                  height: 60,
                  bgcolor: CHAI_UI.warmSurface,
                  color: CHAI_UI.primary,
                  fontWeight: 800,
                }}
              >
                <Plus size={26} strokeWidth={2.4} />
              </Avatar>
              <Box
                sx={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  bgcolor: '#0095F6',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: `2.5px solid ${CHAI_UI.surface}`,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                }}
              >
                <Plus size={12} strokeWidth={3} />
              </Box>
            </Box>
            <Typography
              variant="caption"
              noWrap
              sx={{
                mt: 0.7,
                width: '100%',
                textAlign: 'center',
                fontWeight: 700,
                fontSize: '0.72rem',
                color: CHAI_UI.ink,
              }}
            >
              Your Story
            </Typography>
          </Box>

          {/* Grouped User Story Rings (1 Circle Per User) */}
          {groupedUsers.map((group) => {
            const cover = group.coverStory;
            const storyCount = group.stories.length;
            return (
              <Box
                key={group.userKey}
                onClick={() => handleOpenUserGroup(group)}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  width: 76,
                  flexShrink: 0,
                  cursor: 'pointer',
                  transition: 'transform 0.16s ease',
                  '&:hover': { transform: 'translateY(-2px)' },
                }}
              >
                <Box sx={{ position: 'relative' }}>
                  <Box
                    sx={{
                      p: '2.5px',
                      borderRadius: '50%',
                      background: group.hasUnseen ? CHAI_UI.igStoryRing : '#D4D4D8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Box
                      sx={{
                        p: '2.5px',
                        borderRadius: '50%',
                        bgcolor: CHAI_UI.surface,
                      }}
                    >
                      {cover?.mediaType === 'video' && cover?.mediaUrl ? (
                        <Box
                          sx={{
                            width: 58,
                            height: 58,
                            borderRadius: '50%',
                            overflow: 'hidden',
                            position: 'relative',
                            bgcolor: '#18181B',
                          }}
                        >
                          <Box
                            component="video"
                            src={cover.mediaUrl}
                            muted
                            playsInline
                            preload="metadata"
                            sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <Box
                            sx={{
                              position: 'absolute',
                              bottom: 2,
                              right: 2,
                              width: 16,
                              height: 16,
                              borderRadius: '50%',
                              bgcolor: 'rgba(0,0,0,0.65)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Play size={8} fill="#FFF" color="#FFF" />
                          </Box>
                        </Box>
                      ) : (
                        <Avatar
                          src={cover?.mediaType === 'image' ? cover.mediaUrl : undefined}
                          alt={group.userName}
                          sx={{
                            width: 58,
                            height: 58,
                            background: getGradientForHex(cover?.bgColor),
                            color: '#FFFDF9',
                            fontWeight: 800,
                            fontSize: '1.1rem',
                          }}
                        >
                          {(group.userName || cover?.dishName || 'C')[0].toUpperCase()}
                        </Avatar>
                      )}
                    </Box>
                  </Box>

                  {storyCount > 1 && (
                    <Box
                      sx={{
                        position: 'absolute',
                        top: -2,
                        right: -2,
                        minWidth: 19,
                        height: 19,
                        px: 0.5,
                        borderRadius: 99,
                        bgcolor: group.hasUnseen ? '#E11D48' : '#71717A',
                        color: '#FFFFFF',
                        fontSize: '0.62rem',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: `2px solid ${CHAI_UI.surface}`,
                      }}
                    >
                      {storyCount}
                    </Box>
                  )}
                </Box>

                <Typography
                  variant="caption"
                  noWrap
                  sx={{
                    mt: 0.7,
                    width: '100%',
                    textAlign: 'center',
                    fontSize: '0.72rem',
                    fontWeight: group.hasUnseen ? 700 : 500,
                    color: group.hasUnseen ? CHAI_UI.ink : '#71717A',
                  }}
                >
                  {group.userName || 'Tapri Guest'}
                </Typography>

                {cover?.music?.title ? (
                  <Stack
                    direction="row"
                    spacing={0.35}
                    alignItems="center"
                    justifyContent="center"
                    sx={{ width: '100%', px: 0.25 }}
                  >
                    <Music size={9} color={CHAI_UI.primary} style={{ flexShrink: 0 }} />
                    <Typography
                      variant="caption"
                      noWrap
                      sx={{
                        fontSize: '0.62rem',
                        color: CHAI_UI.inkMuted,
                        fontWeight: 600,
                      }}
                    >
                      {cover.music.title}
                    </Typography>
                  </Stack>
                ) : (
                  cover?.dishName && (
                    <Typography
                      variant="caption"
                      noWrap
                      sx={{
                        width: '100%',
                        textAlign: 'center',
                        fontSize: '0.62rem',
                        color: CHAI_UI.primary,
                        fontWeight: 600,
                      }}
                    >
                      {cover.dishName}
                    </Typography>
                  )
                )}
              </Box>
            );
          })}
        </Stack>
      </Paper>

      {/* Hero Promotional Banner Carousel */}
      {currentBanner && (
        <Box
          sx={{
            position: 'relative',
            borderRadius: 3.5,
            overflow: 'hidden',
            height: { xs: 180, sm: 240 },
            border: `1px solid ${CHAI_UI.border}`,
            background: `linear-gradient(120deg, ${CHAI_UI.ink} 0%, ${CHAI_UI.primary} 100%)`,
          }}
        >
          {bannerImg && (
            <Box
              component="img"
              src={bannerImg}
              alt={currentBanner.title || 'Featured Banner'}
              sx={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: 0.58,
              }}
            />
          )}

          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(90deg, rgba(41,21,10,0.92) 0%, rgba(154,52,18,0.56) 62%, rgba(41,21,10,0.22) 100%)',
              p: { xs: 2.25, sm: 3.5 },
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'flex-start',
              color: '#FFFDF9',
            }}
          >
            {currentBanner.badge && (
              <Chip
                size="small"
                icon={<Sparkles size={12} />}
                label={currentBanner.badge}
                sx={{
                  mb: 1,
                  fontWeight: 800,
                  fontSize: '0.68rem',
                  bgcolor: CHAI_UI.accent,
                  color: CHAI_UI.ink,
                }}
              />
            )}
            <Typography variant="h6" fontWeight={800} sx={{ maxWidth: 520, lineHeight: 1.2 }}>
              {currentBanner.title}
            </Typography>
            {currentBanner.subtitle && (
              <Typography variant="body2" sx={{ mt: 0.6, maxWidth: 480, color: '#FFEDD5' }}>
                {currentBanner.subtitle}
              </Typography>
            )}
            {currentBanner.ctaLink && (
              <Button
                size="small"
                variant="contained"
                endIcon={<ExternalLink size={14} />}
                onClick={() => onNavigateLink?.(currentBanner.ctaLink)}
                sx={{
                  mt: 1.5,
                  bgcolor: '#FFFDF9',
                  color: CHAI_UI.primary,
                  fontWeight: 800,
                  borderRadius: 2,
                  '&:hover': { bgcolor: '#FEF3C7' },
                }}
              >
                {currentBanner.ctaText || 'Explore Now'}
              </Button>
            )}
          </Box>

          {banners.length > 1 && (
            <>
              <IconButton
                size="small"
                onClick={() =>
                  setActiveSlide((prev) => (prev - 1 + banners.length) % banners.length)
                }
                sx={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  bgcolor: 'rgba(255,253,249,0.88)',
                  color: CHAI_UI.ink,
                  '&:hover': { bgcolor: '#FFFDF9' },
                }}
              >
                <ChevronLeft size={18} />
              </IconButton>
              <IconButton
                size="small"
                onClick={() => setActiveSlide((prev) => (prev + 1) % banners.length)}
                sx={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  bgcolor: 'rgba(255,253,249,0.88)',
                  color: CHAI_UI.ink,
                  '&:hover': { bgcolor: '#FFFDF9' },
                }}
              >
                <ChevronRight size={18} />
              </IconButton>

              <Stack
                direction="row"
                spacing={0.75}
                sx={{
                  position: 'absolute',
                  bottom: 10,
                  left: '50%',
                  transform: 'translateX(-50%)',
                }}
              >
                {banners.map((b, idx) => (
                  <Box
                    key={b._id || idx}
                    onClick={() => setActiveSlide(idx)}
                    sx={{
                      width: idx === activeSlide ? 18 : 7,
                      height: 7,
                      borderRadius: 99,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      bgcolor: idx === activeSlide ? CHAI_UI.accent : 'rgba(255,253,249,0.55)',
                    }}
                  />
                ))}
              </Stack>
            </>
          )}
        </Box>
      )}

      {/* ==================== INSTAGRAM FULL-BLEED 9:16 STORY VIEWER ==================== */}
      <Dialog
        open={Boolean(viewingStory)}
        onClose={closeStoryViewer}
        maxWidth={false}
        PaperProps={{
          sx: {
            width: { xs: '100vw', sm: 410 },
            height: { xs: '100dvh', sm: 720 },
            maxWidth: '100vw',
            maxHeight: { xs: '100dvh', sm: '92vh' },
            m: { xs: 0, sm: 2 },
            borderRadius: { xs: 0, sm: 4 },
            overflow: 'hidden',
            bgcolor: '#09090B',
            color: '#FFFFFF',
            boxShadow: '0 25px 60px rgba(0,0,0,0.65)',
          },
        }}
        slotProps={{
          backdrop: {
            sx: { backgroundColor: 'rgba(0, 0, 0, 0.88)', backdropFilter: 'blur(8px)' },
          },
        }}
      >
        {viewingStory && (
          <Box
            onPointerDown={() => setIsPaused(true)}
            onPointerUp={() => setIsPaused(false)}
            onPointerCancel={() => setIsPaused(false)}
            sx={{
              position: 'relative',
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              overflow: 'hidden',
              userSelect: 'none',
              touchAction: 'manipulation',
              background:
                viewingStory.mediaType === 'text' || !viewingStory.mediaUrl
                  ? getGradientForHex(viewingStory.bgColor)
                  : '#09090B',
            }}
          >
            {/* FULL-BLEED BACKGROUND MEDIA */}
            {viewingStory.mediaType === 'video' && viewingStory.mediaUrl ? (
              <Box
                ref={viewerVideoRef}
                component="video"
                src={viewingStory.mediaUrl}
                autoPlay
                playsInline
                muted={isMuted || Boolean(viewingStory.music?.audioUrl)}
                controls={false}
                onEnded={handleNextStory}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  zIndex: 1,
                }}
              />
            ) : viewingStory.mediaType === 'image' && viewingStory.mediaUrl ? (
              <Box
                component="img"
                src={viewingStory.mediaUrl}
                alt={viewingStory.dishName || viewingStory.userName || 'Story'}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  zIndex: 1,
                }}
              />
            ) : null}

            {/* TOP & BOTTOM INSTAGRAM GRADIENT SCRIMS */}
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 150,
                background:
                  'linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.32) 55%, rgba(0,0,0,0) 100%)',
                zIndex: 2,
                pointerEvents: 'none',
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                height: 220,
                background:
                  'linear-gradient(0deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0) 100%)',
                zIndex: 2,
                pointerEvents: 'none',
              }}
            />

            {/* DOUBLE-TAP HEART BURST ANIMATION */}
            {heartBurst && (
              <Box
                sx={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 9,
                  pointerEvents: 'none',
                  '@keyframes igHeartPop': {
                    '0%': { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 0 },
                    '35%': { transform: 'translate(-50%, -50%) scale(1.2)', opacity: 1 },
                    '70%': { transform: 'translate(-50%, -50%) scale(0.95)', opacity: 1 },
                    '100%': { transform: 'translate(-50%, -50%) scale(1.35)', opacity: 0 },
                  },
                  animation: 'igHeartPop 0.75s ease forwards',
                }}
              >
                <Heart size={86} fill="#EF4444" color="#EF4444" />
              </Box>
            )}

            {/* TAP LEFT (PREV) & TAP RIGHT (NEXT) ZONES */}
            <Box
              onClick={(e) => handleViewerZoneTap('prev', e)}
              sx={{
                position: 'absolute',
                top: 84,
                bottom: 84,
                left: 0,
                width: '32%',
                zIndex: 4,
                cursor: 'pointer',
              }}
            />
            <Box
              onClick={(e) => handleViewerZoneTap('next', e)}
              sx={{
                position: 'absolute',
                top: 84,
                bottom: 84,
                right: 0,
                width: '68%',
                zIndex: 4,
                cursor: 'pointer',
              }}
            />

            {/* TOP PROGRESS (ONLY FOR CURRENT USER'S STORIES) + HEADER (NAME & MUSIC TOGETHER) */}
            <Box sx={{ position: 'relative', zIndex: 6, pt: 1.25, px: 1.5 }}>
              <Stack direction="row" spacing={0.5} sx={{ mb: 1.25 }}>
                {(activeGroup?.stories || [viewingStory]).map((st, i) => {
                  const barVal =
                    i < activeStoryIndexInGroup
                      ? 100
                      : i === activeStoryIndexInGroup
                        ? storyProgress
                        : 0;
                  return (
                    <LinearProgress
                      key={st._id || i}
                      variant="determinate"
                      value={barVal}
                      sx={{
                        flex: 1,
                        height: 2.5,
                        borderRadius: 99,
                        bgcolor: 'rgba(255,255,255,0.3)',
                        '& .MuiLinearProgress-bar': {
                          bgcolor: '#FFFFFF',
                          transition: 'none',
                        },
                      }}
                    />
                  );
                })}
              </Stack>

              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                {/* Left: Avatar + Name + Music right under Name */}
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
                  <Avatar
                    src={viewingStory.mediaType === 'image' ? viewingStory.mediaUrl : undefined}
                    alt={viewingStory.userName}
                    sx={{
                      width: 36,
                      height: 36,
                      border: '2px solid rgba(255,255,255,0.9)',
                      background: getGradientForHex(viewingStory.bgColor),
                      fontWeight: 800,
                      fontSize: '0.95rem',
                    }}
                  >
                    {(viewingStory.userName || 'T')[0].toUpperCase()}
                  </Avatar>

                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <Typography
                        variant="subtitle2"
                        fontWeight={700}
                        noWrap
                        sx={{ color: '#FFFFFF', fontSize: '0.88rem', lineHeight: 1.2 }}
                      >
                        {viewingStory.userName || 'Tapri Guest'}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'rgba(255,255,255,0.72)', fontSize: '0.72rem', flexShrink: 0 }}
                      >
                        {formatTimeAgo(viewingStory.createdAt)}
                      </Typography>
                      {isPaused && (
                        <Chip
                          size="small"
                          label="PAUSED"
                          sx={{
                            height: 16,
                            fontSize: '0.58rem',
                            fontWeight: 800,
                            bgcolor: 'rgba(255,255,255,0.22)',
                            color: '#FFFFFF',
                          }}
                        />
                      )}
                    </Stack>

                    {/* Music Track Directly With Name (Instagram Header Placement) */}
                    {viewingStory.music?.title ? (
                      <Stack
                        direction="row"
                        spacing={0.6}
                        alignItems="center"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMuted((m) => !m);
                        }}
                        sx={{ mt: 0.2, cursor: 'pointer', minWidth: 0 }}
                      >
                        {!isMuted && !viewerModalBusy ? (
                          <MusicEqualizer color="#FFFFFF" size={10} />
                        ) : (
                          <Music size={11} color="#FFFFFF" style={{ flexShrink: 0 }} />
                        )}
                        <Typography
                          variant="caption"
                          noWrap
                          sx={{
                            color: 'rgba(255,255,255,0.94)',
                            fontWeight: 600,
                            fontSize: '0.72rem',
                            lineHeight: 1.2,
                            textShadow: '0 1px 4px rgba(0,0,0,0.6)',
                          }}
                        >
                          {viewingStory.music.artist
                            ? `${viewingStory.music.title} • ${viewingStory.music.artist}`
                            : viewingStory.music.title}
                        </Typography>
                      </Stack>
                    ) : (
                      viewingStory.dishName && (
                        <Typography
                          variant="caption"
                          noWrap
                          sx={{
                            display: 'block',
                            color: '#FDE68A',
                            fontWeight: 600,
                            fontSize: '0.7rem',
                          }}
                        >
                          {viewingStory.dishName}
                        </Typography>
                      )
                    )}
                  </Box>
                </Stack>

                {/* Right: Mute + Owner Menu + Close */}
                <Stack direction="row" spacing={0.25} alignItems="center" sx={{ flexShrink: 0 }}>
                  {(viewingStory.music?.audioUrl || viewingStory.mediaType === 'video') && (
                    <IconButton
                      size="small"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMuted((m) => !m);
                      }}
                      sx={{ color: '#FFFFFF' }}
                    >
                      {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    </IconButton>
                  )}

                  {(viewerIsOwner || isAdminViewer) && (
                    <IconButton
                      size="small"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuAnchorEl(e.currentTarget);
                      }}
                      sx={{ color: '#FFFFFF' }}
                    >
                      <MoreHorizontal size={18} />
                    </IconButton>
                  )}

                  <IconButton
                    size="small"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      closeStoryViewer();
                    }}
                    sx={{ color: '#FFFFFF' }}
                  >
                    <X size={20} />
                  </IconButton>
                </Stack>
              </Stack>
            </Box>

            {(viewerIsOwner || isAdminViewer) && (
              <Menu
                anchorEl={menuAnchorEl}
                open={Boolean(menuAnchorEl)}
                onClose={() => setMenuAnchorEl(null)}
              >
                {viewerIsOwner && (
                  <MenuItem onClick={() => openEditModal(viewingStory)}>
                    <ListItemIcon>
                      <Pencil size={15} />
                    </ListItemIcon>
                    <ListItemText primary="Edit Story" />
                  </MenuItem>
                )}
                <MenuItem
                  onClick={() => {
                    setMenuAnchorEl(null);
                    setLikesSheetOpen(true);
                  }}
                >
                  <ListItemIcon>
                    <Users size={15} />
                  </ListItemIcon>
                  <ListItemText primary={`Liked By (${totalLikesDisplay})`} />
                </MenuItem>
                <MenuItem onClick={() => handleDeleteStory(viewingStory)} sx={{ color: 'error.main' }}>
                  <ListItemIcon sx={{ color: 'error.main' }}>
                    <Trash2 size={15} />
                  </ListItemIcon>
                  <ListItemText primary="Delete Story" />
                </MenuItem>
              </Menu>
            )}

            {/* CENTER TEXT-ONLY STORY CONTENT */}
            {(viewingStory.mediaType === 'text' || !viewingStory.mediaUrl) && (
              <Box
                sx={{
                  position: 'relative',
                  zIndex: 3,
                  px: 3,
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 1.5,
                  pointerEvents: 'none',
                }}
              >
                <Box
                  sx={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    bgcolor: 'rgba(255,255,255,0.14)',
                    backdropFilter: 'blur(6px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Coffee size={26} color="#FDE68A" />
                </Box>
                <Typography
                  variant="h5"
                  fontWeight={800}
                  sx={{
                    color: '#FFFFFF',
                    lineHeight: 1.4,
                    textShadow: '0 2px 14px rgba(0,0,0,0.45)',
                  }}
                >
                  {viewingStory.caption}
                </Typography>
              </Box>
            )}

            {/* BOTTOM OVERLAY: DISH TAG + CAPTION + LIKE COUNT & PRIVATE OWNER/ADMIN LIKERS */}
            <Box sx={{ position: 'relative', zIndex: 6, px: 2, pb: 2, pt: 1 }}>
              {(viewingStory.dishName || viewingStory.rating) && (
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 1 }}>
                  {viewingStory.dishName && (
                    <Chip
                      size="small"
                      icon={<Coffee size={12} />}
                      label={viewingStory.dishName}
                      sx={{
                        height: 24,
                        bgcolor: 'rgba(255,255,255,0.18)',
                        backdropFilter: 'blur(8px)',
                        color: '#FFFFFF',
                        fontWeight: 700,
                        fontSize: '0.72rem',
                        '& .MuiChip-icon': { color: '#FDE68A' },
                      }}
                    />
                  )}
                  {viewingStory.rating && (
                    <Chip
                      size="small"
                      icon={<Star size={12} fill="#FBBF24" color="#FBBF24" />}
                      label={`${Number(viewingStory.rating).toFixed(1)}`}
                      sx={{
                        height: 24,
                        bgcolor: 'rgba(255,255,255,0.18)',
                        backdropFilter: 'blur(8px)',
                        color: '#FFFFFF',
                        fontWeight: 700,
                        fontSize: '0.72rem',
                      }}
                    />
                  )}
                </Stack>
              )}

              {viewingStory.mediaType !== 'text' && viewingStory.mediaUrl && viewingStory.caption && (
                <Typography
                  variant="body2"
                  sx={{
                    color: '#FFFFFF',
                    fontWeight: 500,
                    lineHeight: 1.42,
                    mb: 1.5,
                    textShadow: '0 1px 6px rgba(0,0,0,0.85)',
                  }}
                >
                  {viewingStory.caption}
                </Typography>
              )}

              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                {/* Left: Owner & Admin see Liked-By Profile Avatars; Others only see counter */}
                {canSeeLikeProfiles ? (
                  <Button
                    size="small"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setLikesSheetOpen(true);
                    }}
                    sx={{
                      px: 1.25,
                      py: 0.5,
                      borderRadius: 99,
                      bgcolor: 'rgba(255,255,255,0.16)',
                      backdropFilter: 'blur(8px)',
                      color: '#FFFFFF',
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.26)' },
                    }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      {likedProfiles.length > 0 ? (
                        <AvatarGroup
                          max={3}
                          sx={{
                            '& .MuiAvatar-root': {
                              width: 20,
                              height: 20,
                              fontSize: '0.62rem',
                              border: '1.5px solid #18181B',
                              bgcolor: '#9A3412',
                            },
                          }}
                        >
                          {likedProfiles.map((lp, idx) => (
                            <Avatar key={lp.viewerKey || idx}>
                              {(lp.userName || 'T')[0].toUpperCase()}
                            </Avatar>
                          ))}
                        </AvatarGroup>
                      ) : (
                        <Users size={14} />
                      )}
                      <Typography variant="caption" fontWeight={700} sx={{ color: '#FFFFFF' }}>
                        {totalLikesDisplay > 0
                          ? `Liked by ${totalLikesDisplay}`
                          : 'Activity (0)'}
                      </Typography>
                    </Stack>
                  </Button>
                ) : (
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.72)', fontWeight: 600 }}>
                    {activeGroup && activeGroup.stories.length > 1
                      ? `${activeStoryIndexInGroup + 1} / ${activeGroup.stories.length} • `
                      : ''}
                    Double-tap to ❤️
                  </Typography>
                )}

                {/* Right: Persistent Total Like Count Visible to Everyone */}
                <IconButton
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLikeStory(viewingStory._id);
                  }}
                  sx={{
                    px: 1.5,
                    py: 0.65,
                    borderRadius: 99,
                    bgcolor: viewerHasLiked ? 'rgba(239,68,68,0.28)' : 'rgba(255,255,255,0.16)',
                    backdropFilter: 'blur(8px)',
                    color: '#FFFFFF',
                    gap: 0.75,
                    '&:hover': {
                      bgcolor: viewerHasLiked ? 'rgba(239,68,68,0.38)' : 'rgba(255,255,255,0.26)',
                    },
                  }}
                >
                  <Heart
                    size={19}
                    fill={viewerHasLiked ? '#EF4444' : 'none'}
                    color={viewerHasLiked ? '#EF4444' : '#FFFFFF'}
                  />
                  <Typography variant="caption" fontWeight={800} sx={{ color: '#FFFFFF' }}>
                    {totalLikesDisplay}
                  </Typography>
                </IconButton>
              </Stack>
            </Box>

            {/* INSTAGRAM-STYLE "LIKED BY" PROFILE DRAWER (OWNER & ADMIN ONLY) */}
            {likesSheetOpen && canSeeLikeProfiles && (
              <Box
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setLikesSheetOpen(false);
                }}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  bgcolor: 'rgba(0,0,0,0.58)',
                  backdropFilter: 'blur(4px)',
                  zIndex: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                }}
              >
                <Paper
                  onClick={(e) => e.stopPropagation()}
                  elevation={8}
                  sx={{
                    bgcolor: '#18181B',
                    color: '#FFFFFF',
                    borderTopLeftRadius: 20,
                    borderTopRightRadius: 20,
                    p: 2,
                    maxHeight: '68%',
                    overflowY: 'auto',
                    borderTop: '1px solid rgba(255,255,255,0.14)',
                  }}
                >
                  <Box
                    sx={{
                      width: 40,
                      height: 4,
                      borderRadius: 99,
                      bgcolor: 'rgba(255,255,255,0.3)',
                      mx: 'auto',
                      mb: 1.5,
                    }}
                  />

                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Heart size={18} fill="#EF4444" color="#EF4444" />
                      <Typography variant="subtitle1" fontWeight={800}>
                        Liked by ({totalLikesDisplay})
                      </Typography>
                      <Chip
                        size="small"
                        label={isAdminViewer ? 'Admin View' : 'Your Story'}
                        sx={{
                          height: 19,
                          fontSize: '0.62rem',
                          fontWeight: 800,
                          bgcolor: 'rgba(251,191,36,0.2)',
                          color: '#FDE68A',
                        }}
                      />
                    </Stack>
                    <IconButton
                      size="small"
                      onClick={() => setLikesSheetOpen(false)}
                      sx={{ color: 'rgba(255,255,255,0.7)' }}
                    >
                      <X size={18} />
                    </IconButton>
                  </Stack>

                  {likedProfiles.length === 0 ? (
                    <Box sx={{ py: 3, textAlign: 'center', color: 'rgba(255,255,255,0.68)' }}>
                      <Typography variant="body2" fontWeight={600}>
                        {totalLikesDisplay > 0
                          ? `${totalLikesDisplay} likes saved. Naye likes par user profile yahan dikhegi.`
                          : 'Abhi tak kisi ne like nahi kiya hai.'}
                      </Typography>
                    </Box>
                  ) : (
                    <Stack spacing={1}>
                      {likedProfiles.map((lp, idx) => (
                        <Stack
                          key={lp.viewerKey || idx}
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          sx={{
                            p: 1,
                            borderRadius: 2.5,
                            bgcolor: 'rgba(255,255,255,0.06)',
                          }}
                        >
                          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                            <Avatar
                              sx={{
                                width: 38,
                                height: 38,
                                bgcolor: '#9A3412',
                                color: '#FFFFFF',
                                fontWeight: 800,
                                fontSize: '0.95rem',
                              }}
                            >
                              {(lp.userName || 'T')[0].toUpperCase()}
                            </Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="body2" fontWeight={700} noWrap>
                                {lp.userName || 'Tapri Guest'}
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.62)' }}>
                                {lp.userPhone
                                  ? isAdminViewer
                                    ? lp.userPhone
                                    : `••••••${String(lp.userPhone).slice(-4)}`
                                  : 'Tapri Visitor'}
                                {lp.likedAt ? ` • ${formatTimeAgo(lp.likedAt)}` : ''}
                              </Typography>
                            </Box>
                          </Stack>
                          <Heart size={15} fill="#EF4444" color="#EF4444" />
                        </Stack>
                      ))}
                    </Stack>
                  )}
                </Paper>
              </Box>
            )}
          </Box>
        )}
      </Dialog>

      {/* ==================== INSTAGRAM 9:16 STORY STUDIO (CREATE / EDIT) ==================== */}
      <Dialog
        open={storyModalOpen}
        onClose={closeStudioModal}
        maxWidth={false}
        PaperProps={{
          sx: {
            width: { xs: '100vw', sm: 420 },
            height: { xs: '100dvh', sm: 740 },
            maxWidth: '100vw',
            maxHeight: { xs: '100dvh', sm: '94vh' },
            m: { xs: 0, sm: 2 },
            borderRadius: { xs: 0, sm: 4 },
            overflow: 'hidden',
            bgcolor: '#09090B',
            color: '#FFFFFF',
            boxShadow: '0 25px 60px rgba(0,0,0,0.65)',
          },
        }}
        slotProps={{
          backdrop: {
            sx: { backgroundColor: 'rgba(0, 0, 0, 0.88)', backdropFilter: 'blur(8px)' },
          },
        }}
      >
        <Box
          component="form"
          onSubmit={handleSaveStory}
          sx={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            overflow: 'hidden',
            background:
              storyForm.mediaType === 'text' || !storyForm.mediaUrl
                ? getGradientForHex(storyForm.bgColor)
                : '#09090B',
          }}
        >
          {/* LIVE FULL-BLEED MEDIA PREVIEW IN STUDIO */}
          {storyForm.mediaType === 'video' && storyForm.mediaUrl ? (
            <Box
              component="video"
              src={storyForm.mediaUrl}
              autoPlay
              loop
              muted
              playsInline
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                zIndex: 1,
              }}
            />
          ) : storyForm.mediaType === 'image' && storyForm.mediaUrl ? (
            <Box
              component="img"
              src={storyForm.mediaUrl}
              alt="Story preview"
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                zIndex: 1,
              }}
            />
          ) : null}

          {/* TOP & BOTTOM STUDIO SCRIMS */}
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 120,
              background: 'linear-gradient(180deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 100%)',
              zIndex: 2,
              pointerEvents: 'none',
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 250,
              background:
                'linear-gradient(0deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.55) 60%, rgba(0,0,0,0) 100%)',
              zIndex: 2,
              pointerEvents: 'none',
            }}
          />

          {/* TOP BAR: CLOSE + LIVE NAME/MUSIC PREVIEW + INSTAGRAM TOOL ICONS */}
          <Box sx={{ position: 'relative', zIndex: 6, p: 1.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
                <IconButton
                  onClick={closeStudioModal}
                  disabled={submitting}
                  size="small"
                  sx={{
                    bgcolor: 'rgba(0,0,0,0.45)',
                    color: '#FFFFFF',
                    backdropFilter: 'blur(6px)',
                    '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' },
                  }}
                >
                  <X size={20} />
                </IconButton>

                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    variant="subtitle2"
                    fontWeight={700}
                    noWrap
                    sx={{ color: '#FFFFFF', fontSize: '0.84rem', lineHeight: 1.2 }}
                  >
                    {storyForm.userName.trim() || (editingStoryId ? 'Edit Story' : 'Your Story')}
                  </Typography>
                  {storyForm.music?.title ? (
                    <Stack
                      direction="row"
                      spacing={0.5}
                      alignItems="center"
                      onClick={() => setStudioSheet('music')}
                      sx={{ cursor: 'pointer', mt: 0.2 }}
                    >
                      <MusicEqualizer color="#FDE68A" size={10} />
                      <Typography variant="caption" noWrap sx={{ color: '#FDE68A', fontWeight: 600 }}>
                        {storyForm.music.title} ({formatAudioTime(currentClipStart)})
                      </Typography>
                    </Stack>
                  ) : (
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.68)', fontSize: '0.68rem' }}>
                      {activeDurationObj.fullLabel}
                    </Typography>
                  )}
                </Box>
              </Stack>

              <Stack direction="row" spacing={0.75} alignItems="center">
                <Tooltip title="Select Photo or Video (+)">
                  <IconButton
                    onClick={() => triggerMediaPicker('image/*,video/*')}
                    disabled={uploadingMedia}
                    size="small"
                    sx={{
                      bgcolor: 'rgba(0,0,0,0.48)',
                      color: '#FFFFFF',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' },
                    }}
                  >
                    <Plus size={18} />
                  </IconButton>
                </Tooltip>

                <Tooltip title="Add / Trim Music">
                  <IconButton
                    onClick={() => setStudioSheet((s) => (s === 'music' ? null : 'music'))}
                    size="small"
                    sx={{
                      bgcolor: storyForm.music?.title ? '#D97706' : 'rgba(0,0,0,0.48)',
                      color: '#FFFFFF',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      '&:hover': { bgcolor: '#B45309' },
                    }}
                  >
                    <Music size={17} />
                  </IconButton>
                </Tooltip>

                <Tooltip title="Text Story Mode (Aa)">
                  <IconButton
                    onClick={() =>
                      setStoryForm((p) => ({
                        ...p,
                        mediaType: p.mediaType === 'text' ? 'image' : 'text',
                      }))
                    }
                    size="small"
                    sx={{
                      bgcolor: storyForm.mediaType === 'text' ? '#9A3412' : 'rgba(0,0,0,0.48)',
                      color: '#FFFFFF',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid rgba(255,255,255,0.2)',
                    }}
                  >
                    <Type size={17} />
                  </IconButton>
                </Tooltip>

                <Tooltip title="Dish Tag & Rating">
                  <IconButton
                    onClick={() => setStudioSheet((s) => (s === 'dish' ? null : 'dish'))}
                    size="small"
                    sx={{
                      bgcolor: storyForm.dishName ? '#9A3412' : 'rgba(0,0,0,0.48)',
                      color: '#FFFFFF',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid rgba(255,255,255,0.2)',
                    }}
                  >
                    <Coffee size={17} />
                  </IconButton>
                </Tooltip>

                <Tooltip title="Theme Color">
                  <IconButton
                    onClick={handleCycleThemeColor}
                    size="small"
                    sx={{
                      bgcolor: 'rgba(0,0,0,0.48)',
                      color: '#FFFFFF',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid rgba(255,255,255,0.2)',
                    }}
                  >
                    <Palette size={17} />
                  </IconButton>
                </Tooltip>

                <Tooltip title="Story Duration">
                  <IconButton
                    onClick={() => setStudioSheet((s) => (s === 'duration' ? null : 'duration'))}
                    size="small"
                    sx={{
                      bgcolor: 'rgba(0,0,0,0.48)',
                      color: '#FFFFFF',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid rgba(255,255,255,0.2)',
                    }}
                  >
                    <Clock size={17} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>

            {feedbackMsg && (
              <Alert
                severity="warning"
                onClose={() => setFeedbackMsg('')}
                sx={{ mt: 1.25, borderRadius: 2.5, py: 0.25 }}
              >
                {feedbackMsg}
              </Alert>
            )}
          </Box>

          {/* CENTER STAGE: + PICKER OR TEXT STORY PREVIEW */}
          <Box
            sx={{
              position: 'relative',
              zIndex: 4,
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              px: 3,
            }}
          >
            {uploadingMedia ? (
              <Stack alignItems="center" spacing={1.5}>
                <CircularProgress size={42} sx={{ color: '#FBBF24' }} />
                <Typography variant="body2" fontWeight={700} sx={{ color: '#FFFFFF' }}>
                  Uploading your story media...
                </Typography>
              </Stack>
            ) : storyForm.mediaType === 'text' ? (
              <Box sx={{ width: '100%', textAlign: 'center' }}>
                <TextField
                  multiline
                  fullWidth
                  maxRows={5}
                  placeholder="Tap to type your Chai Tapri vibe..."
                  value={storyForm.caption}
                  onChange={(e) => setStoryForm((p) => ({ ...p, caption: e.target.value }))}
                  variant="standard"
                  InputProps={{
                    disableUnderline: true,
                    sx: {
                      color: '#FFFFFF',
                      fontSize: '1.45rem',
                      fontWeight: 800,
                      textAlign: 'center',
                      '& textarea': { textAlign: 'center', lineHeight: 1.38 },
                    },
                  }}
                />
              </Box>
            ) : !storyForm.mediaUrl ? (
              <Stack alignItems="center" spacing={2}>
                <Box
                  onClick={() => triggerMediaPicker('image/*,video/*')}
                  sx={{
                    width: 108,
                    height: 108,
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.14)',
                    border: '2px dashed rgba(255,255,255,0.65)',
                    backdropFilter: 'blur(10px)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'transform 0.16s ease, background 0.16s ease',
                    '&:hover': {
                      transform: 'scale(1.06)',
                      background: 'rgba(255,255,255,0.22)',
                    },
                  }}
                >
                  <Plus size={38} color="#FFFFFF" strokeWidth={2.4} />
                </Box>

                <Box textAlign="center">
                  <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#FFFFFF' }}>
                    Tap + to add Photo or Video
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                    Photos up to 5MB • Reels/Video up to 30s
                  </Typography>
                </Box>

                <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent="center">
                  <Button
                    size="small"
                    startIcon={<ImageIcon size={15} />}
                    onClick={() => triggerMediaPicker('image/*')}
                    sx={{
                      bgcolor: 'rgba(255,255,255,0.16)',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      borderRadius: 99,
                      px: 1.5,
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.26)' },
                    }}
                  >
                    Photo
                  </Button>
                  <Button
                    size="small"
                    startIcon={<Video size={15} />}
                    onClick={() => triggerMediaPicker('video/*')}
                    sx={{
                      bgcolor: 'rgba(255,255,255,0.16)',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      borderRadius: 99,
                      px: 1.5,
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.26)' },
                    }}
                  >
                    Video (30s)
                  </Button>
                  <Button
                    size="small"
                    startIcon={<Music size={15} />}
                    onClick={() => setStudioSheet('music')}
                    sx={{
                      bgcolor: 'rgba(251,191,36,0.22)',
                      color: '#FDE68A',
                      fontWeight: 700,
                      borderRadius: 99,
                      px: 1.5,
                      textTransform: 'none',
                      '&:hover': { bgcolor: 'rgba(251,191,36,0.34)' },
                    }}
                  >
                    Music
                  </Button>
                </Stack>
              </Stack>
            ) : null}
          </Box>

          {/* BOTTOM COMPOSER BAR */}
          <Box sx={{ position: 'relative', zIndex: 6, p: 1.75 }}>
            {storyForm.dishName && (
              <Chip
                size="small"
                icon={<Coffee size={12} />}
                label={`${storyForm.dishName} • ★ ${storyForm.rating}`}
                onDelete={() => setStoryForm((p) => ({ ...p, dishName: '' }))}
                sx={{
                  mb: 1,
                  bgcolor: 'rgba(255,255,255,0.18)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  backdropFilter: 'blur(8px)',
                  '& .MuiChip-icon': { color: '#FDE68A' },
                  '& .MuiChip-deleteIcon': { color: 'rgba(255,255,255,0.75)' },
                }}
              />
            )}

            {storyForm.mediaType !== 'text' && (
              <TextField
                fullWidth
                size="small"
                placeholder="Write a caption... (e.g. Kadak Kulhad Chai vibe!)"
                value={storyForm.caption}
                onChange={(e) => setStoryForm((p) => ({ ...p, caption: e.target.value }))}
                sx={{
                  mb: 1,
                  '& .MuiOutlinedInput-root': {
                    bgcolor: 'rgba(0,0,0,0.48)',
                    backdropFilter: 'blur(10px)',
                    color: '#FFFFFF',
                    borderRadius: 3,
                    fontSize: '0.88rem',
                    '& fieldset': { borderColor: 'rgba(255,255,255,0.24)' },
                    '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.45)' },
                    '&.Mui-focused fieldset': { borderColor: '#FBBF24' },
                  },
                }}
              />
            )}

            <Stack direction="row" spacing={1} alignItems="center">
              <TextField
                required
                size="small"
                placeholder="Your Name *"
                value={storyForm.userName}
                onChange={(e) => setStoryForm((p) => ({ ...p, userName: e.target.value }))}
                sx={{
                  flex: 1,
                  '& .MuiOutlinedInput-root': {
                    bgcolor: 'rgba(0,0,0,0.48)',
                    backdropFilter: 'blur(10px)',
                    color: '#FFFFFF',
                    borderRadius: 99,
                    fontSize: '0.84rem',
                    '& fieldset': { borderColor: 'rgba(255,255,255,0.24)' },
                    '&.Mui-focused fieldset': { borderColor: '#FBBF24' },
                  },
                }}
              />

              <Button
                type="submit"
                variant="contained"
                disabled={submitting || uploadingMedia}
                endIcon={<Send size={15} />}
                sx={{
                  bgcolor: '#FFFFFF',
                  color: '#09090B',
                  fontWeight: 800,
                  borderRadius: 99,
                  px: 2.25,
                  py: 0.9,
                  textTransform: 'none',
                  flexShrink: 0,
                  '&:hover': { bgcolor: '#FEF3C7' },
                  '&.Mui-disabled': { bgcolor: 'rgba(255,255,255,0.45)', color: '#18181B' },
                }}
              >
                {submitting
                  ? 'Sharing...'
                  : editingStoryId
                    ? 'Update'
                    : 'Share Story'}
              </Button>
            </Stack>
          </Box>

          {/* SLIDE-UP INSTAGRAM MUSIC (WITH PART SCRUBBER) / DISH / DURATION SHEETS */}
          {studioSheet && (
            <Box
              onClick={() => setStudioSheet(null)}
              sx={{
                position: 'absolute',
                inset: 0,
                bgcolor: 'rgba(0,0,0,0.55)',
                backdropFilter: 'blur(4px)',
                zIndex: 10,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
              }}
            >
              <Paper
                onClick={(e) => e.stopPropagation()}
                elevation={8}
                sx={{
                  bgcolor: '#18181B',
                  color: '#FFFFFF',
                  borderTopLeftRadius: 20,
                  borderTopRightRadius: 20,
                  p: 2,
                  maxHeight: '78%',
                  overflowY: 'auto',
                  borderTop: '1px solid rgba(255,255,255,0.14)',
                }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 4,
                    borderRadius: 99,
                    bgcolor: 'rgba(255,255,255,0.3)',
                    mx: 'auto',
                    mb: 1.5,
                  }}
                />

                {studioSheet === 'music' && (
                  <Box>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Music size={18} color="#FBBF24" />
                        <Typography variant="subtitle1" fontWeight={800}>
                          Music &amp; Line Selector
                        </Typography>
                      </Stack>
                      <IconButton
                        size="small"
                        onClick={() => {
                          stopPreviewAudio();
                          setStudioSheet(null);
                        }}
                        sx={{ color: 'rgba(255,255,255,0.7)' }}
                      >
                        <X size={18} />
                      </IconButton>
                    </Stack>

                    {/* INSTAGRAM-STYLE SONG PART / LINE SCRUBBER */}
                    {storyForm.musicTrackId && storyForm.music?.audioUrl && (
                      <Paper
                        elevation={0}
                        sx={{
                          p: 1.5,
                          mb: 1.75,
                          borderRadius: 3,
                          bgcolor: 'rgba(251, 191, 36, 0.1)',
                          border: '1px solid rgba(251, 191, 36, 0.45)',
                          color: '#FFFFFF',
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="caption" sx={{ color: '#FDE68A', fontWeight: 800 }}>
                              SELECTED PART ({STORY_CLIP_SECONDS}s)
                            </Typography>
                            <Typography variant="body2" fontWeight={800} noWrap>
                              {formatAudioTime(currentClipStart)} —{' '}
                              {formatAudioTime(
                                Math.min(selectedTrackDuration, currentClipStart + STORY_CLIP_SECONDS)
                              )}
                            </Typography>
                          </Box>

                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<RotateCcw size={13} />}
                            onClick={() => {
                              const track = MUSIC_PRESETS.find(
                                (m) => m.id === storyForm.musicTrackId
                              );
                              if (track) startPreviewTrackAt(track, currentClipStart);
                            }}
                            sx={{
                              bgcolor: '#FBBF24',
                              color: '#09090B',
                              fontWeight: 800,
                              fontSize: '0.7rem',
                              borderRadius: 99,
                              textTransform: 'none',
                              '&:hover': { bgcolor: '#F59E0B' },
                            }}
                          >
                            Play Part
                          </Button>
                        </Stack>

                        {/* Visual Audio Waveform Bars */}
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '3px',
                            height: 36,
                            px: 0.5,
                            mb: 0.5,
                          }}
                        >
                          {WAVEFORM_HEIGHTS.map((h, idx) => {
                            const barStart = (idx / WAVEFORM_HEIGHTS.length) * selectedTrackDuration;
                            const inClipWindow =
                              barStart >= currentClipStart &&
                              barStart <= currentClipStart + STORY_CLIP_SECONDS;
                            return (
                              <Box
                                key={idx}
                                sx={{
                                  flex: 1,
                                  height: `${h}%`,
                                  borderRadius: 99,
                                  bgcolor: inClipWindow ? '#FBBF24' : 'rgba(255,255,255,0.24)',
                                  transition: 'background-color 0.15s ease',
                                }}
                              />
                            );
                          })}
                        </Box>

                        <Slider
                          size="small"
                          min={0}
                          max={maxClipStart}
                          value={currentClipStart}
                          onChange={(_, val) => handleMusicStartTimeChange(val)}
                          sx={{
                            color: '#FBBF24',
                            '& .MuiSlider-thumb': { width: 16, height: 16 },
                          }}
                        />

                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Stack direction="row" spacing={0.75}>
                            <Chip
                              size="small"
                              label="-10s"
                              onClick={() => handleMusicStartTimeChange(currentClipStart - 10)}
                              sx={{
                                height: 22,
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                bgcolor: 'rgba(255,255,255,0.14)',
                                color: '#FFFFFF',
                              }}
                            />
                            <Chip
                              size="small"
                              label="+10s"
                              onClick={() =>
                                handleMusicStartTimeChange(
                                  Math.min(maxClipStart, currentClipStart + 10)
                                )
                              }
                              sx={{
                                height: 22,
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                bgcolor: 'rgba(255,255,255,0.14)',
                                color: '#FFFFFF',
                              }}
                            />
                          </Stack>
                          <Button
                            size="small"
                            onClick={() => {
                              stopPreviewAudio();
                              setStudioSheet(null);
                            }}
                            sx={{
                              color: '#FDE68A',
                              fontWeight: 800,
                              textTransform: 'none',
                              fontSize: '0.78rem',
                            }}
                          >
                            Done ✓
                          </Button>
                        </Stack>
                      </Paper>
                    )}

                    <Stack spacing={1}>
                      {MUSIC_PRESETS.map((track) => {
                        const isSelected = storyForm.musicTrackId === track.id;
                        const isPlaying = previewPlayingId === track.id;
                        return (
                          <Paper
                            key={track.id || 'none'}
                            onClick={() => handleMusicPresetSelect(track)}
                            sx={{
                              p: 1.25,
                              borderRadius: 2.5,
                              bgcolor: isSelected
                                ? 'rgba(251, 191, 36, 0.16)'
                                : 'rgba(255,255,255,0.06)',
                              border: isSelected
                                ? '1px solid #FBBF24'
                                : '1px solid rgba(255,255,255,0.08)',
                              color: '#FFFFFF',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 1.5,
                              '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' },
                            }}
                          >
                            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                              <Box
                                sx={{
                                  width: 40,
                                  height: 40,
                                  borderRadius: 2,
                                  bgcolor: track.id ? '#9A3412' : 'rgba(255,255,255,0.1)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {isPlaying ? (
                                  <MusicEqualizer color="#FBBF24" size={16} />
                                ) : (
                                  <Music size={17} color={track.id ? '#FDE68A' : '#A1A1AA'} />
                                )}
                              </Box>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" fontWeight={700} noWrap>
                                  {track.title}
                                </Typography>
                                <Typography
                                  variant="caption"
                                  noWrap
                                  sx={{ color: 'rgba(255,255,255,0.65)', display: 'block' }}
                                >
                                  {track.artist}
                                </Typography>
                              </Box>
                            </Stack>

                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
                              {track.audioUrl && (
                                <IconButton
                                  size="small"
                                  onClick={(e) => handleTogglePreviewMusic(track, e)}
                                  sx={{
                                    bgcolor: 'rgba(255,255,255,0.12)',
                                    color: '#FFFFFF',
                                    '&:hover': { bgcolor: 'rgba(255,255,255,0.22)' },
                                  }}
                                >
                                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                                </IconButton>
                              )}
                              {isSelected && <Check size={17} color="#FBBF24" />}
                            </Stack>
                          </Paper>
                        );
                      })}
                    </Stack>
                  </Box>
                )}

                {studioSheet === 'dish' && (
                  <Stack spacing={1.75}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="subtitle1" fontWeight={800}>
                        Dish Tag, Rating &amp; Owner Phone
                      </Typography>
                      <IconButton
                        size="small"
                        onClick={() => setStudioSheet(null)}
                        sx={{ color: 'rgba(255,255,255,0.7)' }}
                      >
                        <X size={18} />
                      </IconButton>
                    </Stack>

                    <TextField
                      fullWidth
                      size="small"
                      label="Chai / Dish Name (Optional)"
                      placeholder="e.g. Kulhad Adrak Chai"
                      value={storyForm.dishName}
                      onChange={(e) => setStoryForm((p) => ({ ...p, dishName: e.target.value }))}
                      sx={{
                        '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.7)' },
                        '& .MuiOutlinedInput-root': {
                          color: '#FFFFFF',
                          '& fieldset': { borderColor: 'rgba(255,255,255,0.25)' },
                        },
                      }}
                    />

                    <Box>
                      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }} display="block">
                        Tapri Rating
                      </Typography>
                      <Rating
                        value={Number(storyForm.rating) || 5}
                        onChange={(_, val) => setStoryForm((p) => ({ ...p, rating: val || 5 }))}
                      />
                    </Box>

                    <TextField
                      fullWidth
                      size="small"
                      label="Phone (Optional — Edit/Delete & Like Profiles)"
                      placeholder="10-digit mobile"
                      value={storyForm.userPhone}
                      onChange={(e) => setStoryForm((p) => ({ ...p, userPhone: e.target.value }))}
                      sx={{
                        '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.7)' },
                        '& .MuiOutlinedInput-root': {
                          color: '#FFFFFF',
                          '& fieldset': { borderColor: 'rgba(255,255,255,0.25)' },
                        },
                      }}
                    />

                    <Button
                      fullWidth
                      variant="contained"
                      onClick={() => setStudioSheet(null)}
                      sx={{
                        bgcolor: '#FBBF24',
                        color: '#09090B',
                        fontWeight: 800,
                        borderRadius: 2.5,
                        '&:hover': { bgcolor: '#F59E0B' },
                      }}
                    >
                      Done
                    </Button>
                  </Stack>
                )}

                {studioSheet === 'duration' && (
                  <Stack spacing={1.25}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="subtitle1" fontWeight={800}>
                        Story Visibility Duration
                      </Typography>
                      <IconButton
                        size="small"
                        onClick={() => setStudioSheet(null)}
                        sx={{ color: 'rgba(255,255,255,0.7)' }}
                      >
                        <X size={18} />
                      </IconButton>
                    </Stack>

                    <TextField
                      select
                      fullWidth
                      size="small"
                      value={storyForm.durationMinutes}
                      onChange={(e) => {
                        setStoryForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }));
                        setStudioSheet(null);
                      }}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          color: '#FFFFFF',
                          '& fieldset': { borderColor: 'rgba(255,255,255,0.25)' },
                        },
                      }}
                    >
                      {DURATION_OPTIONS.map((opt) => (
                        <MenuItem key={opt.minutes} value={opt.minutes}>
                          {opt.fullLabel}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>
                )}
              </Paper>
            </Box>
          )}
        </Box>
      </Dialog>
    </Box>
  );
}