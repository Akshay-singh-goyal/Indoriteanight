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
  ExternalLink,
} from 'lucide-react';
import { http } from '../services/api';

const STORY_DURATION_MS = 30000;
const SEEN_STORIES_KEY = 'tapri_seen_story_ids_v1';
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

const INITIAL_STORY_FORM = {
  userName: '',
  userPhone: '',
  dishName: '',
  rating: 5,
  mediaType: 'image',
  mediaUrl: '',
  caption: '',
  bgColor: '#29150A',
  durationMinutes: 1440,
  musicTrackId: '',
  music: { title: '', artist: '', audioUrl: '' },
};

function getSeenStoryIds() {
  try {
    const raw = localStorage.getItem(SEEN_STORIES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveSeenStoryId(id) {
  if (!id) return [];
  const current = getSeenStoryIds();
  const filtered = current.filter((item) => item !== id);
  filtered.push(id); // Most recently seen goes to the end
  try {
    localStorage.setItem(SEEN_STORIES_KEY, JSON.stringify(filtered));
  } catch (_) {}
  return filtered;
}

export default function BannerAndStoriesSection({ onNavigateLink }) {
  const [banners, setBanners] = useState([]);
  const [activeSlide, setActiveSlide] = useState(0);

  const [stories, setStories] = useState([]);
  const [seenIds, setSeenIds] = useState(() => getSeenStoryIds());

  // Create / Edit modal state
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [editingStoryId, setEditingStoryId] = useState(null);
  const [storyForm, setStoryForm] = useState(INITIAL_STORY_FORM);

  // Viewer state
  const [viewingStory, setViewingStory] = useState(null);
  const [storyProgress, setStoryProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const audioRef = useRef(null);
  const [isMuted, setIsMuted] = useState(false);

  // Unseen first, seen stories pushed to the end
  const orderedStories = useMemo(() => {
    const seenSet = new Set(seenIds);
    const unseen = stories.filter((s) => !seenSet.has(s._id));
    const seen = stories
      .filter((s) => seenSet.has(s._id))
      .sort((a, b) => seenIds.indexOf(a._id) - seenIds.indexOf(b._id));
    return [...unseen, ...seen];
  }, [stories, seenIds]);

  const activeStoryIndex = useMemo(() => {
    if (!viewingStory) return -1;
    return orderedStories.findIndex((s) => s._id === viewingStory._id);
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

  // Music playback synced with open story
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

  // 30-second auto-close / next-story timer + smooth progress bar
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
    setStoryForm(INITIAL_STORY_FORM);
    setFeedbackMsg('');
    setStoryModalOpen(true);
  };

  const openEditModal = (story) => {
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
      userPhone: story.userPhone || '',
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

  const handlePhoneImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedbackMsg('Please select a valid photo from your phone.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedbackMsg('Photo size must be under 5 MB.');
      return;
    }

    setUploadingPhoto(true);
    setFeedbackMsg('');
    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await http.post('/upload/story-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res?.success && res.imageUrl) {
        setStoryForm((prev) => ({
          ...prev,
          mediaType: 'image',
          mediaUrl: res.imageUrl,
        }));
      } else {
        throw new Error(res?.message || 'Photo upload failed.');
      }
    } catch (err) {
      setFeedbackMsg(err?.message || 'Could not upload photo from phone.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveStory = async (e) => {
    e.preventDefault();
    if (!storyForm.userName.trim() || !storyForm.caption.trim()) {
      setFeedbackMsg('Kripya apna naam aur story caption/review likhein.');
      return;
    }
    if (storyForm.mediaType === 'image' && !storyForm.mediaUrl.trim()) {
      setFeedbackMsg('Please select a photo from your phone or switch to Text Card.');
      return;
    }

    const mins = Math.min(
      MAX_DURATION_MINUTES,
      Math.max(1, Number(storyForm.durationMinutes) || 1440)
    );

    const payload = {
      ...storyForm,
      durationMinutes: mins,
    };

    setSubmitting(true);
    setFeedbackMsg('');
    try {
      if (editingStoryId) {
        const res = await http.patch(`/stories/feedback/${editingStoryId}`, payload);
        if (res?.success) {
          setStoryModalOpen(false);
          setEditingStoryId(null);
          setStoryForm(INITIAL_STORY_FORM);
          await loadData();
        }
      } else {
        const res = await http.post('/stories/feedback', payload);
        if (res?.success) {
          setStoryModalOpen(false);
          setStoryForm(INITIAL_STORY_FORM);
          await loadData();
        }
      }
    } catch (err) {
      setFeedbackMsg(err?.message || 'Could not save story.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStory = async (storyId) => {
    setMenuAnchorEl(null);
    try {
      const res = await http.delete(`/stories/feedback/${storyId}`);
      if (res?.success) {
        setStories((prev) => prev.filter((s) => s._id !== storyId));
        if (viewingStory?._id === storyId) closeStoryViewer();
      }
    } catch (_) {}
  };

  const handleLikeStory = async (storyId) => {
    try {
      const res = await http.post(`/stories/feedback/${storyId}/like`);
      if (res?.success && res.story) {
        setStories((prev) => prev.map((s) => (s._id === storyId ? res.story : s)));
        setViewingStory((prev) => (prev?._id === storyId ? res.story : prev));
      }
    } catch (_) {}
  };

  const currentBanner = banners[activeSlide] || null;
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 600;
  const bannerImg = currentBanner
    ? (isMobile && currentBanner.mobileImageUrl) || currentBanner.imageUrl
    : '';

  const seenSet = new Set(seenIds);
  const unseenCount = stories.filter((s) => !seenSet.has(s._id)).length;

  return (
    <Box sx={{ mb: 2.5 }}>
      {/* Hidden Audio Element for Story Soundtracks */}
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
                Kulhad moments, reviews &amp; tapri updates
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
            const isSeen = seenSet.has(story._id);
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

            <Menu
              anchorEl={menuAnchorEl}
              open={Boolean(menuAnchorEl)}
              onClose={() => setMenuAnchorEl(null)}
            >
              <MenuItem onClick={() => openEditModal(viewingStory)}>
                <ListItemIcon>
                  <Pencil size={15} />
                </ListItemIcon>
                <ListItemText>Edit Story</ListItemText>
              </MenuItem>
              <MenuItem
                onClick={() => handleDeleteStory(viewingStory._id)}
                sx={{ color: 'error.main' }}
              >
                <ListItemIcon>
                  <Trash2 size={15} color="currentColor" />
                </ListItemIcon>
                <ListItemText>Delete Story</ListItemText>
              </MenuItem>
            </Menu>

            {/* Story Body */}
            <Box
              sx={{
                position: 'relative',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                p: 2.25,
              }}
            >
              {viewingStory.mediaType === 'image' && viewingStory.mediaUrl && (
                <Box
                  component="img"
                  src={viewingStory.mediaUrl}
                  alt={viewingStory.dishName || viewingStory.userName}
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: 0.72,
                  }}
                />
              )}

              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(180deg, rgba(24,12,6,0.52) 0%, rgba(24,12,6,0.18) 45%, rgba(24,12,6,0.92) 100%)',
                }}
              />

              {/* Left / Right Tap Navigation */}
              <Box
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrevStory();
                }}
                sx={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: '28%',
                  zIndex: 3,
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
                  right: 0,
                  top: 0,
                  bottom: 0,
                  width: '28%',
                  zIndex: 3,
                  cursor: 'pointer',
                }}
              />

              {/* Music Track Badge */}
              <Box sx={{ position: 'relative', zIndex: 4 }}>
                {viewingStory.music?.title && (
                  <Chip
                    size="small"
                    icon={<Music size={12} />}
                    label={`${viewingStory.music.title}${
                      viewingStory.music.artist ? ` • ${viewingStory.music.artist}` : ''
                    }`}
                    sx={{
                      maxWidth: '100%',
                      fontWeight: 700,
                      bgcolor: 'rgba(255,253,249,0.16)',
                      color: '#FDE68A',
                      backdropFilter: 'blur(6px)',
                    }}
                  />
                )}
              </Box>

              {/* Bottom Caption, Rating & Like */}
              <Box sx={{ position: 'relative', zIndex: 4, mt: 'auto' }}>
                {Number(viewingStory.rating) > 0 && (
                  <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mb: 0.75 }}>
                    <Star size={14} color="#FBBF24" fill="#FBBF24" />
                    <Typography variant="caption" fontWeight={800} sx={{ color: '#FDE68A' }}>
                      {viewingStory.rating} / 5 Rating
                    </Typography>
                  </Stack>
                )}

                <Typography
                  variant={viewingStory.mediaType === 'text' ? 'h5' : 'body1'}
                  fontWeight={viewingStory.mediaType === 'text' ? 800 : 600}
                  sx={{ lineHeight: 1.4, color: '#FFFDF9' }}
                >
                  {viewingStory.caption}
                </Typography>

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ mt: 2 }}
                >
                  <Typography variant="caption" sx={{ color: 'rgba(255,253,249,0.72)' }}>
                    Hold to pause • Tap edges for next/prev
                  </Typography>

                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <IconButton
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLikeStory(viewingStory._id);
                      }}
                      sx={{ color: '#FFFDF9' }}
                    >
                      <Heart size={22} color="#F87171" fill="#F87171" />
                    </IconButton>
                    <Typography variant="body2" fontWeight={800}>
                      {Number(viewingStory.likes || 0)}
                    </Typography>
                  </Stack>
                </Stack>
              </Box>
            </Box>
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
            color: CHAI_UI.ink,
            border: `1px solid ${CHAI_UI.border}`,
          },
        }}
      >
        <Box component="form" onSubmit={handleSaveStory} sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 2 }}
          >
            <Box>
              <Typography variant="h6" fontWeight={800}>
                {editingStoryId ? 'Edit Tapri Story' : 'Share Your Chai & Food Story'}
              </Typography>
              <Typography variant="caption" sx={{ color: CHAI_UI.inkMuted }}>
                Photo ya text card ke saath apna kulhad experience share karein
              </Typography>
            </Box>
            <IconButton
              size="small"
              onClick={() => setStoryModalOpen(false)}
              disabled={submitting}
            >
              <X size={18} />
            </IconButton>
          </Stack>

          {feedbackMsg && (
            <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>
              {feedbackMsg}
            </Alert>
          )}

          <Stack spacing={1.75}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                required
                fullWidth
                size="small"
                label="Your Name"
                placeholder="e.g. Rohan / Chai Lover"
                value={storyForm.userName}
                onChange={(e) => setStoryForm((p) => ({ ...p, userName: e.target.value }))}
              />
              <TextField
                fullWidth
                size="small"
                label="Phone (Optional)"
                placeholder="98XXXXXXXX"
                value={storyForm.userPhone}
                onChange={(e) => setStoryForm((p) => ({ ...p, userPhone: e.target.value }))}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems="center">
              <TextField
                fullWidth
                size="small"
                label="Chai / Dish Name"
                placeholder="e.g. Adrak Kulhad Chai & Bun Maska"
                value={storyForm.dishName}
                onChange={(e) => setStoryForm((p) => ({ ...p, dishName: e.target.value }))}
              />
              <Box sx={{ minWidth: 140 }}>
                <Typography variant="caption" fontWeight={700} sx={{ color: CHAI_UI.inkMuted }} display="block">
                  Rating
                </Typography>
                <Rating
                  size="small"
                  value={Number(storyForm.rating) || 5}
                  onChange={(_, val) => setStoryForm((p) => ({ ...p, rating: val || 5 }))}
                />
              </Box>
            </Stack>

            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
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
                  Photo Story
                </ToggleButton>
                <ToggleButton value="text" sx={{ fontWeight: 700, px: 1.5 }}>
                  <Type size={15} style={{ marginRight: 6 }} />
                  Text Card
                </ToggleButton>
              </ToggleButtonGroup>

              <TextField
                select
                size="small"
                label="Story Duration"
                value={storyForm.durationMinutes}
                onChange={(e) =>
                  setStoryForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))
                }
                sx={{ minWidth: 175 }}
              >
                {DURATION_OPTIONS.map((opt) => (
                  <MenuItem key={opt.minutes} value={opt.minutes}>
                    {opt.label}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>

            {storyForm.mediaType === 'image' ? (
              <Paper
                elevation={0}
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  bgcolor: CHAI_UI.warmSurface,
                  border: `1px dashed ${CHAI_UI.border}`,
                }}
              >
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems="center">
                  <Button
                    component="label"
                    variant="outlined"
                    size="small"
                    startIcon={<Camera size={15} />}
                    disabled={uploadingPhoto}
                    sx={{
                      borderColor: CHAI_UI.primary,
                      color: CHAI_UI.primary,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {uploadingPhoto ? 'Uploading...' : 'Choose Photo'}
                    <input hidden type="file" accept="image/*" onChange={handlePhoneImageChange} />
                  </Button>

                  <TextField
                    fullWidth
                    size="small"
                    label="Or Paste Image URL"
                    value={storyForm.mediaUrl}
                    onChange={(e) => setStoryForm((p) => ({ ...p, mediaUrl: e.target.value }))}
                  />
                </Stack>
              </Paper>
            ) : (
              <Box>
                <Typography variant="caption" fontWeight={700} sx={{ color: CHAI_UI.inkMuted }}>
                  Card Background Shade
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
                  {TAPRI_CARD_COLORS.map((c) => (
                    <Box
                      key={c.hex}
                      onClick={() => setStoryForm((p) => ({ ...p, bgColor: c.hex }))}
                      sx={{
                        width: 30,
                        height: 30,
                        borderRadius: '50%',
                        bgcolor: c.hex,
                        cursor: 'pointer',
                        border:
                          storyForm.bgColor === c.hex
                            ? `3px solid ${CHAI_UI.accent}`
                            : `1px solid ${CHAI_UI.border}`,
                      }}
                    />
                  ))}
                </Stack>
              </Box>
            )}

            <TextField
              select
              size="small"
              fullWidth
              label="Story Music Vibe"
              value={storyForm.musicTrackId}
              onChange={(e) => handleMusicPresetChange(e.target.value)}
            >
              {MUSIC_PRESETS.map((m) => (
                <MenuItem key={m.id || 'none'} value={m.id}>
                  {m.artist ? `${m.title} — ${m.artist}` : m.title}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              required
              multiline
              rows={2}
              size="small"
              fullWidth
              label="Caption / Chai Review"
              placeholder="Aaj ki adrak chai ekdam kadak thi..."
              value={storyForm.caption}
              onChange={(e) => setStoryForm((p) => ({ ...p, caption: e.target.value }))}
            />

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
                disabled={submitting || uploadingPhoto}
                sx={{
                  bgcolor: CHAI_UI.primary,
                  color: '#FFFDF9',
                  fontWeight: 800,
                  borderRadius: 2.5,
                  px: 2.5,
                  '&:hover': { bgcolor: CHAI_UI.primaryHover },
                }}
              >
                {submitting
                  ? 'Saving...'
                  : editingStoryId
                  ? 'Save Changes'
                  : 'Publish Story'}
              </Button>
            </Stack>
          </Stack>
        </Box>
      </Dialog>
    </Box>
  );
}