(function (global) {
  'use strict';

  const NS = (global.PinballRoulette = global.PinballRoulette || {});

  const MAX_WEIGHT_PER_ENTRY = 100;
  const MAX_MARBLES = 300;
  const STORAGE_KEY = 'pinball_roulette_state_v1';

  const PRESETS = {
    lunch: {
      label: '점심 메뉴 추천',
      text: '김치찌개*2\n제육볶음*2\n돈까스\n초밥\n쌀국수\n마라탕\n국밥*2\n파스타'
    },
    coffee: {
      label: '커피 내기 (8명)',
      text: '팀장님*2\n김대리\n이과장\n박주임\n최사원\n정인턴\n한대리\n강과장'
    },
    crowd: {
      label: '대규모 추첨 (30명)',
      text: Array.from({ length: 30 }, (_, i) => `참가자${String(i + 1).padStart(2, '0')}`).join(', ')
    }
  };

  /**
   * Deterministic FNV-1a hash for mapping a participant name to a consistent color.
   */
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * Generates a vivid, distinct HSL color string for a participant name.
   */
  function colorFromName(name) {
    const h = hashString(name);
    const hue = h % 360;
    const sat = 72 + ((h >>> 8) % 18); // 72..89%
    const light = 54 + ((h >>> 16) % 12); // 54..65%
    return `hsl(${hue}, ${sat}%, ${light}%)`;
  }

  /**
   * Fisher-Yates in-place shuffle (returns a new shuffled array).
   */
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * Parses raw participant text separated by commas or newlines.
   * Supports `이름*숫자` and `이름/숫자` weights.
   */
  function parseParticipants(text) {
    const rawTokens = String(text || '')
      .split(/[\n,]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const entries = [];
    const marbles = [];
    const seenColors = Object.create(null);
    let truncated = false;

    for (let i = 0; i < rawTokens.length; i++) {
      const token = rawTokens[i];
      let name = token;
      let weight = 1;

      const match = token.match(/^(.+?)\s*[*\/]\s*(\d+)$/);
      if (match) {
        const parsedName = match[1].trim();
        const parsedWeight = parseInt(match[2], 10);
        if (parsedName) {
          name = parsedName;
          weight = Math.max(1, Math.min(MAX_WEIGHT_PER_ENTRY, isNaN(parsedWeight) ? 1 : parsedWeight));
        }
      }

      if (!seenColors[name]) {
        seenColors[name] = colorFromName(name);
      }
      const color = seenColors[name];
      entries.push({ name, weight, color, raw: token });

      for (let k = 0; k < weight; k++) {
        if (marbles.length >= MAX_MARBLES) {
          truncated = true;
          break;
        }
        marbles.push({
          id: `m_${marbles.length}`,
          name,
          color,
          index: marbles.length,
          copyIndex: k + 1,
          weight
        });
      }

      if (truncated) break;
    }

    // Shuffle spawn order so identical weighted entries mix naturally at the start
    const mixedMarbles = shuffleArray(marbles);

    return {
      entries,
      marbles: mixedMarbles,
      totalEntries: entries.length,
      totalMarbles: mixedMarbles.length,
      truncated,
      maxMarbles: MAX_MARBLES
    };
  }

  /**
   * Shuffles the order of lines/tokens in the participant textarea while keeping weights intact.
   */
  function shuffleParticipantText(text) {
    const tokens = String(text || '')
      .split(/[\n,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    return shuffleArray(tokens).join('\n');
  }

  /**
   * Removes winner names from participant text for "exclude winner and re-roll".
   */
  function removeWinnersFromText(text, winnerNames) {
    const winnerSet = new Set(winnerNames || []);
    const tokens = String(text || '')
      .split(/[\n,]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const remaining = tokens.filter((token) => {
      const match = token.match(/^(.+?)\s*[*\/]\s*(\d+)$/);
      const name = match ? match[1].trim() : token;
      return !winnerSet.has(name);
    });

    return remaining.join('\n');
  }

  /**
   * Formats YYYYMMDD-HHMMSS timestamp for WebM filenames.
   */
  function formatTimestamp(date) {
    const d = date instanceof Date ? date : new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return (
      d.getFullYear() +
      pad(d.getMonth() + 1) +
      pad(d.getDate()) +
      '-' +
      pad(d.getHours()) +
      pad(d.getMinutes()) +
      pad(d.getSeconds())
    );
  }

  /**
   * Safe localStorage wrapper with sensible defaults.
   */
  const DEFAULT_SETTINGS = {
    participantsText: PRESETS.lunch.text,
    mapId: 'wheel',
    winnerMode: 'first',
    targetRank: 2,
    skillsEnabled: true,
    soundEnabled: true,
    recordEnabled: false,
    theme: 'dark',
    resolution: 'high'
  };

  const Storage = {
    load() {
      try {
        const raw = global.localStorage ? global.localStorage.getItem(STORAGE_KEY) : null;
        if (!raw) return Object.assign({}, DEFAULT_SETTINGS);
        const parsed = JSON.parse(raw);
        return Object.assign({}, DEFAULT_SETTINGS, parsed);
      } catch (err) {
        return Object.assign({}, DEFAULT_SETTINGS);
      }
    },
    save(state) {
      try {
        if (!global.localStorage) return;
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (err) {
        // Ignore storage quota or private mode failures
      }
    }
  };

  NS.Utils = {
    MAX_MARBLES,
    MAX_WEIGHT_PER_ENTRY,
    PRESETS,
    DEFAULT_SETTINGS,
    colorFromName,
    shuffleArray,
    parseParticipants,
    shuffleParticipantText,
    removeWinnersFromText,
    formatTimestamp,
    Storage
  };
})(window);
