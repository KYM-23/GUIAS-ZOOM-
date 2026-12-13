(function (global) {
  'use strict';

  const GUIDE_LENGTH = 10;
  const EXACT_TEN_DIGITS_REGEX = /^\d{10}$/;

  /**
   * Strips any non-digit characters and limits length to 10 digits.
   */
  function sanitizeGuideInput(rawValue) {
    const text = String(rawValue == null ? '' : rawValue);
    const trimmed = text.trim();
    const digitsOnly = trimmed.replace(/\D/g, '');
    return {
      digits: digitsOnly.slice(0, GUIDE_LENGTH),
      hadInvalidChars: /\D/.test(trimmed),
      wasTruncated: digitsOnly.length > GUIDE_LENGTH
    };
  }

  /**
   * Validates a Zoom guide number against format, length, and duplicates.
   */
  function validateGuideNumber(rawValue, existingGuides) {
    const trimmed = String(rawValue == null ? '' : rawValue).trim();

    if (!trimmed) {
      return {
        valid: false,
        reason: 'empty',
        message: 'Ingresa un número de guía Zoom de 10 dígitos.'
      };
    }

    if (/\D/.test(trimmed)) {
      return {
        valid: false,
        reason: 'invalid_chars',
        message: 'Solo se permiten números (0-9), sin letras ni caracteres especiales.'
      };
    }

    if (!EXACT_TEN_DIGITS_REGEX.test(trimmed)) {
      return {
        valid: false,
        reason: 'length',
        message: 'La guía debe tener exactamente 10 dígitos (' + trimmed.length + '/10).'
      };
    }

    const list = Array.isArray(existingGuides) ? existingGuides : [];
    const isDuplicate = list.some(function (item) {
      return item && item.number === trimmed;
    });

    if (isDuplicate) {
      return {
        valid: false,
        reason: 'duplicate',
        message: 'La guía ' + trimmed + ' ya está registrada en la lista.'
      };
    }

    return {
      valid: true,
      number: trimmed
    };
  }

  /**
   * Formats all guide numbers as newline-separated plain text for clipboard copy.
   */
  function formatGuidesForClipboard(guides) {
    if (!Array.isArray(guides) || guides.length === 0) {
      return '';
    }
    return guides
      .map(function (item) {
        return item.number;
      })
      .join('\n');
  }

  /**
   * Formats an ISO timestamp into a concise local time label.
   */
  function formatCreatedTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';

    const now = new Date();
    const isToday =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();

    const timeText = date.toLocaleTimeString('es-VE', {
      hour: '2-digit',
      minute: '2-digit'
    });

    if (isToday) {
      return 'Hoy, ' + timeText;
    }

    const dateText = date.toLocaleDateString('es-VE', {
      day: '2-digit',
      month: 'short'
    });
    return dateText + ', ' + timeText;
  }

  global.ZoomGuideUtils = {
    GUIDE_LENGTH: GUIDE_LENGTH,
    sanitizeGuideInput: sanitizeGuideInput,
    validateGuideNumber: validateGuideNumber,
    formatGuidesForClipboard: formatGuidesForClipboard,
    formatCreatedTime: formatCreatedTime
  };
})(window);
