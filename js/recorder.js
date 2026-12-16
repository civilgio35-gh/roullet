(function (global) {
  'use strict';

  const NS = (global.PinballRoulette = global.PinballRoulette || {});

  const MIME_CANDIDATES = [
    'video/mp4;codecs=avc1.64002A',
    'video/mp4;codecs=avc1.4D402A',
    'video/mp4;codecs=avc1',
    'video/mp4;codecs=h264',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ];

  let mediaRecorder = null;
  let recordedChunks = [];
  let stream = null;
  let recording = false;
  let startTimeMs = 0;
  let lastRecording = null;
  let stopPromise = null;
  let activeMimeType = '';

  function getSupportedMimeTypes() {
    if (typeof global.MediaRecorder === 'undefined') return null;
    if (typeof global.MediaRecorder.isTypeSupported !== 'function') {
      return ['video/mp4', 'video/webm'];
    }
    const supported = [];
    for (let i = 0; i < MIME_CANDIDATES.length; i++) {
      if (global.MediaRecorder.isTypeSupported(MIME_CANDIDATES[i])) {
        supported.push(MIME_CANDIDATES[i]);
      }
    }
    supported.push('');
    return supported;
  }

  function isSupported() {
    return Boolean(
      typeof global.MediaRecorder !== 'undefined' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      typeof HTMLCanvasElement.prototype.captureStream === 'function' &&
      getSupportedMimeTypes() !== null
    );
  }

  function getPreferredFormat() {
    const list = getSupportedMimeTypes() || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].toLowerCase().includes('mp4')) return 'MP4';
    }
    return 'WEBM';
  }

  function cleanupLastUrl() {
    if (lastRecording && lastRecording.url) {
      try {
        URL.revokeObjectURL(lastRecording.url);
      } catch (e) {
        // Ignore
      }
    }
    lastRecording = null;
  }

  function stopTracks() {
    if (stream) {
      try {
        stream.getTracks().forEach((track) => track.stop());
      } catch (e) {
        // Ignore
      }
      stream = null;
    }
  }

  /**
   * Starts recording the provided Canvas element at up to 60fps (prefers MP4/H.264).
   */
  function start(canvas) {
    if (!isSupported() || !canvas) return false;
    if (recording) return true;

    cleanupLastUrl();
    recordedChunks = [];
    activeMimeType = '';

    try {
      stream = canvas.captureStream(60);
      const candidates = getSupportedMimeTypes() || [''];

      for (let i = 0; i < candidates.length; i++) {
        const candidate = candidates[i];
        try {
          const options = candidate
            ? { mimeType: candidate, videoBitsPerSecond: 6000000 }
            : { videoBitsPerSecond: 6000000 };

          const rec = new MediaRecorder(stream, options);
          rec.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              recordedChunks.push(ev.data);
            }
          };
          rec.start(250);

          mediaRecorder = rec;
          activeMimeType = rec.mimeType || candidate || '';
          recording = true;
          startTimeMs = performance.now();
          stopPromise = null;
          return true;
        } catch (candidateErr) {
          recordedChunks = [];
        }
      }

      stopTracks();
      mediaRecorder = null;
      recording = false;
      return false;
    } catch (err) {
      stopTracks();
      mediaRecorder = null;
      recording = false;
      return false;
    }
  }

  /**
   * Stops the active recording and resolves to `{ blob, url, filename, size, mimeType, format }` or null.
   */
  function stop() {
    if (!recording || !mediaRecorder) {
      return Promise.resolve(lastRecording);
    }
    if (stopPromise) return stopPromise;

    stopPromise = new Promise((resolve) => {
      const recorderRef = mediaRecorder;
      recorderRef.onstop = () => {
        const mimeType = recorderRef.mimeType || activeMimeType || 'video/mp4';
        const blob = new Blob(recordedChunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const stamp = NS.Utils ? NS.Utils.formatTimestamp() : Date.now();
        const ext = mimeType.toLowerCase().includes('mp4') ? 'mp4' : 'webm';
        const filename = `pinball-roulette-${stamp}.${ext}`;

        lastRecording = {
          blob,
          url,
          filename,
          size: blob.size,
          mimeType,
          format: ext.toUpperCase()
        };
        recording = false;
        mediaRecorder = null;
        recordedChunks = [];
        activeMimeType = '';
        stopTracks();
        stopPromise = null;
        resolve(lastRecording);
      };

      try {
        if (recorderRef.state !== 'inactive') {
          recorderRef.stop();
        } else {
          recorderRef.onstop();
        }
      } catch (err) {
        recording = false;
        mediaRecorder = null;
        stopTracks();
        stopPromise = null;
        resolve(null);
      }
    });

    return stopPromise;
  }

  /**
   * Triggers browser file download for the latest captured WebM recording.
   */
  function downloadLast() {
    if (!lastRecording || !lastRecording.url) return false;
    const a = document.createElement('a');
    a.href = lastRecording.url;
    a.download = lastRecording.filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 100);
    return true;
  }

  function isRecording() {
    return recording;
  }

  function getElapsedSeconds() {
    if (!recording) return 0;
    return Math.max(0, (performance.now() - startTimeMs) / 1000);
  }

  function getLastRecording() {
    return lastRecording;
  }

  function cleanup() {
    if (recording) {
      stop();
    }
    cleanupLastUrl();
  }

  NS.Recorder = {
    isSupported,
    getPreferredFormat,
    start,
    stop,
    downloadLast,
    isRecording,
    getElapsedSeconds,
    getLastRecording,
    cleanup
  };
})(window);
