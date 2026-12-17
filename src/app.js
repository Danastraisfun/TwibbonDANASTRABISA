/**
 * HALL OF FAME 2027 — TWIBBON STUDIO
 * 3-Step Client-Side Wizard Application
 * Step 01: Choose Your Frame (#/)
 * Step 02: Upload & Customize (#/edit)
 * Step 03: Share Your Moment (#/share)
 */

import { loadAndValidateFrames, ensureFrameLoaded, ensureFrame4x5Loaded } from './frames.js';
import { loadUserPhoto, PhotoValidationError } from './photo.js';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  ZOOM_MIN,
  ZOOM_MAX,
  FRAME_3_SLOTS,
  FRAME_3_SLOTS_4X5,
  FRAME_4_COLOR_BOX,
  FRAME_4_COLOR_BOX_4X5,
  getCanvasDimensions,
  createDefaultTransform,
  createDefaultSlotTransform,
  clampTransform,
  normalizeRotationDeg,
  renderComposition,
  renderCollageComposition,
  renderSplitColorComposition,
  checkPhotoCoverage,
  exportCompositionPng,
  exportCompositionPngSync,
} from './canvas-engine.js';

const INSTAGRAM_HANDLE = '@dgc.isfun';

// Application Session State (in-memory only; zero server/storage persistence)
const state = {
  step: 'select', // 'select' | 'edit' | 'share'
  frames: [],
  framesLoaded: false,
  selectedFrameId: null,
  lastEditedFrameId: null,
  aspectRatio: '9x16', // '9x16' | '4x5'
  photo: null,
  transform: createDefaultTransform(),
  collageSlots: FRAME_3_SLOTS.map((slot) => ({
    photo: null,
    transform: createDefaultSlotTransform(slot),
  })),
  activeSlotIndex: 0,
  badgeText: { line1: '', line2: '' },
  coverageOk: false,
  outputBlob: null,
  outputUrl: null,
  outputFilename: '',
  busy: false,
  dialogFrameId: null,
};

// DOM References
const dom = {
  stepper: document.getElementById('wizard-stepper'),
  notice: document.getElementById('global-notice'),
  noticeText: document.getElementById('global-notice-text'),
  noticeClose: document.getElementById('global-notice-close'),

  // Screens
  screenSelect: document.getElementById('screen-select'),
  screenEdit: document.getElementById('screen-edit'),
  screenShare: document.getElementById('screen-share'),

  // Step 01
  frameGrid: document.getElementById('frame-grid'),
  framesUnavailableAlert: document.getElementById('frames-unavailable-alert'),
  selectHint: document.getElementById('select-hint'),
  btnContinue: document.getElementById('btn-continue'),

  // Step 02
  editorFrameLabel: document.getElementById('editor-frame-label'),
  btnRatio9x16: document.getElementById('btn-ratio-9x16'),
  btnRatio4x5: document.getElementById('btn-ratio-4x5'),
  canvasStage: document.getElementById('canvas-stage'),
  editorCanvas: document.getElementById('editor-canvas'),
  stageEmptyOverlay: document.getElementById('stage-empty-overlay'),
  btnStagePick: document.getElementById('btn-stage-pick'),
  stageBusyOverlay: document.getElementById('stage-busy-overlay'),
  stageBusyText: document.getElementById('stage-busy-text'),
  editorStageHint: document.getElementById('editor-stage-hint'),
  photoInput: document.getElementById('photo-input'),
  cameraFallbackInput: document.getElementById('camera-fallback-input'),
  btnUploadPhoto: document.getElementById('btn-upload-photo'),
  btnUploadLabel: document.getElementById('btn-upload-label'),
  btnOpenCamera: document.getElementById('btn-open-camera'),
  uploadError: document.getElementById('upload-error'),
  qualityHint: document.getElementById('quality-hint'),
  collageSlotBar: document.getElementById('collage-slot-bar'),
  collageSlotCount: document.getElementById('collage-slot-count'),
  collageSlotPills: Array.from(document.querySelectorAll('.collage-slot-pill')),
  mobileEditorTabs: Array.from(document.querySelectorAll('[data-editor-tab]')),
  editorPanels: Array.from(document.querySelectorAll('[data-editor-panel]')),
  zoomSlider: document.getElementById('zoom-slider'),
  zoomValue: document.getElementById('zoom-value'),
  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  btnFlipX: document.getElementById('btn-flip-x'),
  btnFlipY: document.getElementById('btn-flip-y'),
  badgeTextBox: document.getElementById('badge-text-box'),
  inputBadge1: document.getElementById('input-badge-1'),
  inputBadge2: document.getElementById('input-badge-2'),
  btnResetPos: document.getElementById('btn-reset-pos'),
  btnEditorShare: document.getElementById('btn-editor-share'),
  exportError: document.getElementById('export-error'),
  btnDownloadHd: document.getElementById('btn-download-hd'),
  btnDownloadLabel: document.getElementById('btn-download-label'),

  // Photo Source & Camera Modals
  photoSourceDialog: document.getElementById('photo-source-dialog'),
  sourceCloseBtn: document.getElementById('source-close-btn'),
  sourceUploadBtn: document.getElementById('source-upload-btn'),
  sourceCameraBtn: document.getElementById('source-camera-btn'),
  cameraDialog: document.getElementById('camera-dialog'),
  cameraVideo: document.getElementById('camera-video'),
  cameraStatus: document.getElementById('camera-status'),
  cameraError: document.getElementById('camera-error'),
  cameraCloseBtn: document.getElementById('camera-close-btn'),
  cameraSwitchBtn: document.getElementById('camera-switch-btn'),
  cameraCaptureBtn: document.getElementById('camera-capture-btn'),

  // Step 03
  sharePreviewFrame: document.getElementById('share-preview-frame'),
  sharePreviewImg: document.getElementById('share-preview-img'),
  sharePreviewNote: document.getElementById('share-preview-note'),
  igHandleField: document.getElementById('ig-handle-field'),
  btnCopyHandle: document.getElementById('btn-copy-handle'),
  copyFeedback: document.getElementById('copy-feedback'),
  btnNativeShare: document.getElementById('btn-native-share'),
  btnRedownload: document.getElementById('btn-redownload'),
  btnEditAgain: document.getElementById('btn-edit-again'),
  btnStartOver: document.getElementById('btn-start-over'),
  shareFeedback: document.getElementById('share-feedback'),

  // Lightbox Modal (FR-14)
  previewDialog: document.getElementById('frame-preview-dialog'),
  dialogFrameTitle: document.getElementById('dialog-frame-title'),
  dialogFrameImg: document.getElementById('dialog-frame-img'),
  dialogCloseBtn: document.getElementById('dialog-close-btn'),
  dialogSelectBtn: document.getElementById('dialog-select-btn'),

  // Studio Sidebar & Info Modal
  sidebarNavItems: Array.from(document.querySelectorAll('[data-nav-step]')),
  editorFrameVariants: document.getElementById('editor-frame-variants'),
  btnHelpModal: document.getElementById('btn-help-modal'),
  topbarHomeLink: document.getElementById('topbar-home-link'),
  btnSidebarInfo: document.getElementById('btn-sidebar-info'),
  btnMobileMenu: document.getElementById('btn-mobile-menu'),
  mobileMenuDialog: document.getElementById('mobile-menu-dialog'),
  mobileMenuClose: document.getElementById('mobile-menu-close'),
  mobileMenuGuide: document.getElementById('mobile-menu-guide'),
  infoDialog: document.getElementById('info-dialog'),
  infoCloseBtn: document.getElementById('info-close-btn'),
};

const editorCtx = dom.editorCanvas.getContext('2d');
let renderRafId = null;
let cameraStream = null;
let cameraFacingMode = 'user';

// Active pointers for drag + pinch-zoom
const activePointers = new Map();
let dragAnchor = null;
let pinchAnchor = null;

/* ==========================================================================
   HELPERS
   ========================================================================== */

function getSelectedFrame() {
  return state.frames.find((f) => f.id === state.selectedFrameId && f.status === 'ready') || null;
}

function showNotice(message) {
  dom.noticeText.textContent = message;
  dom.notice.hidden = false;
}

function hideNotice() {
  dom.notice.hidden = true;
  dom.noticeText.textContent = '';
}

function revokeOutput() {
  if (state.outputUrl) {
    URL.revokeObjectURL(state.outputUrl);
    state.outputUrl = null;
  }
  state.outputBlob = null;
  state.outputFilename = '';
  dom.sharePreviewImg.removeAttribute('src');
}

function setMobileEditorTab(tabName) {
  dom.mobileEditorTabs.forEach((btn) => {
    const active = btn.dataset.editorTab === tabName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  dom.editorPanels.forEach((panel) => {
    panel.classList.toggle('is-mobile-active', panel.dataset.editorPanel === tabName);
  });
}

function getActiveDims() {
  return getCanvasDimensions(state.aspectRatio);
}

function getActiveCollageSlots() {
  return state.aspectRatio === '4x5' ? FRAME_3_SLOTS_4X5 : FRAME_3_SLOTS;
}

function getActiveFrameImage(frame) {
  if (!frame) return null;
  if (state.aspectRatio === '4x5') {
    return frame.image4x5 || frame.image;
  }
  return frame.image;
}

function isCollageFrame() {
  return state.selectedFrameId === 'frame-03';
}

function getActivePhoto() {
  if (isCollageFrame()) {
    return state.collageSlots[state.activeSlotIndex]?.photo || null;
  }
  return state.photo;
}

function getActiveTransform() {
  if (isCollageFrame()) {
    const slots = getActiveCollageSlots();
    return state.collageSlots[state.activeSlotIndex]?.transform || createDefaultSlotTransform(slots[0]);
  }
  return state.transform;
}

function getFilledCollageCount() {
  return state.collageSlots.filter((s) => Boolean(s.photo)).length;
}

function isEditorReadyForExport() {
  if (isCollageFrame()) {
    return getFilledCollageCount() === FRAME_3_SLOTS.length;
  }
  return Boolean(state.photo);
}

function isPhotoStillReferenced(target) {
  if (!target) return false;
  if (state.photo === target) return true;
  return state.collageSlots.some((s) => s.photo === target);
}

function getActiveColorBox() {
  if (state.selectedFrameId !== 'frame-04') return null;
  return state.aspectRatio === '4x5' ? FRAME_4_COLOR_BOX_4X5 : FRAME_4_COLOR_BOX;
}

function getActiveBadgeText() {
  return state.selectedFrameId === 'frame-05' ? state.badgeText : null;
}

async function setAspectRatio(nextRatio) {
  const normalized = nextRatio === '4x5' ? '4x5' : '9x16';
  if (state.aspectRatio === normalized) return;
  state.aspectRatio = normalized;
  const is4x5 = normalized === '4x5';
  const dims = getActiveDims();
  const activeSlots = getActiveCollageSlots();

  if (dom.btnRatio9x16) {
    dom.btnRatio9x16.classList.toggle('is-active', !is4x5);
    dom.btnRatio9x16.setAttribute('aria-pressed', !is4x5 ? 'true' : 'false');
  }
  if (dom.btnRatio4x5) {
    dom.btnRatio4x5.classList.toggle('is-active', is4x5);
    dom.btnRatio4x5.setAttribute('aria-pressed', is4x5 ? 'true' : 'false');
  }

  dom.canvasStage.classList.toggle('is-4x5', is4x5);
  dom.editorCanvas.width = dims.width;
  dom.editorCanvas.height = dims.height;
  if (dom.sharePreviewFrame) {
    dom.sharePreviewFrame.classList.toggle('is-4x5', is4x5);
  }
  if (dom.sharePreviewNote) {
    dom.sharePreviewNote.textContent = is4x5
      ? 'PNG 1080 × 1350 px (Feed IG 4:5) · Di perangkat iOS, tekan lama gambar untuk menyimpan.'
      : 'PNG 1080 × 1920 px · Di perangkat iOS, tekan lama gambar untuk menyimpan.';
  }

  dom.frameGrid.querySelectorAll('.frame-card[data-frame-id]').forEach((card) => {
    const frame = state.frames.find((f) => f.id === card.dataset.frameId);
    const media = card.querySelector('.frame-card__media');
    const img = card.querySelector('.frame-card__img');
    const sub = card.querySelector('.frame-card__placeholder-sub');
    if (media) media.classList.toggle('is-4x5', is4x5);
    if (img && frame) {
      img.src = is4x5 && frame.src4x5 ? frame.src4x5 : frame.src;
    }
    if (sub) {
      sub.textContent = is4x5 ? '4:5 · 1080 × 1350 px' : '9:16 · 1080 × 1920 px';
    }
  });

  state.transform = createDefaultTransform(dims.width, dims.height);
  state.collageSlots.forEach((slotState, idx) => {
    slotState.transform = createDefaultSlotTransform(activeSlots[idx]);
  });
  revokeOutput();

  const frame = getSelectedFrame();
  if (is4x5 && frame && !frame.image4x5) {
    await ensureFrame4x5Loaded(frame);
  }
  renderEditorVariants();
  scheduleCanvasRender();
  syncEditorControls();
}

function safeDisposePhoto(target) {
  if (target && !isPhotoStillReferenced(target)) {
    if (target._grayCanvas) {
      target._grayCanvas.width = 0;
      target._grayCanvas.height = 0;
      target._grayCanvas = null;
    }
    if (typeof target.dispose === 'function') {
      target.dispose();
    }
  }
}

function disposePhoto() {
  const toDispose = new Set();
  if (state.photo) toDispose.add(state.photo);
  state.photo = null;
  state.collageSlots.forEach((slotState, idx) => {
    if (slotState.photo) toDispose.add(slotState.photo);
    slotState.photo = null;
    slotState.transform = createDefaultSlotTransform(getActiveCollageSlots()[idx]);
  });
  state.activeSlotIndex = 0;
  toDispose.forEach((p) => {
    if (typeof p.dispose === 'function') p.dispose();
  });
}

function setBusy(isBusy, label = '') {
  state.busy = isBusy;
  dom.stageBusyOverlay.hidden = !isBusy;
  dom.stageBusyText.textContent = label || 'Memproses...';
  syncEditorControls();
}

function createSvgIcon(paths, viewBox = '0 0 20 20') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

/* ==========================================================================
   ROUTING & STEP TRANSITIONS
   ========================================================================== */

function getHashStep() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (hash === 'edit') return 'edit';
  if (hash === 'share') return 'share';
  return 'select';
}

function setHashForStep(step, replace = false) {
  const targetHash = step === 'select' ? '#/' : `#/${step}`;
  if (window.location.hash === targetHash) return;
  if (replace && typeof history.replaceState === 'function') {
    history.replaceState(null, '', targetHash);
  } else {
    window.location.hash = targetHash;
  }
}

function goToStep(targetStep, { syncHash = true, replaceHash = false, notice = '' } = {}) {
  // Enforce entry guards (PRD Section 4)
  if (targetStep === 'edit' && !getSelectedFrame()) {
    const guardNotice = notice || 'Pilih frame terlebih dahulu sebelum mengunggah foto.';
    goToStep('select', { syncHash: true, replaceHash: true, notice: guardNotice });
    return;
  }

  if (targetStep === 'share' && (!state.outputBlob || !state.outputUrl)) {
    const guardNotice = notice || 'Selesaikan pembuatan Twibbon terlebih dahulu sebelum membagikan.';
    goToStep('select', { syncHash: true, replaceHash: true, notice: guardNotice });
    return;
  }

  if (notice) showNotice(notice);
  else hideNotice();

  state.step = targetStep;

  dom.screenSelect.hidden = targetStep !== 'select';
  dom.screenEdit.hidden = targetStep !== 'edit';
  dom.screenShare.hidden = targetStep !== 'share';

  if (syncHash) {
    setHashForStep(targetStep, replaceHash);
  }

  syncStepper();

  if (targetStep === 'edit') {
    onEnterEditStep();
  } else if (targetStep === 'share') {
    onEnterShareStep();
  }

  // Smoothly scroll top of workspace into view without jarring jumps
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function syncStepper() {
  const order = ['select', 'edit', 'share'];
  const currentIdx = order.indexOf(state.step);
  const items = dom.stepper.querySelectorAll('.stepper__item');

  items.forEach((item) => {
    const stepKey = item.dataset.step;
    const idx = order.indexOf(stepKey);
    const btn = item.querySelector('.stepper__btn');

    item.classList.remove('is-active', 'is-done');
    btn.removeAttribute('aria-current');

    if (idx === currentIdx) {
      item.classList.add('is-active');
      btn.setAttribute('aria-current', 'step');
      btn.disabled = true;
    } else if (idx < currentIdx) {
      item.classList.add('is-done');
      // Allow clicking completed prior steps cleanly
      btn.disabled = state.busy;
    } else {
      // Upcoming steps cannot be skipped (DESIGN.md Section 5)
      btn.disabled = true;
    }
  });

  // Sync left studio sidebar navigation
  if (dom.sidebarNavItems) {
    const hasFrame = Boolean(getSelectedFrame());
    const hasOutput = Boolean(state.outputBlob && state.outputUrl);
    dom.sidebarNavItems.forEach((btn) => {
      const target = btn.dataset.navStep;
      btn.classList.toggle('is-active', target === state.step);
      if (target === 'select') {
        btn.disabled = state.busy;
      } else if (target === 'edit') {
        btn.disabled = !hasFrame || state.busy;
      } else if (target === 'share') {
        btn.disabled = !hasOutput || state.busy;
      }
    });
  }
}

/* ==========================================================================
   STEP 01 — CHOOSE YOUR FRAME
   ========================================================================== */

function renderLoadingPlaceholders() {
  dom.frameGrid.textContent = '';
  for (let i = 1; i <= 3; i += 1) {
    const card = document.createElement('div');
    card.className = 'frame-card is-unavailable';
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', 'false');
    card.setAttribute('aria-disabled', 'true');

    const media = document.createElement('div');
    media.className = 'frame-card__media';

    const placeholder = document.createElement('div');
    placeholder.className = 'frame-card__placeholder';
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    const text = document.createElement('p');
    text.className = 'frame-card__placeholder-text';
    text.textContent = 'Memuat frame...';
    placeholder.append(spinner, text);
    media.appendChild(placeholder);

    const footer = document.createElement('div');
    footer.className = 'frame-card__footer';
    const label = document.createElement('span');
    label.className = 'frame-card__label';
    label.textContent = `Frame ${i}`;
    footer.appendChild(label);

    card.append(media, footer);
    dom.frameGrid.appendChild(card);
  }
}

function renderFrameCards() {
  dom.frameGrid.textContent = '';

  const readyFrames = state.frames.filter((f) => f.status === 'ready');
  dom.framesUnavailableAlert.hidden = readyFrames.length > 0;

  // Ensure focusable roving tabindex on the first selectable (or selected) card
  const selectedReady = getSelectedFrame();
  const focusableId = selectedReady ? selectedReady.id : readyFrames[0]?.id || null;

  state.frames.forEach((frame) => {
    const isReady = frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === frame.id;

    const card = document.createElement('div');
    card.className = 'frame-card';
    if (isSelected) card.classList.add('is-selected');
    if (!isReady) card.classList.add('is-unavailable');

    card.dataset.frameId = frame.id;
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    card.setAttribute('aria-disabled', isReady ? 'false' : 'true');
    card.setAttribute(
      'aria-label',
      isReady ? `${frame.label}, rasio 9 banding 16` : `${frame.label}, template belum tersedia`,
    );
    card.tabIndex = isReady && frame.id === focusableId ? 0 : -1;

    // 9:16 Media Preview
    const media = document.createElement('div');
    media.className = 'frame-card__media';

    if (isReady) {
      const img = document.createElement('img');
      img.className = 'frame-card__img';
      img.src = frame.thumbSrc || frame.src;
      img.alt = `Preview ${frame.label} Twibbon Hall of Fame 2027`;
      img.loading = 'eager';
      img.decoding = 'async';
      media.appendChild(img);

      // Selected Checkmark Badge
      const checkBadge = document.createElement('span');
      checkBadge.className = 'frame-card__check';
      checkBadge.setAttribute('aria-hidden', 'true');
      checkBadge.appendChild(createSvgIcon(['M4 10.5L8 14.5L16 5.5']));
      media.appendChild(checkBadge);

      // FR-14: Accessible larger preview button (stops propagation so it never opens upload)
      const zoomBtn = document.createElement('button');
      zoomBtn.type = 'button';
      zoomBtn.className = 'frame-card__zoom-btn';
      zoomBtn.setAttribute('aria-label', `Perbesar preview ${frame.label}`);
      zoomBtn.title = `Perbesar ${frame.label}`;
      zoomBtn.appendChild(
        createSvgIcon([
          'M13.5 13.5L17 17',
          'M9 4.5A4.5 4.5 0 1 0 9 13.5A4.5 4.5 0 1 0 9 4.5Z',
          'M9 7V11',
          'M7 9H11',
        ]),
      );
      zoomBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        openFramePreviewDialog(frame);
      });
      media.appendChild(zoomBtn);
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'frame-card__placeholder';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'frame-card__placeholder-icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.appendChild(
        createSvgIcon([
          'M4 3.5H16A1.5 1.5 0 0 1 17.5 5V15A1.5 1.5 0 0 1 16 16.5H4A1.5 1.5 0 0 1 2.5 15V5A1.5 1.5 0 0 1 4 3.5Z',
          'M6 13.5L9 10.5L11.5 12.5L14 9.5L16.5 13.5',
        ]),
      );

      const text = document.createElement('p');
      text.className = 'frame-card__placeholder-text';
      text.textContent = 'Template belum tersedia';

      const sub = document.createElement('p');
      sub.className = 'frame-card__placeholder-sub';
      sub.textContent = state.aspectRatio === '4x5' ? '4:5 · 1080 × 1350 px' : '9:16 · 1080 × 1920 px';

      placeholder.append(iconWrap, text, sub);
      media.appendChild(placeholder);
    }

    // Label outside image area
    const footer = document.createElement('div');
    footer.className = 'frame-card__footer';

    if (isReady) {
      const radioDot = document.createElement('span');
      radioDot.className = 'frame-card__radio';
      radioDot.setAttribute('aria-hidden', 'true');
      footer.appendChild(radioDot);
    }

    const labelEl = document.createElement('span');
    labelEl.className = 'frame-card__label';
    labelEl.textContent = frame.label;
    footer.appendChild(labelEl);

    card.append(media, footer);

    if (isReady) {
      card.addEventListener('pointerenter', () => {
        ensureFrameLoaded(frame);
      }, { once: true });
      card.addEventListener('click', () => selectFrame(frame.id, { autoAdvance: true }));
      card.addEventListener('keydown', (event) => handleFrameKeydown(event, frame.id));
    }

    dom.frameGrid.appendChild(card);
  });

  syncSelectControls();
}

function syncFrameSelectionUI() {
  const readyFrames = state.frames.filter((f) => f.status === 'ready');
  const selectedReady = getSelectedFrame();
  const focusableId = selectedReady ? selectedReady.id : readyFrames[0]?.id || null;

  dom.frameGrid.querySelectorAll('.frame-card[data-frame-id]').forEach((card) => {
    const id = card.dataset.frameId;
    const frame = state.frames.find((f) => f.id === id);
    const isReady = frame && frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === id;

    card.classList.toggle('is-selected', isSelected);
    card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    card.tabIndex = isReady && id === focusableId ? 0 : -1;
  });

  syncSelectControls();
}

function selectFrame(frameId, { autoAdvance = false } = {}) {
  const target = state.frames.find((f) => f.id === frameId && f.status === 'ready');
  if (!target) return;

  state.selectedFrameId = target.id;
  syncFrameSelectionUI();

  if (autoAdvance) {
    goToStep('edit');
    return;
  }

  // Keep keyboard focus on the newly selected card
  const selectedEl = dom.frameGrid.querySelector(`[data-frame-id="${CSS.escape(target.id)}"]`);
  if (selectedEl) {
    selectedEl.focus({ preventScroll: true });
  }
}

function handleFrameKeydown(event, currentId) {
  const readyFrames = state.frames.filter((f) => f.status === 'ready');
  if (readyFrames.length === 0) return;

  const idx = readyFrames.findIndex((f) => f.id === currentId);
  if (idx === -1) return;

  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    selectFrame(currentId, { autoAdvance: true });
    return;
  }

  let nextIdx = -1;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIdx = (idx + 1) % readyFrames.length;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIdx = (idx - 1 + readyFrames.length) % readyFrames.length;
  }

  if (nextIdx !== -1) {
    event.preventDefault();
    selectFrame(readyFrames[nextIdx].id, { autoAdvance: false });
  }
}

function syncSelectControls() {
  const selected = getSelectedFrame();
  const readyCount = state.frames.filter((f) => f.status === 'ready').length;

  dom.btnContinue.disabled = !selected;

  if (readyCount === 0) {
    dom.selectHint.textContent = 'Belum ada template frame yang aktif saat ini.';
  } else if (selected) {
    dom.selectHint.textContent = `${selected.label} dipilih. Klik Lanjutkan untuk mengunggah dan mengatur fotomu.`;
  } else {
    dom.selectHint.textContent = 'Pilih satu frame untuk melanjutkan.';
  }
}

/* FR-14: Accessible Preview Dialog */
function openFramePreviewDialog(frame) {
  state.dialogFrameId = frame.id;
  dom.dialogFrameTitle.textContent = `${frame.label} · 9:16`;
  dom.dialogFrameImg.src = frame.src;
  dom.dialogFrameImg.alt = `Preview penuh ${frame.label}`;
  if (typeof dom.previewDialog.showModal === 'function') {
    dom.previewDialog.showModal();
  } else {
    dom.previewDialog.setAttribute('open', '');
  }
}

function closeFramePreviewDialog() {
  if (typeof dom.previewDialog.close === 'function') {
    dom.previewDialog.close();
  } else {
    dom.previewDialog.removeAttribute('open');
  }
  state.dialogFrameId = null;
}

/* ==========================================================================
   STEP 02 — UPLOAD & CUSTOMIZE
   ========================================================================== */

function onEnterEditStep() {
  const frame = getSelectedFrame();
  if (!frame) return;

  dom.editorFrameLabel.textContent = frame.label.replace(/^Frame\s*/i, 'F');
  dom.exportError.hidden = true;
  dom.uploadError.hidden = true;

  // PRD Section 4:
  // If user returns from Step 1 with a DIFFERENT frame while keeping local photo,
  // reset transform to auto-fit for the new frame & invalidate previous export.
  // If same frame, preserve transform!
  if (state.lastEditedFrameId && state.lastEditedFrameId !== frame.id) {
    const dims = getActiveDims();
    const activeSlots = getActiveCollageSlots();
    if (frame.id === 'frame-03' && state.photo && getFilledCollageCount() === 0) {
      state.collageSlots[0].photo = state.photo;
      state.collageSlots[0].transform = createDefaultSlotTransform(activeSlots[0]);
      state.activeSlotIndex = 0;
    } else if (frame.id !== 'frame-03' && !state.photo) {
      const firstSlot = state.collageSlots.find((s) => Boolean(s.photo));
      if (firstSlot) state.photo = firstSlot.photo;
    }
    state.transform = createDefaultTransform(dims.width, dims.height);
    revokeOutput();
  }
  state.lastEditedFrameId = frame.id;

  if (state.aspectRatio === '4x5' && !frame.image4x5) {
    ensureFrame4x5Loaded(frame).then(() => {
      scheduleCanvasRender();
    });
  } else if (state.aspectRatio === '9x16' && !frame.image) {
    ensureFrameLoaded(frame).then(() => {
      scheduleCanvasRender();
    });
  }

  scheduleCanvasRender();
  renderEditorVariants();
  syncEditorControls();

  const shouldAutoPrompt = isCollageFrame() ? getFilledCollageCount() === 0 : !state.photo;
  if (shouldAutoPrompt) {
    openPhotoSourceDialog();
  }
}

function renderEditorVariants() {
  if (!dom.editorFrameVariants) return;
  dom.editorFrameVariants.textContent = '';

  state.frames.forEach((frame) => {
    const isReady = frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === frame.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'variant-thumb';
    if (isSelected) btn.classList.add('is-selected');
    btn.disabled = !isReady || state.busy;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    btn.setAttribute('aria-label', frame.label);

    if (isReady) {
      const img = document.createElement('img');
      img.src = state.aspectRatio === '4x5' && frame.src4x5 ? frame.src4x5 : (frame.thumbSrc || frame.src);
      img.alt = frame.label;
      img.className = 'variant-thumb__img';
      img.decoding = 'async';
      btn.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.className = 'variant-thumb__empty';
      span.textContent = frame.label;
      btn.appendChild(span);
    }

    const name = document.createElement('span');
    name.className = 'variant-thumb__label';
    name.textContent = frame.label;
    btn.appendChild(name);

    if (isReady) {
      btn.addEventListener('click', () => {
        if (state.busy || state.selectedFrameId === frame.id) return;
        state.selectedFrameId = frame.id;
        syncFrameSelectionUI();
        onEnterEditStep();
      });
    }

    dom.editorFrameVariants.appendChild(btn);
  });
}

/* ==========================================================================
   PHOTO SOURCE PICKER & LIVE CAMERA CAPTURE
   ========================================================================== */

function openPhotoSourceDialog() {
  if (!dom.photoSourceDialog || state.busy) return;
  if (typeof dom.photoSourceDialog.showModal === 'function') {
    if (!dom.photoSourceDialog.open) dom.photoSourceDialog.showModal();
  } else {
    dom.photoSourceDialog.setAttribute('open', '');
  }
}

function closePhotoSourceDialog() {
  if (!dom.photoSourceDialog) return;
  if (typeof dom.photoSourceDialog.close === 'function') {
    if (dom.photoSourceDialog.open) dom.photoSourceDialog.close();
  } else {
    dom.photoSourceDialog.removeAttribute('open');
  }
}

function stopCameraStream() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  if (dom.cameraVideo) {
    dom.cameraVideo.srcObject = null;
  }
}

async function startCameraStream() {
  stopCameraStream();
  dom.cameraError.hidden = true;
  dom.cameraCaptureBtn.disabled = true;
  dom.cameraStatus.textContent = 'Menyiapkan kamera...';
  dom.cameraStatus.hidden = false;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: cameraFacingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    cameraStream = stream;
    dom.cameraVideo.srcObject = stream;
    dom.cameraVideo.classList.toggle('is-mirrored', cameraFacingMode === 'user');
    await dom.cameraVideo.play();
    dom.cameraStatus.hidden = true;
    dom.cameraCaptureBtn.disabled = false;
  } catch {
    dom.cameraStatus.hidden = true;
    dom.cameraError.textContent =
      'Kamera tidak dapat diakses dari browser. Silakan izinkan akses kamera atau unggah foto.';
    dom.cameraError.hidden = false;
  }
}

function openCameraDialog() {
  if (state.busy) return;
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    dom.cameraFallbackInput.click();
    return;
  }

  if (typeof dom.cameraDialog.showModal === 'function') {
    if (!dom.cameraDialog.open) dom.cameraDialog.showModal();
  } else {
    dom.cameraDialog.setAttribute('open', '');
  }
  startCameraStream();
}

function closeCameraDialog() {
  stopCameraStream();
  if (!dom.cameraDialog) return;
  if (typeof dom.cameraDialog.close === 'function') {
    if (dom.cameraDialog.open) dom.cameraDialog.close();
  } else {
    dom.cameraDialog.removeAttribute('open');
  }
}

async function captureFromCamera() {
  if (!cameraStream || !dom.cameraVideo || dom.cameraVideo.videoWidth === 0) return;

  const vw = dom.cameraVideo.videoWidth;
  const vh = dom.cameraVideo.videoHeight;
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = vw;
  snapCanvas.height = vh;
  const ctx = snapCanvas.getContext('2d');
  if (!ctx) return;

  if (cameraFacingMode === 'user') {
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(dom.cameraVideo, 0, 0, vw, vh);

  dom.cameraCaptureBtn.disabled = true;
  const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/jpeg', 0.94));
  snapCanvas.width = 0;
  snapCanvas.height = 0;

  closeCameraDialog();

  if (!blob) return;
  const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
  await processSelectedPhotoFile(file);
}

function scheduleCanvasRender() {
  if (renderRafId !== null) return;
  renderRafId = window.requestAnimationFrame(() => {
    renderRafId = null;
    performCanvasRender();
  });
}

function performCanvasRender() {
  const frame = getSelectedFrame();
  if (!frame || !editorCtx) return;

  const dims = getActiveDims();
  const frameImg = getActiveFrameImage(frame);
  const slotDefs = getActiveCollageSlots();

  if (isCollageFrame()) {
    renderCollageComposition(editorCtx, state.collageSlots, frameImg, state.activeSlotIndex, true, slotDefs, dims);
  } else if (getActiveColorBox()) {
    renderSplitColorComposition(editorCtx, state.photo, frameImg, state.transform, getActiveColorBox(), null, dims);
  } else {
    renderComposition(editorCtx, state.photo, frameImg, state.transform, getActiveBadgeText(), dims);
  }

  dom.btnDownloadHd.disabled = !isEditorReadyForExport() || state.busy;
}

function syncEditorControls() {
  const collage = isCollageFrame();
  const activePhoto = getActivePhoto();
  const activeTransform = getActiveTransform();
  const hasPhoto = Boolean(activePhoto);
  const allReady = isEditorReadyForExport();
  const controlsDisabled = !hasPhoto || state.busy;

  if (dom.collageSlotBar) {
    dom.collageSlotBar.hidden = !collage;
  }
  if (collage) {
    const filled = getFilledCollageCount();
    if (dom.collageSlotCount) {
      dom.collageSlotCount.textContent = `${filled}/${FRAME_3_SLOTS.length} terisi`;
    }
    dom.collageSlotPills.forEach((pill) => {
      const idx = Number(pill.dataset.slotIndex);
      const isSelected = idx === state.activeSlotIndex;
      const isFilled = Boolean(state.collageSlots[idx]?.photo);
      pill.classList.toggle('is-active', isSelected);
      pill.classList.toggle('is-filled', isFilled);
      pill.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    });
  }

  dom.stageEmptyOverlay.hidden = collage || hasPhoto;
  dom.canvasStage.classList.toggle('has-photo', hasPhoto || collage);
  dom.btnUploadPhoto.disabled = state.busy;
  dom.btnOpenCamera.disabled = state.busy;
  const activeSlotLabel = collage ? FRAME_3_SLOTS[state.activeSlotIndex].label : 'Foto';
  dom.btnUploadLabel.textContent = hasPhoto
    ? collage ? `Ganti ${activeSlotLabel}` : 'Ganti Foto'
    : collage ? `Upload ${activeSlotLabel}` : 'Upload Foto';

  dom.editorStageHint.hidden = !(hasPhoto || collage);
  if (collage && !allReady) {
    const filled = getFilledCollageCount();
    dom.editorStageHint.textContent = `Pilih ${FRAME_3_SLOTS.length - filled} foto lagi (${filled}/4) · Klik kotak di preview`;
  } else if (hasPhoto) {
    dom.editorStageHint.textContent = 'Geser atau cubit foto agar pas dengan frame.';
  }

  dom.qualityHint.hidden = !(hasPhoto && activePhoto.lowResWarning);
  if (hasPhoto && activePhoto.lowResWarning) {
    const dims = getActiveDims();
    dom.qualityHint.textContent =
      `Resolusi foto cukup kecil; hasil akhir tetap berukuran ${dims.width} × ${dims.height} px.`;
  }

  // Zoom UI
  const zoomPct = Math.round(activeTransform.zoom * 100);
  dom.zoomSlider.value = String(zoomPct);
  dom.zoomValue.textContent = `${zoomPct}%`;
  dom.zoomSlider.disabled = controlsDisabled;
  dom.btnZoomOut.disabled = controlsDisabled || activeTransform.zoom <= ZOOM_MIN + 0.001;
  dom.btnZoomIn.disabled = controlsDisabled || activeTransform.zoom >= ZOOM_MAX - 0.001;

  // Flip UI
  if (dom.btnFlipX) {
    const fx = Boolean(activeTransform.flipX);
    dom.btnFlipX.disabled = controlsDisabled;
    dom.btnFlipX.classList.toggle('is-active', fx);
    dom.btnFlipX.setAttribute('aria-pressed', fx ? 'true' : 'false');
  }
  if (dom.btnFlipY) {
    const fy = Boolean(activeTransform.flipY);
    dom.btnFlipY.disabled = controlsDisabled;
    dom.btnFlipY.classList.toggle('is-active', fy);
    dom.btnFlipY.setAttribute('aria-pressed', fy ? 'true' : 'false');
  }

  // Frame 5 editable badge text box
  if (dom.badgeTextBox) {
    dom.badgeTextBox.hidden = state.selectedFrameId !== 'frame-05';
  }

  // Reset & Share UI
  dom.btnResetPos.disabled = controlsDisabled;
  if (dom.btnEditorShare) dom.btnEditorShare.disabled = !allReady || state.busy;

  // Download CTA
  dom.btnDownloadLabel.textContent = state.busy ? 'Menyiapkan Twibbon...' : 'Download Twibbon HD';
  dom.btnDownloadHd.disabled = !allReady || state.busy;

  syncStepper();
}

function updateTransform(partial) {
  if (isCollageFrame()) {
    const slotState = state.collageSlots[state.activeSlotIndex];
    if (!slotState) return;
    slotState.transform = clampTransform({
      ...slotState.transform,
      ...partial,
    });
  } else {
    state.transform = clampTransform({
      ...state.transform,
      ...partial,
    });
  }
  // Changing photo position invalidates any previously exported blob
  revokeOutput();
  dom.exportError.hidden = true;
  scheduleCanvasRender();
  renderEditorVariants();
  syncEditorControls();
}

function renderEditorVariants() {
  if (!dom.editorFrameVariants) return;
  dom.editorFrameVariants.textContent = '';

  state.frames.forEach((frame) => {
    const isReady = frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === frame.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'variant-thumb';
    if (isSelected) btn.classList.add('is-selected');
    btn.disabled = !isReady || state.busy;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    btn.setAttribute('aria-label', frame.label);

    if (isReady) {
      const img = document.createElement('img');
      img.src = state.aspectRatio === '4x5' && frame.src4x5 ? frame.src4x5 : (frame.thumbSrc || frame.src);
      img.alt = frame.label;
      img.className = 'variant-thumb__img';
      img.decoding = 'async';
      btn.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.className = 'variant-thumb__empty';
      span.textContent = frame.label;
      btn.appendChild(span);
    }

    const name = document.createElement('span');
    name.className = 'variant-thumb__label';
    name.textContent = frame.label;
    btn.appendChild(name);

    if (isReady) {
      btn.addEventListener('click', () => {
        if (state.busy || state.selectedFrameId === frame.id) return;
        state.selectedFrameId = frame.id;
        syncFrameSelectionUI();
        onEnterEditStep();
      });
    }

    dom.editorFrameVariants.appendChild(btn);
  });
}

/* ==========================================================================
   PHOTO SOURCE PICKER & LIVE CAMERA CAPTURE
   ========================================================================== */

function openPhotoSourceDialog() {
  if (!dom.photoSourceDialog || state.busy) return;
  if (typeof dom.photoSourceDialog.showModal === 'function') {
    if (!dom.photoSourceDialog.open) dom.photoSourceDialog.showModal();
  } else {
    dom.photoSourceDialog.setAttribute('open', '');
  }
}

function closePhotoSourceDialog() {
  if (!dom.photoSourceDialog) return;
  if (typeof dom.photoSourceDialog.close === 'function') {
    if (dom.photoSourceDialog.open) dom.photoSourceDialog.close();
  } else {
    dom.photoSourceDialog.removeAttribute('open');
  }
}

function stopCameraStream() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  if (dom.cameraVideo) {
    dom.cameraVideo.srcObject = null;
  }
}

async function startCameraStream() {
  stopCameraStream();
  dom.cameraError.hidden = true;
  dom.cameraCaptureBtn.disabled = true;
  dom.cameraStatus.textContent = 'Menyiapkan kamera...';
  dom.cameraStatus.hidden = false;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: cameraFacingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    cameraStream = stream;
    dom.cameraVideo.srcObject = stream;
    dom.cameraVideo.classList.toggle('is-mirrored', cameraFacingMode === 'user');
    await dom.cameraVideo.play();
    dom.cameraStatus.hidden = true;
    dom.cameraCaptureBtn.disabled = false;
  } catch {
    dom.cameraStatus.hidden = true;
    dom.cameraError.textContent =
      'Kamera tidak dapat diakses dari browser. Silakan izinkan akses kamera atau unggah foto.';
    dom.cameraError.hidden = false;
  }
}

function openCameraDialog() {
  if (state.busy) return;
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    dom.cameraFallbackInput.click();
    return;
  }

  if (typeof dom.cameraDialog.showModal === 'function') {
    if (!dom.cameraDialog.open) dom.cameraDialog.showModal();
  } else {
    dom.cameraDialog.setAttribute('open', '');
  }
  startCameraStream();
}

function closeCameraDialog() {
  stopCameraStream();
  if (!dom.cameraDialog) return;
  if (typeof dom.cameraDialog.close === 'function') {
    if (dom.cameraDialog.open) dom.cameraDialog.close();
  } else {
    dom.cameraDialog.removeAttribute('open');
  }
}

async function captureFromCamera() {
  if (!cameraStream || !dom.cameraVideo || dom.cameraVideo.videoWidth === 0) return;

  const vw = dom.cameraVideo.videoWidth;
  const vh = dom.cameraVideo.videoHeight;
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = vw;
  snapCanvas.height = vh;
  const ctx = snapCanvas.getContext('2d');
  if (!ctx) return;

  if (cameraFacingMode === 'user') {
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(dom.cameraVideo, 0, 0, vw, vh);

  dom.cameraCaptureBtn.disabled = true;
  const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/jpeg', 0.94));
  snapCanvas.width = 0;
  snapCanvas.height = 0;

  closeCameraDialog();

  if (!blob) return;
  const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
  await processSelectedPhotoFile(file);
}

function resetPhotoTransform() {
  const dims = getActiveDims();
  const activeSlots = getActiveCollageSlots();
  if (isCollageFrame()) {
    const idx = state.activeSlotIndex;
    state.collageSlots[idx].transform = createDefaultSlotTransform(activeSlots[idx]);
  } else {
    state.transform = createDefaultTransform(dims.width, dims.height);
  }
  revokeOutput();
  dom.exportError.hidden = true;
  scheduleCanvasRender();
  renderEditorVariants();
  syncEditorControls();
}

function renderEditorVariants() {
  if (!dom.editorFrameVariants) return;
  dom.editorFrameVariants.textContent = '';

  state.frames.forEach((frame) => {
    const isReady = frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === frame.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'variant-thumb';
    if (isSelected) btn.classList.add('is-selected');
    btn.disabled = !isReady || state.busy;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    btn.setAttribute('aria-label', frame.label);

    if (isReady) {
      const img = document.createElement('img');
      img.src = state.aspectRatio === '4x5' && frame.src4x5 ? frame.src4x5 : (frame.thumbSrc || frame.src);
      img.alt = frame.label;
      img.className = 'variant-thumb__img';
      img.decoding = 'async';
      btn.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.className = 'variant-thumb__empty';
      span.textContent = frame.label;
      btn.appendChild(span);
    }

    const name = document.createElement('span');
    name.className = 'variant-thumb__label';
    name.textContent = frame.label;
    btn.appendChild(name);

    if (isReady) {
      btn.addEventListener('click', () => {
        if (state.busy || state.selectedFrameId === frame.id) return;
        state.selectedFrameId = frame.id;
        syncFrameSelectionUI();
        onEnterEditStep();
      });
    }

    dom.editorFrameVariants.appendChild(btn);
  });
}

/* ==========================================================================
   PHOTO SOURCE PICKER & LIVE CAMERA CAPTURE
   ========================================================================== */

function openPhotoSourceDialog() {
  if (!dom.photoSourceDialog || state.busy) return;
  if (typeof dom.photoSourceDialog.showModal === 'function') {
    if (!dom.photoSourceDialog.open) dom.photoSourceDialog.showModal();
  } else {
    dom.photoSourceDialog.setAttribute('open', '');
  }
}

function closePhotoSourceDialog() {
  if (!dom.photoSourceDialog) return;
  if (typeof dom.photoSourceDialog.close === 'function') {
    if (dom.photoSourceDialog.open) dom.photoSourceDialog.close();
  } else {
    dom.photoSourceDialog.removeAttribute('open');
  }
}

function stopCameraStream() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  if (dom.cameraVideo) {
    dom.cameraVideo.srcObject = null;
  }
}

async function startCameraStream() {
  stopCameraStream();
  dom.cameraError.hidden = true;
  dom.cameraCaptureBtn.disabled = true;
  dom.cameraStatus.textContent = 'Menyiapkan kamera...';
  dom.cameraStatus.hidden = false;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: cameraFacingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    cameraStream = stream;
    dom.cameraVideo.srcObject = stream;
    dom.cameraVideo.classList.toggle('is-mirrored', cameraFacingMode === 'user');
    await dom.cameraVideo.play();
    dom.cameraStatus.hidden = true;
    dom.cameraCaptureBtn.disabled = false;
  } catch {
    dom.cameraStatus.hidden = true;
    dom.cameraError.textContent =
      'Kamera tidak dapat diakses dari browser. Silakan izinkan akses kamera atau unggah foto.';
    dom.cameraError.hidden = false;
  }
}

function openCameraDialog() {
  if (state.busy) return;
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    dom.cameraFallbackInput.click();
    return;
  }

  if (typeof dom.cameraDialog.showModal === 'function') {
    if (!dom.cameraDialog.open) dom.cameraDialog.showModal();
  } else {
    dom.cameraDialog.setAttribute('open', '');
  }
  startCameraStream();
}

function closeCameraDialog() {
  stopCameraStream();
  if (!dom.cameraDialog) return;
  if (typeof dom.cameraDialog.close === 'function') {
    if (dom.cameraDialog.open) dom.cameraDialog.close();
  } else {
    dom.cameraDialog.removeAttribute('open');
  }
}

async function captureFromCamera() {
  if (!cameraStream || !dom.cameraVideo || dom.cameraVideo.videoWidth === 0) return;

  const vw = dom.cameraVideo.videoWidth;
  const vh = dom.cameraVideo.videoHeight;
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = vw;
  snapCanvas.height = vh;
  const ctx = snapCanvas.getContext('2d');
  if (!ctx) return;

  if (cameraFacingMode === 'user') {
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(dom.cameraVideo, 0, 0, vw, vh);

  dom.cameraCaptureBtn.disabled = true;
  const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/jpeg', 0.94));
  snapCanvas.width = 0;
  snapCanvas.height = 0;

  closeCameraDialog();

  if (!blob) return;
  const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
  await processSelectedPhotoFile(file);
}

async function processSelectedPhotoFile(file) {
  if (!file) return;

  dom.uploadError.hidden = true;
  dom.exportError.hidden = true;
  setBusy(true, 'Memproses foto...');

  try {
    const decoded = await loadUserPhoto(file);
    revokeOutput();
    if (isCollageFrame()) {
      const idx = state.activeSlotIndex;
      const prevPhoto = state.collageSlots[idx].photo;
      state.collageSlots[idx].photo = decoded;
      state.collageSlots[idx].transform = createDefaultSlotTransform(getActiveCollageSlots()[idx]);
      safeDisposePhoto(prevPhoto);
      const nextEmpty = state.collageSlots.findIndex((s) => !s.photo);
      if (nextEmpty !== -1) {
        state.activeSlotIndex = nextEmpty;
      }
    } else {
      const dims = getActiveDims();
      const prevPhoto = state.photo;
      state.photo = decoded;
      state.transform = createDefaultTransform(dims.width, dims.height);
      safeDisposePhoto(prevPhoto);
    }
    performCanvasRender();
    if (isEditorReadyForExport()) {
      setMobileEditorTab('adjust');
    }
  } catch (err) {
    const message =
      err instanceof PhotoValidationError
        ? err.message
        : 'Foto tidak dapat dibuka. Coba JPG, PNG, atau WebP.';
    dom.uploadError.textContent = message;
    dom.uploadError.hidden = false;
  } finally {
    setBusy(false);
  }
}

async function handlePhotoFileChange(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  // Clear input immediately so re-selecting the same filename triggers change again
  input.value = '';
  await processSelectedPhotoFile(file);
}

/* Pointer Events: Smooth Drag + 2-Finger Pinch Zoom + Frame 3 Slot Selection */
function handleStagePointerDown(event) {
  if (state.busy) return;
  if (event.button !== 0 && event.pointerType === 'mouse') return;

  if (isCollageFrame()) {
    const rect = dom.canvasStage.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const dims = getActiveDims();
      const activeSlots = getActiveCollageSlots();
      const cx = ((event.clientX - rect.left) / rect.width) * dims.width;
      const cy = ((event.clientY - rect.top) / rect.height) * dims.height;
      const hitIdx = activeSlots.findIndex(
        (s) => cx >= s.x && cx <= s.x + s.width && cy >= s.y && cy <= s.y + s.height,
      );
      if (hitIdx !== -1 && hitIdx !== state.activeSlotIndex) {
        state.activeSlotIndex = hitIdx;
        scheduleCanvasRender();
        syncEditorControls();
      }
      const targetIdx = hitIdx !== -1 ? hitIdx : state.activeSlotIndex;
      if (!state.collageSlots[targetIdx]?.photo) {
        event.preventDefault();
        openPhotoSourceDialog();
        return;
      }
    }
  }

  const activePhoto = getActivePhoto();
  const activeTransform = getActiveTransform();
  if (!activePhoto) return;

  event.preventDefault();
  dom.canvasStage.focus({ preventScroll: true });
  dom.canvasStage.setPointerCapture(event.pointerId);

  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (activePointers.size === 1) {
    dom.canvasStage.classList.add('is-dragging');
    dragAnchor = {
      clientX: event.clientX,
      clientY: event.clientY,
      startX: activeTransform.x,
      startY: activeTransform.y,
    };
    pinchAnchor = null;
  } else if (activePointers.size === 2) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const midX = (pts[0].x + pts[1].x) / 2;
    const midY = (pts[0].y + pts[1].y) / 2;
    pinchAnchor = {
      dist: Math.max(dist, 10),
      midX,
      midY,
      startZoom: activeTransform.zoom,
      startX: activeTransform.x,
      startY: activeTransform.y,
    };
    dragAnchor = null;
  }
}

function handleStagePointerMove(event) {
  const activePhoto = getActivePhoto();
  if (!activePointers.has(event.pointerId) || !activePhoto || state.busy) return;
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  const rect = dom.canvasStage.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const dims = getActiveDims();
  const scaleX = dims.width / rect.width;
  const scaleY = dims.height / rect.height;

  if (activePointers.size === 2 && pinchAnchor) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const midX = (pts[0].x + pts[1].x) / 2;
    const midY = (pts[0].y + pts[1].y) / 2;

    const nextZoom = pinchAnchor.startZoom * (dist / pinchAnchor.dist);
    const nextX = pinchAnchor.startX + (midX - pinchAnchor.midX) * scaleX;
    const nextY = pinchAnchor.startY + (midY - pinchAnchor.midY) * scaleY;
    updateTransform({ zoom: nextZoom, x: nextX, y: nextY });
    return;
  }

  if (activePointers.size === 1 && dragAnchor) {
    const dx = (event.clientX - dragAnchor.clientX) * scaleX;
    const dy = (event.clientY - dragAnchor.clientY) * scaleY;
    updateTransform({
      x: dragAnchor.startX + dx,
      y: dragAnchor.startY + dy,
    });
  }
}

function handleStagePointerEnd(event) {
  if (!activePointers.has(event.pointerId)) return;
  activePointers.delete(event.pointerId);

  if (dom.canvasStage.hasPointerCapture(event.pointerId)) {
    dom.canvasStage.releasePointerCapture(event.pointerId);
  }

  if (activePointers.size === 1) {
    const remaining = Array.from(activePointers.values())[0];
    const t = getActiveTransform();
    dragAnchor = {
      clientX: remaining.x,
      clientY: remaining.y,
      startX: t.x,
      startY: t.y,
    };
    pinchAnchor = null;
  } else if (activePointers.size === 0) {
    dragAnchor = null;
    pinchAnchor = null;
    dom.canvasStage.classList.remove('is-dragging');
  }
}

/* Keyboard Nudge & Zoom on Focused Stage */
function handleStageKeydown(event) {
  if (!getActivePhoto() || state.busy) return;
  const step = event.shiftKey ? 60 : 20;
  const t = getActiveTransform();

  switch (event.key) {
    case 'ArrowUp':
      event.preventDefault();
      updateTransform({ y: t.y - step });
      break;
    case 'ArrowDown':
      event.preventDefault();
      updateTransform({ y: t.y + step });
      break;
    case 'ArrowLeft':
      event.preventDefault();
      updateTransform({ x: t.x - step });
      break;
    case 'ArrowRight':
      event.preventDefault();
      updateTransform({ x: t.x + step });
      break;
    case '+':
    case '=':
      event.preventDefault();
      updateTransform({ zoom: t.zoom + 0.1 });
      break;
    case '-':
    case '_':
      event.preventDefault();
      updateTransform({ zoom: t.zoom - 0.1 });
      break;
    case '0':
      event.preventDefault();
      resetPhotoTransform();
      break;
    default:
      break;
  }
}

/* Trigger Browser Download for a PNG Blob URL (with iOS WKWebView Share-to-Save fallback) */
function isIOSDevice() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isIOSSafariBrowser() {
  const ua = navigator.userAgent;
  return isIOSDevice() && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|Line/i.test(ua);
}

function triggerDownload(objectUrl, filename) {
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/* Export 1080 × 1920 PNG and Transition to Step 03 */
async function handleExportAndDownload() {
  const frame = getSelectedFrame();
  if (!frame || !isEditorReadyForExport() || state.busy) return;

  dom.exportError.hidden = true;
  setBusy(true, 'Menyiapkan Twibbon HD...');

  try {
    if (state.aspectRatio === '4x5' && !frame.image4x5) {
      await ensureFrame4x5Loaded(frame);
    } else if (state.aspectRatio === '9x16' && !frame.image) {
      await ensureFrameLoaded(frame);
    }
    const source = isCollageFrame() ? state.collageSlots : state.photo;
    const colorBox = getActiveColorBox();
    const badgeText = getActiveBadgeText();
    const dims = getActiveDims();
    const slotDefs = getActiveCollageSlots();
    const frameImg = getActiveFrameImage(frame);
    let blob;
    try {
      // Synchronous export keeps iOS user gesture alive for direct download
      blob = exportCompositionPngSync(source, frameImg, state.transform, colorBox, badgeText, dims, slotDefs);
    } catch {
      blob = await exportCompositionPng(source, frameImg, state.transform, colorBox, badgeText, dims, slotDefs);
    }
    revokeOutput();

    const safeFrameId = frame.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const ratioSuffix = state.aspectRatio === '4x5' ? '-4x5' : '';
    const filename = `HOF-2027-${safeFrameId || 'frame'}${ratioSuffix}.png`;
    const objectUrl = URL.createObjectURL(blob);

    state.outputBlob = blob;
    state.outputUrl = objectUrl;
    state.outputFilename = filename;

    // On iOS Chrome / In-App Browsers where <a download> on blob: is ignored by WKWebView,
    // invoke native Share Sheet ("Save Image") synchronously while gesture is active.
    if (isIOSDevice() && !isIOSSafariBrowser() && typeof navigator.share === 'function' && typeof File === 'function') {
      try {
        const file = new File([blob], filename, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: filename });
          setBusy(false);
          goToStep('share');
          return;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') {
          setBusy(false);
          goToStep('share');
          return;
        }
      }
    }

    // Standard download for Desktop, Android, and iOS Safari
    triggerDownload(objectUrl, filename);
    setBusy(false);
    goToStep('share');
  } catch (err) {
    setBusy(false);
    dom.exportError.textContent =
      err instanceof Error && err.message
        ? err.message
        : 'Twibbon belum berhasil disiapkan. Coba unduh kembali.';
    dom.exportError.hidden = false;
  }
}

/* ==========================================================================
   STEP 03 — SHARE YOUR MOMENT
   ========================================================================== */

function onEnterShareStep() {
  if (!state.outputUrl || !state.outputBlob) return;

  dom.sharePreviewImg.src = state.outputUrl;
  if (dom.copyFeedback) dom.copyFeedback.textContent = '';
  dom.shareFeedback.textContent = '';
  dom.btnCopyHandle?.classList.remove('is-copied');

  // FR-13: Show native Web Share button ONLY if browser supports sharing PNG files
  let canNativeShare = false;
  if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function') {
    try {
      const shareFile = new File([state.outputBlob], state.outputFilename || 'HOF-2027.png', {
        type: 'image/png',
      });
      canNativeShare = navigator.canShare({ files: [shareFile] });
    } catch {
      canNativeShare = false;
    }
  }
  dom.btnNativeShare.hidden = !canNativeShare;
}

async function handleCopyInstagramHandle() {
  if (dom.copyFeedback) dom.copyFeedback.textContent = '';

  // Primary: Modern Async Clipboard API
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(INSTAGRAM_HANDLE);
      dom.copyFeedback.textContent = `${INSTAGRAM_HANDLE} berhasil disalin!`;
      dom.btnCopyHandle?.classList.add('is-copied');
      window.setTimeout(() => {
        dom.btnCopyHandle?.classList.remove('is-copied');
      }, 2200);
      return;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  // Fallback: Select readonly handle input and copy
  try {
    dom.igHandleField.focus();
    dom.igHandleField.select();
    dom.igHandleField.setSelectionRange(0, INSTAGRAM_HANDLE.length);
    const copied = document.execCommand && document.execCommand('copy');
    if (copied) {
      dom.copyFeedback.textContent = `${INSTAGRAM_HANDLE} berhasil disalin!`;
      return;
    }
  } catch {
    // Fall through to manual instruction
  }

  dom.igHandleField.focus();
  dom.igHandleField.select();
  dom.copyFeedback.textContent = `Salin otomatis tidak didukung. Pilih dan salin teks ${INSTAGRAM_HANDLE} di atas secara manual.`;
}

async function handleEditorShare() {
  const frame = getSelectedFrame();
  if (!frame || !isEditorReadyForExport() || state.busy) return;

  dom.exportError.hidden = true;
  setBusy(true, 'Menyiapkan gambar...');

  try {
    if (!state.outputBlob) {
      if (state.aspectRatio === '4x5' && !frame.image4x5) {
        await ensureFrame4x5Loaded(frame);
      } else if (state.aspectRatio === '9x16' && !frame.image) {
        await ensureFrameLoaded(frame);
      }
      const dims = getActiveDims();
      const slotDefs = getActiveCollageSlots();
      const frameImg = getActiveFrameImage(frame);
      const blob = await exportCompositionPng(
        isCollageFrame() ? state.collageSlots : state.photo,
        frameImg,
        state.transform,
        getActiveColorBox(),
        getActiveBadgeText(),
        dims,
        slotDefs,
      );
      revokeOutput();
      const safeFrameId = frame.id.replace(/[^a-zA-Z0-9_-]/g, '');
      const ratioSuffix = state.aspectRatio === '4x5' ? '-4x5' : '';
      state.outputBlob = blob;
      state.outputUrl = URL.createObjectURL(blob);
      state.outputFilename = `HOF-2027-${safeFrameId}${ratioSuffix}.png`;
    }

    dom.sharePreviewImg.src = state.outputUrl;
    const file = new File([state.outputBlob], state.outputFilename || 'HOF-2027.png', {
      type: 'image/png',
    });

    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          title: 'Hall of Fame 2027 — Twibbon Studio',
          text: `I'M READY FOR HALL OF FAME 2027! ${INSTAGRAM_HANDLE}`,
          files: [file],
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // Fall through to Step 03 + download
      }
    }

    triggerDownload(state.outputUrl, state.outputFilename);
    setBusy(false);
    goToStep('share');
    dom.shareFeedback.textContent =
      'PNG HD sudah diunduh. Unggah ke Instagram Story (@dgc.isfun) atau WhatsApp Story-mu!';
  } catch {
    dom.exportError.textContent = 'Gagal menyiapkan gambar untuk dibagikan. Coba lagi.';
    dom.exportError.hidden = false;
  } finally {
    setBusy(false);
  }
}

async function handleNativeShare() {
  if (!state.outputBlob) return;
  dom.shareFeedback.textContent = '';

  try {
    const file = new File([state.outputBlob], state.outputFilename || 'HOF-2027.png', {
      type: 'image/png',
    });
    await navigator.share({
      title: 'Hall of Fame 2027 — Twibbon Studio',
      text: `I'M READY FOR HALL OF FAME 2027! ${INSTAGRAM_HANDLE}`,
      files: [file],
    });
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    dom.shareFeedback.textContent =
      'Berbagi langsung tidak tersedia. Gunakan Download Ulang lalu unggah ke Instagram Story secara manual.';
  }
}

function handleRedownload() {
  if (!state.outputUrl || !state.outputFilename) return;
  triggerDownload(state.outputUrl, state.outputFilename);
  dom.shareFeedback.textContent =
    'Proses unduhan dimulai kembali. Jika tidak muncul otomatis, tekan lama gambar untuk menyimpan.';
}

function handleStartOver() {
  disposePhoto();
  revokeOutput();
  state.selectedFrameId = null;
  state.lastEditedFrameId = null;
  const dims = getActiveDims();
  state.transform = createDefaultTransform(dims.width, dims.height);
  state.badgeText = { line1: '', line2: '' };
  if (dom.inputBadge1) dom.inputBadge1.value = '';
  if (dom.inputBadge2) dom.inputBadge2.value = '';
  state.coverageOk = false;
  dom.uploadError.hidden = true;
  dom.exportError.hidden = true;
  dom.qualityHint.hidden = true;

  syncFrameSelectionUI();
  goToStep('select');
}

/* ==========================================================================
   EVENT BINDINGS & INITIALIZATION
   ========================================================================== */

function bindEvents() {
  // Global notice close
  dom.noticeClose.addEventListener('click', hideNotice);

  // Optional 9:16 / 4:5 ratio icon buttons in Step 02
  dom.btnRatio9x16?.addEventListener('click', () => {
    if (!state.busy) setAspectRatio('9x16');
  });
  dom.btnRatio4x5?.addEventListener('click', () => {
    if (!state.busy) setAspectRatio('4x5');
  });

  // Stepper back-navigation for completed steps
  dom.stepper.addEventListener('click', (event) => {
    const btn = event.target.closest('.stepper__btn');
    if (!btn || btn.disabled || state.busy) return;
    const target = btn.dataset.stepTarget;
    if (target === 'select' || target === 'edit') {
      goToStep(target);
    }
  });

  // Left Sidebar Navigation
  dom.sidebarNavItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled || state.busy) return;
      const target = btn.dataset.navStep;
      if (target) goToStep(target);
    });
  });

  // Header brand click -> return to Step 01 (home)
  const goHome = () => {
    if (!state.busy) goToStep('select');
  };
  dom.topbarHomeLink?.addEventListener('click', goHome);
  dom.topbarHomeLink?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      goHome();
    }
  });

  // Info / Panduan Modal
  const openInfoDialog = () => {
    if (!dom.infoDialog) return;
    if (typeof dom.infoDialog.showModal === 'function') {
      if (!dom.infoDialog.open) dom.infoDialog.showModal();
    } else {
      dom.infoDialog.setAttribute('open', '');
    }
  };
  const closeInfoDialog = () => {
    if (!dom.infoDialog) return;
    if (typeof dom.infoDialog.close === 'function') {
      if (dom.infoDialog.open) dom.infoDialog.close();
    } else {
      dom.infoDialog.removeAttribute('open');
    }
  };
  dom.btnHelpModal?.addEventListener('click', openInfoDialog);
  dom.btnSidebarInfo?.addEventListener('click', openInfoDialog);
  dom.infoCloseBtn?.addEventListener('click', closeInfoDialog);
  dom.infoDialog?.addEventListener('click', (event) => {
    if (event.target === dom.infoDialog) closeInfoDialog();
  });

  const openMobileMenu = () => {
    if (!dom.mobileMenuDialog) return;
    if (typeof dom.mobileMenuDialog.showModal === 'function') {
      if (!dom.mobileMenuDialog.open) dom.mobileMenuDialog.showModal();
    } else {
      dom.mobileMenuDialog.setAttribute('open', '');
    }
  };
  const closeMobileMenu = () => {
    if (!dom.mobileMenuDialog) return;
    if (typeof dom.mobileMenuDialog.close === 'function') {
      if (dom.mobileMenuDialog.open) dom.mobileMenuDialog.close();
    } else {
      dom.mobileMenuDialog.removeAttribute('open');
    }
  };
  dom.btnMobileMenu?.addEventListener('click', openMobileMenu);
  dom.mobileMenuClose?.addEventListener('click', closeMobileMenu);
  dom.mobileMenuDialog?.addEventListener('click', (event) => {
    if (event.target === dom.mobileMenuDialog) closeMobileMenu();
  });
  dom.mobileMenuGuide?.addEventListener('click', () => {
    closeMobileMenu();
    openInfoDialog();
  });

  // Step 01
  dom.btnContinue.addEventListener('click', () => {
    if (getSelectedFrame()) {
      goToStep('edit');
    }
  });

  // Preview Modal (FR-14)
  dom.dialogCloseBtn.addEventListener('click', closeFramePreviewDialog);
  dom.dialogSelectBtn.addEventListener('click', () => {
    const id = state.dialogFrameId;
    closeFramePreviewDialog();
    if (id) selectFrame(id, { autoAdvance: true });
  });
  dom.previewDialog.addEventListener('click', (event) => {
    if (event.target === dom.previewDialog) closeFramePreviewDialog();
  });

  // Step 02: Upload & Camera
  dom.btnStagePick.addEventListener('click', () => {
    if (!state.photo && !state.busy) openPhotoSourceDialog();
  });
  dom.btnUploadPhoto.addEventListener('click', () => {
    if (!state.busy) dom.photoInput.click();
  });
  dom.btnOpenCamera.addEventListener('click', () => {
    if (!state.busy) openCameraDialog();
  });
  dom.photoInput.addEventListener('change', handlePhotoFileChange);
  dom.cameraFallbackInput.addEventListener('change', handlePhotoFileChange);

  // Photo Source Picker Modal
  dom.sourceCloseBtn.addEventListener('click', closePhotoSourceDialog);
  dom.photoSourceDialog.addEventListener('click', (event) => {
    if (event.target === dom.photoSourceDialog) closePhotoSourceDialog();
  });
  dom.sourceUploadBtn.addEventListener('click', () => {
    closePhotoSourceDialog();
    if (!state.busy) dom.photoInput.click();
  });
  dom.sourceCameraBtn.addEventListener('click', () => {
    closePhotoSourceDialog();
    openCameraDialog();
  });

  // Live Camera Modal
  dom.cameraCloseBtn.addEventListener('click', closeCameraDialog);
  dom.cameraDialog.addEventListener('click', (event) => {
    if (event.target === dom.cameraDialog) closeCameraDialog();
  });
  dom.cameraDialog.addEventListener('cancel', () => stopCameraStream());
  dom.cameraSwitchBtn.addEventListener('click', () => {
    cameraFacingMode = cameraFacingMode === 'user' ? 'environment' : 'user';
    dom.cameraSwitchBtn.textContent =
      cameraFacingMode === 'user' ? 'Kamera Belakang' : 'Kamera Depan';
    startCameraStream();
  });
  dom.cameraCaptureBtn.addEventListener('click', captureFromCamera);

  // Step 02: Canvas Drag, Pinch, Wheel, Keyboard
  dom.canvasStage.addEventListener('pointerdown', handleStagePointerDown);
  dom.canvasStage.addEventListener('pointermove', handleStagePointerMove);
  dom.canvasStage.addEventListener('pointerup', handleStagePointerEnd);
  dom.canvasStage.addEventListener('pointercancel', handleStagePointerEnd);
  dom.canvasStage.addEventListener('keydown', handleStageKeydown);
  dom.canvasStage.addEventListener(
    'wheel',
    (event) => {
      if (!getActivePhoto() || state.busy) return;
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.06 : -0.06;
      updateTransform({ zoom: getActiveTransform().zoom + delta });
    },
    { passive: false },
  );

  // Step 02: Mobile editor segmented tabs
  dom.mobileEditorTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.editorTab) setMobileEditorTab(btn.dataset.editorTab);
    });
  });

  // Step 02: Collage slot selector pills (Frame 3)
  dom.collageSlotPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      if (state.busy || !isCollageFrame()) return;
      const idx = Number(pill.dataset.slotIndex);
      if (Number.isNaN(idx)) return;
      state.activeSlotIndex = idx;
      scheduleCanvasRender();
      syncEditorControls();
      if (!state.collageSlots[idx]?.photo) {
        openPhotoSourceDialog();
      }
    });
  });

  // Step 02: Zoom
  dom.zoomSlider.addEventListener('input', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ zoom: Number(dom.zoomSlider.value) / 100 });
  });
  dom.btnZoomOut.addEventListener('click', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ zoom: Math.round((getActiveTransform().zoom - 0.1) * 100) / 100 });
  });
  dom.btnZoomIn.addEventListener('click', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ zoom: Math.round((getActiveTransform().zoom + 0.1) * 100) / 100 });
  });

  // Step 02: Flip Horizontal & Vertical
  dom.btnFlipX?.addEventListener('click', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ flipX: !getActiveTransform().flipX });
  });
  dom.btnFlipY?.addEventListener('click', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ flipY: !getActiveTransform().flipY });
  });

  // Step 02: Frame 5 editable badge text
  const handleBadgeInput = () => {
    state.badgeText.line1 = dom.inputBadge1?.value || '';
    state.badgeText.line2 = dom.inputBadge2?.value || '';
    revokeOutput();
    scheduleCanvasRender();
  };
  dom.inputBadge1?.addEventListener('input', handleBadgeInput);
  dom.inputBadge2?.addEventListener('input', handleBadgeInput);

  dom.btnResetPos.addEventListener('click', () => {
    if (getActivePhoto() && !state.busy) resetPhotoTransform();
  });
  dom.btnEditorShare?.addEventListener('click', handleEditorShare);

  // Step 02: Export
  dom.btnDownloadHd.addEventListener('click', handleExportAndDownload);

  // Step 03: Share actions
  dom.btnCopyHandle?.addEventListener('click', handleCopyInstagramHandle);
  dom.igHandleField?.addEventListener('click', () => dom.igHandleField?.select());
  dom.btnNativeShare.addEventListener('click', handleNativeShare);
  dom.btnRedownload.addEventListener('click', handleRedownload);
  dom.btnEditAgain.addEventListener('click', () => goToStep('edit'));
  dom.btnStartOver.addEventListener('click', handleStartOver);

  // Hash route Back/Forward browser history consistency
  window.addEventListener('hashchange', () => {
    const requested = getHashStep();
    if (requested !== state.step) {
      goToStep(requested, { syncHash: false });
    }
  });

  // Release memory & camera on unload
  window.addEventListener('beforeunload', () => {
    stopCameraStream();
    disposePhoto();
    revokeOutput();
  });
}

async function init() {
  bindEvents();
  renderLoadingPlaceholders();
  syncStepper();

  const initialRequested = getHashStep();
  state.frames = await loadAndValidateFrames();
  state.framesLoaded = true;
  renderFrameCards();

  if (initialRequested === 'edit' || initialRequested === 'share') {
    goToStep('select', {
      syncHash: true,
      replaceHash: true,
    });
  } else {
    goToStep('select', { syncHash: true, replaceHash: true });
  }

  // Preload full-resolution 9:16 frames quietly in background after initial paint
  const warmUpFrames = () => {
    state.frames.forEach((f) => {
      if (f.status === 'ready' && !f.image) ensureFrameLoaded(f);
    });
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(warmUpFrames, { timeout: 1500 });
  } else {
    window.setTimeout(warmUpFrames, 600);
  }
}

init();
