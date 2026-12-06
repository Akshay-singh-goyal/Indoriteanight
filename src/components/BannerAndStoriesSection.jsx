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
  ToggleButton,
  ToggleButtonGroup,
  Alert,
} from '@mui/material';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Heart,
  X,
  Star,
  Sparkles,
  Camera,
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
} from 'lucide-react';
import { http } from '../services/api';

const STORY_DURATION_MS = 30000;
const MAX_VIDEO_SECONDS = 30;
const SEEN_STORIES_KEY = 'tapri_seen_story_ids_v1';
const LIKED_STORIES_KEY = 'tapri_liked_story_ids_v1';
const OWNER_STORIES_KEY = 'tapri_owned_story_ids_v1';
const USER_PHONE_KEY = 'tapri_user_phone_v1';
const VIEWER_ID_KEY = 'tapri_viewer_id_v1';
const MAX_DURATION_MINUTES = 48 * 60; // 2880 minutes = 48 hours

const DURATION_OPTIONS = [
  { label: '1 Minute (Quick)', minutes: 1 },
  { label: '15 Minutes', minutes: 15 },
  { label: '1 Hour', minutes: 60 },
  { label: '6 Hours', minutes: 360 },
  { label: '12 Hours', minutes: 720 },
  { label: '24 Hours (1 Day)', minutes: 1440 },
  { label: '48 Hours (Max 2 Days)', minutes: 2880 },
];

const MUSIC_PRESETS = [
  { id: '', title: 'No Music', artist: '', audioUrl: '' },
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
  { label: 'Espresso', hex: '#29150A' },
  { label: 'Kadak Chai', hex: '#7C2D12' },
  { label: 'Gur Kulhad', hex: '#92400E' },
  { label: 'Midnight Tapri', hex: '#18181B' },
  { label: 'Elaichi Leaf', hex: '#14532D' },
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
  storyRing: 'linear-gradient(135deg, #FBBF24 0%, #D97706 48%, #9A3412 100%)',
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
  userName: '',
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

export default function BannerAndStoriesSection({ onNavigateLink }) {
  const [banners, setBanners] = useState([]);
  const [activeSlide, setActiveSlide] = useState(0);

  const [stories, setStories] = useState([]);
  const [seenIds, setSeenIds] = useState(() => getIdList(SEEN_STORIES_KEY));
  const [likedIds, setLikedIds] = useState(() => getIdList(LIKED_STORIES_KEY));
  const [ownedIds, setOwnedIds] = useState(() => getIdList(OWNER_STORIES_KEY));

  // Create / Edit modal state
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [editingStoryId, setEditingStoryId] = useState(null);
  const [storyForm, setStoryForm] = useState(getInitialStoryForm);

  // Viewer state
  const [viewingStory, setViewingStory] = useState(null);
  const [storyProgress, setStoryProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const audioRef = useRef(null);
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

  // Unseen first, seen stories at the end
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

  const closeStoryViewer = useCallback(() => {
    setMenuAnchorEl(null);
    setIsPaused(false);
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setViewingStory(null);
    setStoryProgress(0);
  }, []);

  const handleOpenStory = useCallback((story) => {
    if (!story) return;
    setMenuAnchorEl(null);
    setIsPaused(false);
    setStoryProgress(0);
    setViewingStory(story);
    const updatedSeen = saveSeenStoryId(story._id);
    if (updatedSeen) setSeenIds(updatedSeen);
  }, []);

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
      setStoryProgress(0);
    }
  }, [activeStoryIndex, orderedStories, handleOpenStory]);

  // Sync audio with open story
  useEffect(() => {
    const el = audioRef.current;
    if (!viewingStory?.music?.audioUrl || !el) return;

    el.src = viewingStory.music.audioUrl;
    el.loop = true;
    el.muted = isMuted;
    if (!isPaused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }

    return () => {
      el.pause();
      el.currentTime = 0;
    };
  }, [viewingStory, isMuted, isPaused]);

  // Auto-advance / close timer
  useEffect(() => {
    if (!viewingStory) {
      setStoryProgress(0);
      return;
    }

    const totalDuration = STORY_DURATION_MS;
    const initialElapsed = (storyProgress / 100) * totalDuration;
    let elapsed = initialElapsed;
    let lastTick = Date.now();

    const interval = setInterval(() => {
      const now = Date.now();
      if (!isPaused) {
        elapsed += now - lastTick;
      }
      lastTick = now;

      const pct = Math.min(100, (elapsed / totalDuration) * 100);
      setStoryProgress(pct);

      if (elapsed >= totalDuration) {
        clearInterval(interval);
        handleNextStory();
      }
    }, 100);

    return () => clearInterval(interval);
  }, [viewingStory, isPaused, handleNextStory]);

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

  const openCreateModal = () => {
    setEditingStoryId(null);
    setStoryForm(getInitialStoryForm());
    setFeedbackMsg('');
    setStoryModalOpen(true);
  };

  const openEditModal = (story) => {
    if (!canManageStory(story)) return;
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
      userName: story.userName || '',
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
    setFeedbackMsg('');
    setViewingStory(null);
    setStoryModalOpen(true);
  };

  const handleMusicPresetChange = (presetId) => {
    const found = MUSIC_PRESETS.find((m) => m.id === presetId) || MUSIC_PRESETS[0];
    setStoryForm((prev) => ({
      ...prev,
      musicTrackId: found.id,
      music: found.id
        ? { title: found.title, artist: found.artist, audioUrl: found.audioUrl }
        : { title: '', artist: '', audioUrl: '' },
    }));
  };

  const handlePhoneMediaChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');

    if (!isImage && !isVideo) {
      setFeedbackMsg('Please select a photo or a short video (max 30s).');
      return;
    }

    if (isImage && file.size > 5 * 1024 * 1024) {
      setFeedbackMsg('Photo size 5 MB se kam rakhein.');
      return;
    }

    if (isVideo) {
      if (file.size > 15 * 1024 * 1024) {
        setFeedbackMsg('Video size 15 MB se kam aur duration max 30s rakhein.');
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
    if (!storyForm.userName.trim() || !storyForm.caption.trim()) {
      setFeedbackMsg('Kripya apna naam aur story caption/review likhein.');
      return;
    }
    if (
      (storyForm.mediaType === 'image' || storyForm.mediaType === 'video') &&
      !storyForm.mediaUrl.trim()
    ) {
      setFeedbackMsg('Please upload a photo or <=30s video, or switch to Text Card.');
      return;
    }

    const cleanPhone = normalizePhone(storyForm.userPhone || getSavedPhone());
    if (cleanPhone) saveUserPhone(cleanPhone);

    const mins = Math.min(
      MAX_DURATION_MINUTES,
      Math.max(1, Number(storyForm.durationMinutes) || 1440)
    );

    const payload = {
      ...storyForm,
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
    if (likedSet.has(idStr)) return; // Already liked this story once

    const nextLiked = addIdToList(LIKED_STORIES_KEY, idStr);
    setLikedIds(nextLiked);

    // Optimistic increment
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

  const currentBanner = banners[activeSlide] || null;
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 600;
  const bannerImg = currentBanner
    ? (isMobile && currentBanner.mobileImageUrl) || currentBanner.imageUrl
    : '';

  const unseenCount = stories.filter((s) => !seenSet.has(String(s._id))).length;
  const viewerIsOwner = viewingStory ? canManageStory(viewingStory) : false;
  const viewerHasLiked = viewingStory ? likedSet.has(String(viewingStory._id)) : false;

  return (
    <Box sx={{ mb: 2.5 }}>
      <audio ref={audioRef} preload="none" />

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
                  Chai Tapri Stories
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
                Photo, 30s reel &amp; kulhad reviews
              </Typography>
            </Box>
          </Stack>

          <Button
            size="small"
            variant="contained"
            startIcon={<Plus size={15} />}
            onClick={openCreateModal}
            sx={{
              bgcolor: CHAI_UI.primary,
              color: '#FFFDF9',
              fontWeight: 800,
              fontSize: '0.75rem',
              borderRadius: 2.5,
              px: 1.5,
              boxShadow: 'none',
              '&:hover': { bgcolor: CHAI_UI.primaryHover, boxShadow: 'none' },
            }}
          >
            Post Story
          </Button>
        </Stack>

        <Stack
          direction="row"
          spacing={2}
          sx={{
            overflowX: 'auto',
            pb: 0.75,
            '&::-webkit-scrollbar': { height: 5 },
            '&::-webkit-scrollbar-thumb': {
              bgcolor: CHAI_UI.border,
              borderRadius: 99,
            },
          }}
        >
          {/* Add Story Creator Ring */}
          <Box
            onClick={openCreateModal}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              width: 78,
              flexShrink: 0,
              cursor: 'pointer',
            }}
          >
            <Box
              sx={{
                position: 'relative',
                p: '3px',
                borderRadius: '50%',
                border: `2px dashed ${CHAI_UI.accent}`,
              }}
            >
              <Avatar
                sx={{
                  width: 58,
                  height: 58,
                  bgcolor: CHAI_UI.warmSurface,
                  color: CHAI_UI.primary,
                }}
              >
                <Camera size={22} />
              </Avatar>
              <Box
                sx={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: 21,
                  height: 21,
                  borderRadius: '50%',
                  bgcolor: CHAI_UI.primary,
                  color: '#FFFDF9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: `2px solid ${CHAI_UI.surface}`,
                }}
              >
                <Plus size={12} />
              </Box>
            </Box>
            <Typography
              variant="caption"
              noWrap
              sx={{
                mt: 0.7,
                width: '100%',
                textAlign: 'center',
                fontWeight: 800,
                color: CHAI_UI.inkMuted,
              }}
            >
              Add Vibe
            </Typography>
          </Box>

          {/* Story Rings */}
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
                  width: 80,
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
                    background: isSeen ? '#D8C5B0' : CHAI_UI.storyRing,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Box
                    sx={{
                      p: '2px',
                      borderRadius: '50%',
                      bgcolor: CHAI_UI.surface,
                    }}
                  >
                    <Avatar
                      src={story.mediaType === 'image' ? story.mediaUrl : undefined}
                      alt={story.userName}
                      sx={{
                        width: 56,
                        height: 56,
                        bgcolor: story.bgColor || CHAI_UI.primary,
                        color: '#FFFDF9',
                        fontWeight: 800,
                        fontSize: '1.05rem',
                      }}
                    >
                      {(story.userName || story.dishName || 'C')[0].toUpperCase()}
                    </Avatar>
                  </Box>
                </Box>

                <Typography
                  variant="caption"
                  noWrap
                  sx={{
                    mt: 0.7,
                    width: '100%',
                    textAlign: 'center',
                    fontWeight: isSeen ? 600 : 800,
                    color: isSeen ? CHAI_UI.inkMuted : CHAI_UI.ink,
                  }}
                >
                  {story.userName || 'Tapri Guest'}
                </Typography>

                {story.dishName && (
                  <Typography
                    variant="caption"
                    noWrap
                    sx={{
                      width: '100%',
                      textAlign: 'center',
                      fontSize: '0.66rem',
                      color: CHAI_UI.primary,
                      fontWeight: 700,
                    }}
                  >
                    {story.dishName}
                  </Typography>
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

      {/* Instagram-Style Story Viewer Dialog */}
      <Dialog
        open={Boolean(viewingStory)}
        onClose={closeStoryViewer}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 4,
            overflow: 'hidden',
            bgcolor: viewingStory?.bgColor || '#18181B',
            color: '#FFFDF9',
            m: { xs: 1, sm: 2 },
          },
        }}
      >
        {viewingStory && (
          <Box
            onMouseDown={() => setIsPaused(true)}
            onMouseUp={() => setIsPaused(false)}
            onTouchStart={() => setIsPaused(true)}
            onTouchEnd={() => setIsPaused(false)}
            sx={{
              position: 'relative',
              minHeight: { xs: 500, sm: 570 },
              display: 'flex',
              flexDirection: 'column',
              bgcolor: viewingStory.bgColor || '#18181B',
            }}
          >
            {/* Top Progress Segments */}
            <Stack direction="row" spacing={0.5} sx={{ px: 1.5, pt: 1.25, zIndex: 6 }}>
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
                      height: 3,
                      borderRadius: 99,
                      bgcolor: 'rgba(255,253,249,0.24)',
                      '& .MuiLinearProgress-bar': {
                        bgcolor: CHAI_UI.accent,
                      },
                    }}
                  />
                );
              })}
            </Stack>

            {/* Story Header */}
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ px: 1.75, py: 1.25, zIndex: 6 }}
            >
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                <Avatar
                  src={viewingStory.mediaType === 'image' ? viewingStory.mediaUrl : undefined}
                  alt={viewingStory.userName}
                  sx={{
                    width: 36,
                    height: 36,
                    border: `2px solid ${CHAI_UI.accent}`,
                    bgcolor: CHAI_UI.primary,
                    fontWeight: 800,
                  }}
                >
                  {(viewingStory.userName || 'C')[0].toUpperCase()}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <Typography variant="subtitle2" fontWeight={800} noWrap>
                      {viewingStory.userName || 'Tapri Guest'}
                    </Typography>
                    {isPaused && (
                      <Chip
                        size="small"
                        label="PAUSED"
                        sx={{
                          height: 17,
                          fontSize: '0.6rem',
                          fontWeight: 800,
                          bgcolor: 'rgba(255,253,249,0.2)',
                          color: '#FFFDF9',
                        }}
                      />
                    )}
                  </Stack>

                  <Stack direction="row" spacing={0.75} alignItems="center">
                    {viewingStory.dishName && (
                      <Typography variant="caption" sx={{ color: '#FDE68A', fontWeight: 700 }} noWrap>
                        {viewingStory.dishName}
                      </Typography>
                    )}
                    {viewingStory.durationMinutes && (
                      <Stack direction="row" spacing={0.3} alignItems="center">
                        <Clock size={11} color="#FFEDD5" />
                        <Typography variant="caption" sx={{ color: '#FFEDD5' }}>
                          {viewingStory.durationMinutes}m
                        </Typography>
                      </Stack>
                    )}
                  </Stack>
                </Box>
              </Stack>

              <Stack direction="row" spacing={0.25} alignItems="center">
                {viewingStory.music?.audioUrl && (
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsMuted((m) => !m);
                    }}
                    sx={{ color: '#FFFDF9' }}
                  >
                    {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                  </IconButton>
                )}

                {/* Edit / Delete menu only shown to story owner */}
                {viewerIsOwner && (
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuAnchorEl(e.currentTarget);
                    }}
                    sx={{ color: '#FFFDF9' }}
                  >
                    <MoreHorizontal size={17} />
                  </IconButton>
                )}

                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeStoryViewer();
                  }}
                  sx={{ color: '#FFFDF9' }}
                >
                  <X size={18} />
                </IconButton>
              </Stack>
            </Stack>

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

            {/* Tap Left / Tap Right Zones */}
            <Box
              onClick={(e) => {
                e.stopPropagation();
                handlePrevStory();
              }}
              sx={{
                position: 'absolute',
                top: 64,
                bottom: 84,
                left: 0,
                width: '30%',
                zIndex: 4,
                cursor: 'pointer',
              }}
            />
            <Box
              onClick={(e) => {
                e.stopPropagation();
                handleNextStory();
              }}
              sx={{
                position: 'absolute',
                top: 64,
                bottom: 84,
                right: 0,
                width: '70%',
                zIndex: 4,
                cursor: 'pointer',
              }}
            />

            {/* Story Body */}
            <Box
              sx={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                px: 2.25,
                py: 1.5,
                zIndex: 3,
              }}
            >
              {viewingStory.mediaType === 'video' && viewingStory.mediaUrl ? (
                <Box
                  component="video"
                  src={viewingStory.mediaUrl}
                  autoPlay
                  playsInline
                  muted={isMuted}
                  controls={false}
                  onEnded={handleNextStory}
                  sx={{
                    width: '100%',
                    maxHeight: 280,
                    objectFit: 'cover',
                    borderRadius: 3,
                    mb: 2,
                    border: '1px solid rgba(255,253,249,0.2)',
                  }}
                />
              ) : viewingStory.mediaType === 'image' && viewingStory.mediaUrl ? (
                <Box
                  component="img"
                  src={viewingStory.mediaUrl}
                  alt={viewingStory.dishName || viewingStory.userName || 'Story'}
                  sx={{
                    width: '100%',
                    maxHeight: 280,
                    objectFit: 'cover',
                    borderRadius: 3,
                    mb: 2,
                    border: '1px solid rgba(255,253,249,0.2)',
                  }}
                />
              ) : (
                <Box
                  sx={{
                    width: 52,
                    height: 52,
                    borderRadius: '50%',
                    bgcolor: 'rgba(255,253,249,0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mb: 1.5,
                  }}
                >
                  <Coffee size={24} color="#FDE68A" />
                </Box>
              )}

              {viewingStory.rating && (
                <Rating
                  value={Number(viewingStory.rating) || 5}
                  readOnly
                  size="small"
                  icon={<Star size={15} fill="#FBBF24" color="#FBBF24" />}
                  emptyIcon={<Star size={15} color="rgba(255,253,249,0.35)" />}
                  sx={{ mb: 1 }}
                />
              )}

              <Typography
                variant={viewingStory.mediaType === 'text' ? 'h6' : 'body1'}
                fontWeight={viewingStory.mediaType === 'text' ? 800 : 600}
                align="center"
                sx={{
                  lineHeight: 1.45,
                  maxWidth: 340,
                  textShadow: '0 1px 8px rgba(0,0,0,0.45)',
                }}
              >
                {viewingStory.caption}
              </Typography>

              {viewingStory.music?.title && (
                <Chip
                  size="small"
                  icon={<Music size={13} />}
                  label={
                    viewingStory.music.artist
                      ? `${viewingStory.music.title} • ${viewingStory.music.artist}`
                      : viewingStory.music.title
                  }
                  sx={{
                    mt: 2,
                    maxWidth: '92%',
                    bgcolor: 'rgba(255,253,249,0.16)',
                    color: '#FFFDF9',
                    fontWeight: 700,
                    '& .MuiChip-icon': { color: '#FBBF24' },
                  }}
                />
              )}
            </Box>

            {/* Story Footer: One Like Per User Per Story */}
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ px: 2, py: 1.5, zIndex: 6, bgcolor: 'rgba(0,0,0,0.22)' }}
            >
              <Button
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLikeStory(viewingStory._id);
                }}
                startIcon={
                  <Heart
                    size={17}
                    fill={viewerHasLiked ? '#EF4444' : 'none'}
                    color={viewerHasLiked ? '#EF4444' : '#FFFDF9'}
                  />
                }
                sx={{
                  color: '#FFFDF9',
                  fontWeight: 800,
                  borderRadius: 99,
                  px: 1.5,
                  bgcolor: viewerHasLiked ? 'rgba(239,68,68,0.22)' : 'rgba(255,253,249,0.12)',
                }}
              >
                {viewingStory.likesCount || 0} {viewerHasLiked ? 'Liked' : 'Like'}
              </Button>

              <Typography variant="caption" sx={{ color: 'rgba(255,253,249,0.75)' }}>
                {activeStoryIndex + 1} / {orderedStories.length}
              </Typography>
            </Stack>
          </Box>
        )}
      </Dialog>

      {/* Create / Edit Story Modal */}
      <Dialog
        open={storyModalOpen}
        onClose={() => !submitting && setStoryModalOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3.5,
            bgcolor: CHAI_UI.canvas,
            border: `1px solid ${CHAI_UI.border}`,
          },
        }}
      >
        <Box component="form" onSubmit={handleSaveStory} sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight={800} sx={{ color: CHAI_UI.ink }}>
                {editingStoryId ? 'Edit Your Tapri Story' : 'Post a Chai Tapri Story'}
              </Typography>
              <Typography variant="caption" sx={{ color: CHAI_UI.inkMuted }}>
                Photo, 30s video ya text vibe share karein
              </Typography>
            </Box>
            <IconButton onClick={() => setStoryModalOpen(false)} disabled={submitting}>
              <X size={18} />
            </IconButton>
          </Stack>

          {feedbackMsg && (
            <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>
              {feedbackMsg}
            </Alert>
          )}

          <Stack spacing={1.75}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                required
                fullWidth
                size="small"
                label="Your Name"
                value={storyForm.userName}
                onChange={(e) => setStoryForm((p) => ({ ...p, userName: e.target.value }))}
              />
              <TextField
                fullWidth
                size="small"
                label="Phone (For Edit/Delete Owner Check)"
                placeholder="10-digit mobile"
                value={storyForm.userPhone}
                onChange={(e) => setStoryForm((p) => ({ ...p, userPhone: e.target.value }))}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
              <TextField
                fullWidth
                size="small"
                label="Chai / Dish Name (Optional)"
                placeholder="e.g. Kulhad Adrak Chai"
                value={storyForm.dishName}
                onChange={(e) => setStoryForm((p) => ({ ...p, dishName: e.target.value }))}
              />
              <Box sx={{ flexShrink: 0 }}>
                <Typography variant="caption" display="block" sx={{ color: CHAI_UI.inkMuted, fontWeight: 700 }}>
                  Rating
                </Typography>
                <Rating
                  value={Number(storyForm.rating) || 5}
                  onChange={(_, val) => setStoryForm((p) => ({ ...p, rating: val || 5 }))}
                />
              </Box>
            </Stack>

            <Box>
              <Typography variant="caption" fontWeight={800} sx={{ color: CHAI_UI.inkMuted, mb: 0.75 }} display="block">
                Story Format
              </Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={storyForm.mediaType}
                onChange={(_, val) => {
                  if (val) setStoryForm((p) => ({ ...p, mediaType: val }));
                }}
              >
                <ToggleButton value="image" sx={{ fontWeight: 700, px: 1.5 }}>
                  <ImageIcon size={15} style={{ marginRight: 6 }} />
                  Photo
                </ToggleButton>
                <ToggleButton value="video" sx={{ fontWeight: 700, px: 1.5 }}>
                  <Video size={15} style={{ marginRight: 6 }} />
                  Video (Max 30s)
                </ToggleButton>
                <ToggleButton value="text" sx={{ fontWeight: 700, px: 1.5 }}>
                  <Type size={15} style={{ marginRight: 6 }} />
                  Text Card
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>

            {(storyForm.mediaType === 'image' || storyForm.mediaType === 'video') && (
              <Paper
                elevation={0}
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  bgcolor: CHAI_UI.warmSurface,
                  border: `1px dashed ${CHAI_UI.border}`,
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                  <Button
                    component="label"
                    size="small"
                    variant="outlined"
                    disabled={uploadingMedia}
                    sx={{
                      borderColor: CHAI_UI.primary,
                      color: CHAI_UI.primary,
                      fontWeight: 800,
                      borderRadius: 2,
                    }}
                  >
                    {uploadingMedia
                      ? 'Uploading to Cloudinary...'
                      : storyForm.mediaType === 'video'
                        ? 'Choose Video (<=30s)'
                        : 'Choose Photo'}
                    <input
                      type="file"
                      hidden
                      accept={storyForm.mediaType === 'video' ? 'video/*' : 'image/*'}
                      onChange={handlePhoneMediaChange}
                    />
                  </Button>

                  {storyForm.mediaUrl && (
                    <Typography variant="caption" sx={{ color: 'success.main', fontWeight: 700 }}>
                      Media ready
                    </Typography>
                  )}
                </Stack>

                {storyForm.mediaType === 'video' && storyForm.mediaUrl && (
                  <Box
                    component="video"
                    src={storyForm.mediaUrl}
                    controls
                    sx={{ mt: 1.25, width: '100%', maxHeight: 160, borderRadius: 2 }}
                  />
                )}
                {storyForm.mediaType === 'image' && storyForm.mediaUrl && (
                  <Box
                    component="img"
                    src={storyForm.mediaUrl}
                    alt="Story preview"
                    sx={{ mt: 1.25, width: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 2 }}
                  />
                )}
              </Paper>
            )}

            <TextField
              required
              fullWidth
              multiline
              rows={3}
              size="small"
              label="Caption / Review"
              placeholder="Chai kaisi lagi ya late-night tapri vibe share karein..."
              value={storyForm.caption}
              onChange={(e) => setStoryForm((p) => ({ ...p, caption: e.target.value }))}
            />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                select
                fullWidth
                size="small"
                label="Story Duration"
                value={storyForm.durationMinutes}
                onChange={(e) =>
                  setStoryForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))
                }
              >
                {DURATION_OPTIONS.map((opt) => (
                  <MenuItem key={opt.minutes} value={opt.minutes}>
                    {opt.label}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                fullWidth
                size="small"
                label="Background Theme"
                value={storyForm.bgColor}
                onChange={(e) => setStoryForm((p) => ({ ...p, bgColor: e.target.value }))}
              >
                {TAPRI_CARD_COLORS.map((c) => (
                  <MenuItem key={c.hex} value={c.hex}>
                    {c.label}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>

            <TextField
              select
              fullWidth
              size="small"
              label="Background Music"
              value={storyForm.musicTrackId}
              onChange={(e) => handleMusicPresetChange(e.target.value)}
            >
              {MUSIC_PRESETS.map((m) => (
                <MenuItem key={m.id || 'none'} value={m.id}>
                  {m.artist ? `${m.title} — ${m.artist}` : m.title}
                </MenuItem>
              ))}
            </TextField>

            <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ pt: 1 }}>
              <Button
                onClick={() => setStoryModalOpen(false)}
                disabled={submitting}
                sx={{ color: CHAI_UI.inkMuted, fontWeight: 700 }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={submitting || uploadingMedia}
                sx={{
                  bgcolor: CHAI_UI.primary,
                  fontWeight: 800,
                  borderRadius: 2.5,
                  px: 2.5,
                  '&:hover': { bgcolor: CHAI_UI.primaryHover },
                }}
              >
                {submitting
                  ? 'Saving...'
                  : editingStoryId
                    ? 'Update Story'
                    : 'Share Story'}
              </Button>
            </Stack>
          </Stack>
        </Box>
      </Dialog>
    </Box>
  );
}