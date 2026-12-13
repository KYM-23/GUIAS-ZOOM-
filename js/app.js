(function () {
  'use strict';

  const Utils = window.ZoomGuideUtils;
  const Storage = window.ZoomGuideStorage;

  const elements = {
    tabRegister: document.getElementById('tabRegister'),
    tabView: document.getElementById('tabView'),
    panelRegister: document.getElementById('panelRegister'),
    panelView: document.getElementById('panelView'),
    navGuideBadge: document.getElementById('navGuideBadge'),
    registerTotalLabel: document.getElementById('registerTotalLabel'),
    goToViewBtn: document.getElementById('goToViewBtn'),
    emptyGoRegisterBtn: document.getElementById('emptyGoRegisterBtn'),
    guideForm: document.getElementById('guideForm'),
    guideInput: document.getElementById('guideInput'),
    inputWrapper: document.getElementById('inputWrapper'),
    clearInputBtn: document.getElementById('clearInputBtn'),
    digitProgress: document.getElementById('digitProgress'),
    inputFeedback: document.getElementById('inputFeedback'),
    guideCountNumber: document.getElementById('guideCountNumber'),
    guideCountLabel: document.getElementById('guideCountLabel'),
    copyAllBtn: document.getElementById('copyAllBtn'),
    copyAllLabel: document.getElementById('copyAllLabel'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    emptyState: document.getElementById('emptyState'),
    guideList: document.getElementById('guideList'),
    confirmModal: document.getElementById('confirmModal'),
    modalDesc: document.getElementById('modalDesc'),
    cancelClearBtn: document.getElementById('cancelClearBtn'),
    confirmClearBtn: document.getElementById('confirmClearBtn'),
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage'),
    toastUndoBtn: document.getElementById('toastUndoBtn'),
    installAppBtn: document.getElementById('installAppBtn')
  };

  let guides = Storage.loadGuides();
  let activeMode = window.location.hash === '#visualizar' ? 'view' : 'register';
  let toastTimer = null;
  let copyAllTimer = null;
  let lastDeleted = null;
  let deferredInstallPrompt = null;

  function init() {
    bindEvents();
    applyMode(activeMode, false);
    render();
    registerServiceWorker();
  }

  function bindEvents() {
    elements.tabRegister.addEventListener('click', function () {
      switchMode('register', true);
    });
    elements.tabView.addEventListener('click', function () {
      switchMode('view', false);
    });
    elements.goToViewBtn.addEventListener('click', function () {
      switchMode('view', false);
    });
    elements.emptyGoRegisterBtn.addEventListener('click', function () {
      switchMode('register', true);
    });

    window.addEventListener('hashchange', function () {
      const targetMode = window.location.hash === '#visualizar' ? 'view' : 'register';
      if (targetMode !== activeMode) {
        applyMode(targetMode, false);
      }
    });

    elements.guideInput.addEventListener('input', handleInputChange);
    elements.guideInput.addEventListener('paste', handlePaste);
    elements.guideForm.addEventListener('submit', handleFormSubmit);
    elements.clearInputBtn.addEventListener('click', clearInputField);

    elements.copyAllBtn.addEventListener('click', handleCopyAll);
    elements.clearAllBtn.addEventListener('click', openClearConfirmModal);
    elements.cancelClearBtn.addEventListener('click', closeClearConfirmModal);
    elements.confirmClearBtn.addEventListener('click', handleConfirmClearAll);
    elements.confirmModal.addEventListener('click', function (event) {
      if (event.target === elements.confirmModal) {
        closeClearConfirmModal();
      }
    });

    elements.guideList.addEventListener('click', handleListAction);
    elements.toastUndoBtn.addEventListener('click', handleUndoDelete);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !elements.confirmModal.hidden) {
        closeClearConfirmModal();
      }
    });

    window.addEventListener('storage', function (event) {
      if (event.key === Storage.STORAGE_KEY) {
        guides = Storage.loadGuides();
        render();
      }
    });

    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      deferredInstallPrompt = event;
      elements.installAppBtn.hidden = false;
    });

    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      elements.installAppBtn.hidden = true;
      showToast('Aplicación instalada correctamente.');
    });

    elements.installAppBtn.addEventListener('click', handleInstallClick);
  }

  function switchMode(mode, focusInput) {
    applyMode(mode, focusInput);
    const targetHash = mode === 'view' ? '#visualizar' : '#registrar';
    if (window.location.hash !== targetHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', targetHash);
    }
  }

  function applyMode(mode, focusInput) {
    activeMode = mode === 'view' ? 'view' : 'register';
    const isRegister = activeMode === 'register';

    elements.tabRegister.classList.toggle('is-active', isRegister);
    elements.tabRegister.setAttribute('aria-selected', String(isRegister));

    elements.tabView.classList.toggle('is-active', !isRegister);
    elements.tabView.setAttribute('aria-selected', String(!isRegister));

    elements.panelRegister.hidden = !isRegister;
    elements.panelView.hidden = isRegister;

    if (isRegister && focusInput) {
      elements.guideInput.focus();
    }
  }

  function handleInputChange() {
    const raw = elements.guideInput.value;
    const result = Utils.sanitizeGuideInput(raw);

    if (raw !== result.digits) {
      elements.guideInput.value = result.digits;
    }

    updateInputStatus(result.digits, result.hadInvalidChars, result.wasTruncated);
  }

  function handlePaste(event) {
    const clipboardData = event.clipboardData || window.clipboardData;
    if (!clipboardData) return;

    const pastedText = clipboardData.getData('text');
    if (typeof pastedText !== 'string') return;

    event.preventDefault();
    const result = Utils.sanitizeGuideInput(pastedText);
    elements.guideInput.value = result.digits;
    updateInputStatus(result.digits, result.hadInvalidChars, result.wasTruncated);
  }

  function updateInputStatus(digits, hadInvalidChars, wasTruncated) {
    const length = digits.length;
    elements.digitProgress.textContent = length + ' / ' + Utils.GUIDE_LENGTH + ' dígitos';
    elements.digitProgress.classList.toggle('is-ready', length === Utils.GUIDE_LENGTH);
    elements.clearInputBtn.hidden = length === 0;

    elements.inputWrapper.classList.remove('is-error', 'is-valid');

    if (hadInvalidChars) {
      setFeedback('Solo se permiten números (0-9). Se ignoraron letras o caracteres especiales.', 'warning');
      return;
    }

    if (wasTruncated) {
      setFeedback('La guía Zoom tiene máximo 10 dígitos; se conservaron los primeros 10.', 'warning');
      return;
    }

    if (length === Utils.GUIDE_LENGTH) {
      elements.inputWrapper.classList.add('is-valid');
      setFeedback('Número completo de 10 dígitos listo para agregar.', 'success');
      return;
    }

    if (length > 0) {
      const remaining = Utils.GUIDE_LENGTH - length;
      setFeedback('Faltan ' + remaining + (remaining === 1 ? ' dígito.' : ' dígitos.'), 'default');
      return;
    }

    setFeedback('Escribe o pega un número de guía de exactamente 10 dígitos numéricos.', 'default');
  }

  function setFeedback(message, state) {
    elements.inputFeedback.textContent = message;
    elements.inputFeedback.classList.remove('is-error', 'is-warning', 'is-success');
    if (state === 'error') {
      elements.inputFeedback.classList.add('is-error');
    } else if (state === 'warning') {
      elements.inputFeedback.classList.add('is-warning');
    } else if (state === 'success') {
      elements.inputFeedback.classList.add('is-success');
    }
  }

  function clearInputField() {
    elements.guideInput.value = '';
    updateInputStatus('', false, false);
    elements.guideInput.focus();
  }

  function handleFormSubmit(event) {
    event.preventDefault();

    const validation = Utils.validateGuideNumber(elements.guideInput.value, guides);
    if (!validation.valid) {
      elements.inputWrapper.classList.remove('is-valid');
      elements.inputWrapper.classList.add('is-error');
      setFeedback(validation.message, 'error');
      elements.guideInput.focus();
      return;
    }

    const newGuide = {
      id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      number: validation.number,
      createdAt: new Date().toISOString()
    };

    guides.unshift(newGuide);
    Storage.saveGuides(guides);
    render();

    elements.guideInput.value = '';
    updateInputStatus('', false, false);
    setFeedback('Guía ' + newGuide.number + ' agregada correctamente.', 'success');
    showToast('Guía ' + newGuide.number + ' registrada.');
    elements.guideInput.focus();
  }

  function handleListAction(event) {
    const copyBtn = event.target.closest('[data-action="copy"]');
    if (copyBtn) {
      const guideNumber = copyBtn.getAttribute('data-number');
      copySingleGuide(guideNumber, copyBtn);
      return;
    }

    const deleteBtn = event.target.closest('[data-action="delete"]');
    if (deleteBtn) {
      const guideId = deleteBtn.getAttribute('data-id');
      deleteSingleGuide(guideId);
    }
  }

  function copySingleGuide(guideNumber, buttonEl) {
    copyTextToClipboard(guideNumber).then(function (copied) {
      if (!copied) {
        showToast('No se pudo copiar automáticamente. Selecciona el número manualmente.');
        return;
      }

      const targetGuide = guides.find(function (item) {
        return item.number === guideNumber;
      });
      if (targetGuide) {
        targetGuide.copied = true;
        targetGuide.copiedAt = new Date().toISOString();
        Storage.saveGuides(guides);
      }

      const itemEl = buttonEl.closest('.guide-item');
      if (itemEl) {
        itemEl.classList.add('is-copied-item');
        const metaRow = itemEl.querySelector('.guide-meta-row');
        if (metaRow && !metaRow.querySelector('.guide-ok-badge')) {
          metaRow.insertAdjacentHTML('beforeend', createOkBadgeHtml());
        }
      }

      const labelEl = buttonEl.querySelector('.copy-btn-label');
      buttonEl.classList.add('is-copied');
      if (labelEl) {
        labelEl.textContent = 'OK · Copiado';
      }

      showToast('Guía ' + guideNumber + ' copiada (OK).');
    });
  }

  function createOkBadgeHtml() {
    return (
      '<span class="guide-ok-badge" aria-label="Guía ya copiada o vista">' +
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<polyline points="20 6 9 17 4 12"></polyline>' +
        '</svg>' +
        '<span>OK · Copiada</span>' +
      '</span>'
    );
  }

  function deleteSingleGuide(guideId) {
    const index = guides.findIndex(function (item) {
      return item.id === guideId;
    });
    if (index === -1) return;

    const removed = guides.splice(index, 1)[0];
    lastDeleted = { item: removed, index: index };
    Storage.saveGuides(guides);
    render();
    if (elements.inputWrapper.classList.contains('is-error')) {
      updateInputStatus(elements.guideInput.value, false, false);
    }

    showToast('Guía ' + removed.number + ' eliminada.', true);
  }

  function handleUndoDelete() {
    if (!lastDeleted) return;

    const alreadyExists = guides.some(function (item) {
      return item.number === lastDeleted.item.number;
    });
    if (!alreadyExists) {
      const targetIndex = Math.min(lastDeleted.index, guides.length);
      guides.splice(targetIndex, 0, lastDeleted.item);
      Storage.saveGuides(guides);
      render();
    }

    lastDeleted = null;
    hideToast();
    showToast('Guía restaurada.');
  }

  function handleCopyAll() {
    if (guides.length === 0) return;

    const text = Utils.formatGuidesForClipboard(guides);
    copyTextToClipboard(text).then(function (copied) {
      if (!copied) {
        showToast('No se pudo copiar la lista al portapapeles.');
        return;
      }

      clearTimeout(copyAllTimer);
      elements.copyAllBtn.classList.add('is-copied');
      elements.copyAllLabel.textContent = '¡Lista copiada!';

      copyAllTimer = setTimeout(function () {
        elements.copyAllBtn.classList.remove('is-copied');
        elements.copyAllLabel.textContent = 'Copiar todas';
      }, 2000);

      showToast(
        guides.length === 1
          ? 'Se copió 1 guía al portapapeles.'
          : 'Se copiaron ' + guides.length + ' guías al portapapeles.'
      );
    });
  }

  function openClearConfirmModal() {
    if (guides.length === 0) return;

    const total = guides.length;
    elements.modalDesc.textContent =
      total === 1
        ? 'Se eliminará la única guía registrada. Esta acción no se puede deshacer.'
        : 'Se eliminarán las ' + total + ' guías registradas. Esta acción no se puede deshacer.';

    elements.confirmModal.hidden = false;
    elements.cancelClearBtn.focus();
  }

  function closeClearConfirmModal() {
    elements.confirmModal.hidden = true;
    elements.clearAllBtn.focus();
  }

  function handleConfirmClearAll() {
    guides = [];
    lastDeleted = null;
    Storage.clearGuides();
    elements.confirmModal.hidden = true;
    render();
    updateInputStatus(elements.guideInput.value, false, false);
    showToast('Lista limpiada por completo.');
  }

  function render() {
    const total = guides.length;
    const noun = total === 1 ? 'guía' : 'guías';

    elements.navGuideBadge.textContent = String(total);
    elements.registerTotalLabel.textContent = total + ' ' + noun;
    elements.guideCountNumber.textContent = String(total);
    elements.guideCountLabel.textContent = total === 1 ? 'guía registrada' : 'guías registradas';

    const isEmpty = total === 0;
    elements.copyAllBtn.disabled = isEmpty;
    elements.clearAllBtn.disabled = isEmpty;
    elements.emptyState.hidden = !isEmpty;

    elements.guideList.innerHTML = '';
    if (isEmpty) return;

    const fragment = document.createDocumentFragment();
    guides.forEach(function (guide, idx) {
      const li = document.createElement('li');
      const isCopied = Boolean(guide.copied);
      li.className = isCopied ? 'guide-item is-copied-item' : 'guide-item';
      li.setAttribute('data-number', guide.number);

      const displayIndex = total - idx;
      const timeLabel = Utils.formatCreatedTime(guide.createdAt);
      const copyBtnClass = isCopied ? 'btn-item-copy is-copied' : 'btn-item-copy';
      const copyBtnLabel = isCopied ? 'OK · Copiado' : 'Copiar';

      li.innerHTML =
        '<div class="guide-main">' +
          '<span class="guide-index" aria-label="Registro número ' + displayIndex + '">#' + displayIndex + '</span>' +
          '<div class="guide-info">' +
            '<span class="guide-number">' + guide.number + '</span>' +
            '<div class="guide-meta-row">' +
              (timeLabel ? '<span class="guide-meta">Registrada: ' + timeLabel + '</span>' : '') +
              (isCopied ? createOkBadgeHtml() : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="guide-actions">' +
          '<button type="button" class="' + copyBtnClass + '" data-action="copy" data-number="' + guide.number + '" aria-label="Copiar guía ' + guide.number + '">' +
            '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>' +
              '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>' +
            '</svg>' +
            '<span class="copy-btn-label">' + copyBtnLabel + '</span>' +
          '</button>' +
          '<button type="button" class="btn-item-delete" data-action="delete" data-id="' + guide.id + '" aria-label="Eliminar guía ' + guide.number + '">' +
            '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<polyline points="3 6 5 6 21 6"></polyline>' +
              '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>' +
              '<path d="M10 11v6M14 11v6"></path>' +
            '</svg>' +
            '<span>Eliminar</span>' +
          '</button>' +
        '</div>';

      fragment.appendChild(li);
    });

    elements.guideList.appendChild(fragment);
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return fallbackCopy(text); }
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    let success = false;
    try {
      success = document.execCommand('copy');
    } catch (error) {
      success = false;
    }
    document.body.removeChild(textarea);
    return success;
  }

  function showToast(message, allowUndo) {
    clearTimeout(toastTimer);
    elements.toastMessage.textContent = message;
    elements.toastUndoBtn.hidden = !allowUndo;
    elements.toast.hidden = false;

    toastTimer = setTimeout(function () {
      hideToast();
    }, allowUndo ? 5000 : 2800);
  }

  function hideToast() {
    elements.toast.hidden = true;
    elements.toastUndoBtn.hidden = true;
  }

  function handleInstallClick() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.finally(function () {
      deferredInstallPrompt = null;
      elements.installAppBtn.hidden = true;
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {
        // Ignore registration failures in unsupported preview contexts
      });
    });
  }

  init();
})();
