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
  LinearProgress,
  Menu,
  ListItemIcon,
  ListItemText,
  Paper,
  Rating,
  Alert,
  CircularProgress,
  Tooltip,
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
} from 'lucide-react';
import { http } from '../services/api';

const STORY_DURATION_MS = 30000;
const MAX_VIDEO_SECONDS = 30;
const SEEN_STORIES_KEY = 'tapri_seen_story_ids_v1';
const LIKED_STORIES_KEY = 'tapri_liked_story_ids_v1';
const OWNER_STORIES_KEY = 'tapri_owned_story_ids_v1';
const USER_PHONE_KEY = 'tapri_user_phone_v1';
const USER_NAME_KEY = 'tapri_user_name_v1';
const VIEWER_ID_KEY = 'tapri_viewer_id_v1';
const MAX_DURATION_MINUTES = 48 * 60; // 2880 minutes = 48 hours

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

function getSavedPhone() {
  try {
    return localStorage.getItem(USER_PHONE_KEY) || '';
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
    return localStorage.getItem(USER_NAME_KEY) || '';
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

function getGradientForHex(hex) {
  const found = TAPRI_CARD_COLORS.find(
    (c) => c.hex.toLowerCase() === String(hex || '').toLowerCase()
  );
  return found ? found.gradient : hex || TAPRI_CARD_COLORS[0].gradient;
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
  music: { title: '', artist: '', audioUrl: '' },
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

export default function BannerAndStoriesSection({ onNavigateLink }) {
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

  // Viewer state
  const [viewingStory, setViewingStory] = useState(null);
  const [storyProgress, setStoryProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);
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

  const canManageStory = useCallback(
    (story) => {
      if (!story) return false;
      const idStr = String(story._id);
      if (ownedSet.has(idStr)) return true;
      const myPhone = normalizePhone(getSavedPhone());
      const storyPhone = normalizePhone(story.userPhone || '');
      return Boolean(myPhone && storyPhone && myPhone === storyPhone);
    },
    [ownedSet]
  );

  // Unseen first, seen stories at the end (just like Instagram)
  const orderedStories = useMemo(() => {
    const unseen = stories.filter((s) => !seenSet.has(String(s._id)));
    const seen = stories
      .filter((s) => seenSet.has(String(s._id)))
      .sort((a, b) => seenIds.indexOf(String(a._id)) - seenIds.indexOf(String(b._id)));
    return [...unseen, ...seen];
  }, [stories, seenSet, seenIds]);

  const activeStoryIndex = useMemo(() => {
    if (!viewingStory) return -1;
    return orderedStories.findIndex((s) => String(s._id) === String(viewingStory._id));
  }, [orderedStories, viewingStory]);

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
    setIsPaused(false);
    setHeartBurst(false);
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    elapsedRef.current = 0;
    setViewingStory(null);
    setStoryProgress(0);
  }, []);

  const handleOpenStory = useCallback(
    (story) => {
      if (!story) return;
      stopPreviewAudio();
      setMenuAnchorEl(null);
      setIsPaused(false);
      setHeartBurst(false);
      elapsedRef.current = 0;
      setStoryProgress(0);
      setViewingStory(story);
      const updatedSeen = saveSeenStoryId(story._id);
      if (updatedSeen) setSeenIds(updatedSeen);
    },
    [stopPreviewAudio]
  );

  const handleNextStory = useCallback(() => {
    if (activeStoryIndex >= 0 && activeStoryIndex + 1 < orderedStories.length) {
      handleOpenStory(orderedStories[activeStoryIndex + 1]);
    } else {
      closeStoryViewer();
    }
  }, [activeStoryIndex, orderedStories, handleOpenStory, closeStoryViewer]);

  const handlePrevStory = useCallback(() => {
    if (activeStoryIndex > 0) {
      handleOpenStory(orderedStories[activeStoryIndex - 1]);
    } else {
      elapsedRef.current = 0;
      setStoryProgress(0);
      if (viewerVideoRef.current) {
        viewerVideoRef.current.currentTime = 0;
      }
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
    }
  }, [activeStoryIndex, orderedStories]);

  // Sync viewer audio & video playback
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    if (!viewingStory?.music?.audioUrl) {
      el.pause();
      el.currentTime = 0;
      return;
    }

    if (el.getAttribute('data-src') !== viewingStory.music.audioUrl) {
      el.src = viewingStory.music.audioUrl;
      el.setAttribute('data-src', viewingStory.music.audioUrl);
      el.load();
    }

    el.loop = true;
    el.muted = isMuted;

    if (!isPaused && !menuAnchorEl) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [viewingStory, isMuted, isPaused, menuAnchorEl]);

  useEffect(() => {
    const vEl = viewerVideoRef.current;
    if (!vEl) return;
    vEl.muted = isMuted || Boolean(viewingStory?.music?.audioUrl);
    if (!isPaused && !menuAnchorEl) {
      vEl.play().catch(() => {});
    } else {
      vEl.pause();
    }
  }, [viewingStory, isMuted, isPaused, menuAnchorEl]);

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
      if (!isPaused && !menuAnchorEl) {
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
  }, [viewingStory?._id, isPaused, menuAnchorEl, handleNextStory]);

  const loadData = useCallback(async () => {
    try {
      const [bRes, sRes] = await Promise.all([
        http.get('/banners').catch(() => ({ success: false, banners: [] })),
        http.get('/stories/feedback').catch(() => ({ success: false, stories: [] })),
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
          }
        : { title: '', artist: '', audioUrl: '' },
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

  const handleTogglePreviewMusic = (track, e) => {
    e?.stopPropagation();
    const pEl = previewAudioRef.current;
    if (!pEl || !track?.audioUrl) return;

    if (previewPlayingId === track.id) {
      stopPreviewAudio();
      return;
    }

    pEl.src = track.audioUrl;
    pEl.loop = true;
    pEl.play().catch(() => {});
    setPreviewPlayingId(track.id);
  };

  const handleMusicPresetSelect = (track) => {
    setStoryForm((prev) => ({
      ...prev,
      musicTrackId: track.id,
      music: track.id
        ? { title: track.title, artist: track.artist, audioUrl: track.audioUrl }
        : { title: '', artist: '', audioUrl: '' },
    }));
    if (!track.id) {
      stopPreviewAudio();
    }
    setStudioSheet(null);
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

    const mins = Math.min(
      MAX_DURATION_MINUTES,
      Math.max(1, Number(storyForm.durationMinutes) || 1440)
    );

    const payload = {
      ...storyForm,
      userName: cleanName,
      caption: storyForm.caption.trim() || `${cleanName}'s Chai Tapri vibe`,
      userPhone: cleanPhone,
      durationMinutes: mins,
    };

    setSubmitting(true);
    setFeedbackMsg('');
    try {
      if (editingStoryId) {
        const res = await http.patch(`/stories/feedback/${editingStoryId}`, payload, {
          headers: cleanPhone ? { 'x-user-phone': cleanPhone } : {},
        });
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

    try {
      const res = await http.delete(`/stories/feedback/${storyId}`, {
        data: cleanPhone ? { userPhone: cleanPhone } : {},
        headers: cleanPhone ? { 'x-user-phone': cleanPhone } : {},
      });
      if (res?.success) {
        setStories((prev) => prev.filter((s) => String(s._id) !== String(storyId)));
        if (viewingStory && String(viewingStory._id) === String(storyId)) {
          closeStoryViewer();
        }
      }
    } catch (_) {}
  };

  // Instagram-style: 1 like per user per story
  const handleLikeStory = async (storyId) => {
    const idStr = String(storyId);
    if (likedSet.has(idStr)) return;

    const nextLiked = addIdToList(LIKED_STORIES_KEY, idStr);
    setLikedIds(nextLiked);

    setStories((prev) =>
      prev.map((s) =>
        String(s._id) === idStr
          ? { ...s, likesCount: Number(s.likesCount || 0) + 1 }
          : s
      )
    );
    setViewingStory((prev) =>
      prev && String(prev._id) === idStr
        ? { ...prev, likesCount: Number(prev.likesCount || 0) + 1 }
        : prev
    );

    try {
      const res = await http.post(`/stories/feedback/${idStr}/like`, {
        viewerKey: getViewerKey(),
      });
      if (res?.success && res.story) {
        setStories((prev) =>
          prev.map((s) => (String(s._id) === idStr ? res.story : s))
        );
        setViewingStory((prev) =>
          prev && String(prev._id) === idStr ? res.story : prev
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

  const unseenCount = stories.filter((s) => !seenSet.has(String(s._id))).length;
  const viewerIsOwner = viewingStory ? canManageStory(viewingStory) : false;
  const viewerHasLiked = viewingStory ? likedSet.has(String(viewingStory._id)) : false;
  const activeDurationObj =
    DURATION_OPTIONS.find((d) => d.minutes === Number(storyForm.durationMinutes)) ||
    DURATION_OPTIONS[5];

  return (
    <Box sx={{ mb: 2.5 }}>
      <audio ref={audioRef} preload="none" />
      <audio ref={previewAudioRef} preload="none" />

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
                {unseenCount > 0 && (
                  <Chip
                    size="small"
                    label={`${unseenCount} New`}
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
                Photo, 30s video &amp; music vibes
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

          {/* Published Story Rings */}
          {orderedStories.map((story) => {
            const isSeen = seenSet.has(String(story._id));
            return (
              <Box
                key={story._id}
                onClick={() => handleOpenStory(story)}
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
                <Box
                  sx={{
                    p: '2.5px',
                    borderRadius: '50%',
                    background: isSeen ? '#D4D4D8' : CHAI_UI.igStoryRing,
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
                    {story.mediaType === 'video' && story.mediaUrl ? (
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
                          src={story.mediaUrl}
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
                        src={story.mediaType === 'image' ? story.mediaUrl : undefined}
                        alt={story.userName}
                        sx={{
                          width: 58,
                          height: 58,
                          background: getGradientForHex(story.bgColor),
                          color: '#FFFDF9',
                          fontWeight: 800,
                          fontSize: '1.1rem',
                        }}
                      >
                        {(story.userName || story.dishName || 'C')[0].toUpperCase()}
                      </Avatar>
                    )}
                  </Box>
                </Box>

                <Typography
                  variant="caption"
                  noWrap
                  sx={{
                    mt: 0.7,
                    width: '100%',
                    textAlign: 'center',
                    fontSize: '0.72rem',
                    fontWeight: isSeen ? 500 : 700,
                    color: isSeen ? '#71717A' : CHAI_UI.ink,
                  }}
                >
                  {story.userName || 'Tapri Guest'}
                </Typography>

                {story.music?.title ? (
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
                      {story.music.title}
                    </Typography>
                  </Stack>
                ) : (
                  story.dishName && (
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
                      {story.dishName}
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

            {/* TOP PROGRESS + HEADER (NAME & MUSIC TOGETHER LIKE INSTAGRAM!) */}
            <Box sx={{ position: 'relative', zIndex: 6, pt: 1.25, px: 1.5 }}>
              <Stack direction="row" spacing={0.5} sx={{ mb: 1.25 }}>
                {orderedStories.map((st, i) => {
                  const barVal =
                    i < activeStoryIndex ? 100 : i === activeStoryIndex ? storyProgress : 0;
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
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMuted((m) => !m);
                        }}
                        sx={{ mt: 0.2, cursor: 'pointer', minWidth: 0 }}
                      >
                        {!isMuted && !isPaused ? (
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

                  {viewerIsOwner && (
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

            {viewerIsOwner && (
              <Menu
                anchorEl={menuAnchorEl}
                open={Boolean(menuAnchorEl)}
                onClose={() => setMenuAnchorEl(null)}
              >
                <MenuItem onClick={() => openEditModal(viewingStory)}>
                  <ListItemIcon>
                    <Pencil size={15} />
                  </ListItemIcon>
                  <ListItemText primary="Edit Story" />
                </MenuItem>
                <MenuItem onClick={() => handleDeleteStory(viewingStory)} sx={{ color: 'error.main' }}>
                  <ListItemIcon sx={{ color: 'error.main' }}>
                    <Trash2 size={15} />
                  </ListItemIcon>
                  <ListItemText primary="Delete Story" />
                </MenuItem>
              </Menu>
            )}

            {/* CENTER TEXT-ONLY STORY CONTENT (when mediaType === 'text') */}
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

            {/* BOTTOM OVERLAY: DISH TAG + CAPTION + LIKE */}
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

              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.72)', fontWeight: 600 }}>
                  Story {activeStoryIndex + 1} of {orderedStories.length} • Double-tap to ❤️
                </Typography>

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
                    {viewingStory.likesCount || 0}
                  </Typography>
                </IconButton>
              </Stack>
            </Box>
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
              {/* Left: Close + Live Header Preview */}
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
                        {storyForm.music.title}
                      </Typography>
                    </Stack>
                  ) : (
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.68)', fontSize: '0.68rem' }}>
                      {activeDurationObj.fullLabel}
                    </Typography>
                  )}
                </Box>
              </Stack>

              {/* Right: Instagram Toolbar Icons (+ Media, Music, Dish, Theme, Timer) */}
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

                <Tooltip title="Add / Change Music">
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

          {/* CENTER STAGE: + PICKER (IF NO MEDIA YET) OR TEXT STORY PREVIEW */}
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

                {/* Quick Media & Music Pills */}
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

          {/* BOTTOM COMPOSER BAR: CAPTION + NAME + SHARE TO STORY */}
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

          {/* SLIDE-UP INSTAGRAM MUSIC / DISH / DURATION SHEETS */}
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
                  maxHeight: '72%',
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
                          Add Music to Story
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
                      label="Phone (Optional — Edit/Delete Ownership)"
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