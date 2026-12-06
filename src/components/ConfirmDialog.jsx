import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  useMediaQuery,
  useTheme,
  CircularProgress,
} from '@mui/material';

export default function ConfirmDialog({
  open,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmColor = 'error',
  loading = false,
  onConfirm,
  onClose,
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Dialog
      open={Boolean(open)}
      onClose={loading ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      scroll="paper"
      PaperProps={{
        sx: {
          m: { xs: 1.5, sm: 3 },
          width: { xs: 'calc(100% - 24px)', sm: '100%' },
          borderRadius: { xs: 3, sm: 2.5 },
          overflow: 'hidden',
        },
      }}
    >
      <DialogTitle
        sx={{
          fontWeight: 700,
          fontSize: { xs: '1.05rem', sm: '1.25rem' },
          lineHeight: 1.35,
          px: { xs: 2, sm: 3 },
          pt: { xs: 2, sm: 2.5 },
          pb: 1,
        }}
      >
        {title}
      </DialogTitle>

      <DialogContent
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1,
        }}
      >
        <DialogContentText
          variant="body2"
          color="text.secondary"
          sx={{
            fontSize: { xs: '0.875rem', sm: '0.925rem' },
            lineHeight: 1.55,
            wordBreak: 'break-word',
          }}
        >
          {message}
        </DialogContentText>
      </DialogContent>

      <DialogActions
        sx={{
          px: { xs: 2, sm: 3 },
          pt: 1.5,
          pb: { xs: 2, sm: 2.5 },
          gap: { xs: 1, sm: 1.25 },
          flexDirection: isMobile ? 'column-reverse' : 'row',
          justifyContent: 'flex-end',
          '& > :not(style) ~ :not(style)': {
            ml: 0,
          },
        }}
      >
        <Button
          onClick={onClose}
          disabled={loading}
          variant="outlined"
          color="inherit"
          fullWidth={isMobile}
          sx={{
            minHeight: { xs: 44, sm: 38 },
            px: 2.5,
            borderRadius: 2,
            fontWeight: 600,
            textTransform: 'none',
          }}
        >
          {cancelText}
        </Button>

        <Button
          onClick={onConfirm}
          disabled={loading}
          variant="contained"
          color={confirmColor}
          fullWidth={isMobile}
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : null}
          sx={{
            minHeight: { xs: 44, sm: 38 },
            px: 2.5,
            borderRadius: 2,
            fontWeight: 600,
            textTransform: 'none',
            boxShadow: 'none',
            '&:hover': {
              boxShadow: 'none',
            },
          }}
        >
          {loading ? 'Processing...' : confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}