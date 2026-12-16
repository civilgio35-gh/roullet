(function (global) {
  'use strict';

  const NS = (global.PinballRoulette = global.PinballRoulette || {});

  const THEMES = {
    dark: {
      bgTop: '#070b16',
      bgBottom: '#0f172a',
      grid: 'rgba(148, 163, 184, 0.065)',
      trackBg: 'rgba(15, 23, 42, 0.72)',
      border: '#334155',
      rectFill: '#1e293b',
      rectStroke: '#38bdf8',
      pegFill: '#475569',
      pegStroke: '#94a3b8',
      spinnerFill: '#312e81',
      spinnerStroke: '#a78bfa',
      oscFill: '#1e3a5f',
      oscStroke: '#22d3ee',
      bumperFill: '#be185d',
      bumperStroke: '#f472b6',
      boostBg: 'rgba(16, 185, 129, 0.16)',
      boostArrow: '#34d399',
      windBg: 'rgba(56, 189, 248, 0.1)',
      windStroke: 'rgba(56, 189, 248, 0.45)',
      conveyorFill: '#1e293b',
      conveyorStroke: '#f59e0b',
      conveyorBelt: '#fbbf24',
      seesawFill: '#0f766e',
      seesawStroke: '#2dd4bf',
      gateClosedFill: '#7f1d1d',
      gateClosedStroke: '#f87171',
      gateOpenFill: '#064e3b',
      gateOpenStroke: '#34d399',
      paddleFill: '#3b0764',
      paddleStroke: '#c084fc',
      drumFill: '#1e293b',
      drumStroke: '#f59e0b',
      drumGlow: 'rgba(245, 158, 11, 0.09)',
      drumLip: '#34d399',
      zoneLine: 'rgba(148, 163, 184, 0.32)',
      hudBg: 'rgba(15, 23, 42, 0.78)',
      hudBorder: 'rgba(148, 163, 184, 0.22)',
      hudText: '#f8fafc',
      hudSub: '#94a3b8',
      pillBg: 'rgba(15, 23, 42, 0.78)',
      pillText: '#f8fafc'
    },
    light: {
      bgTop: '#e2e8f0',
      bgBottom: '#f8fafc',
      grid: 'rgba(15, 23, 42, 0.055)',
      trackBg: 'rgba(255, 255, 255, 0.85)',
      border: '#94a3b8',
      rectFill: '#334155',
      rectStroke: '#0284c7',
      pegFill: '#64748b',
      pegStroke: '#1e293b',
      spinnerFill: '#4f46e5',
      spinnerStroke: '#312e81',
      oscFill: '#0369a1',
      oscStroke: '#0ea5e9',
      bumperFill: '#e11d48',
      bumperStroke: '#fda4af',
      boostBg: 'rgba(5, 150, 105, 0.14)',
      boostArrow: '#059669',
      windBg: 'rgba(2, 132, 199, 0.09)',
      windStroke: 'rgba(2, 132, 199, 0.42)',
      conveyorFill: '#334155',
      conveyorStroke: '#d97706',
      conveyorBelt: '#f59e0b',
      seesawFill: '#0f766e',
      seesawStroke: '#14b8a6',
      gateClosedFill: '#991b1b',
      gateClosedStroke: '#ef4444',
      gateOpenFill: '#065f46',
      gateOpenStroke: '#10b981',
      paddleFill: '#5b21b6',
      paddleStroke: '#8b5cf6',
      drumFill: '#334155',
      drumStroke: '#d97706',
      drumGlow: 'rgba(217, 119, 6, 0.08)',
      drumLip: '#10b981',
      zoneLine: 'rgba(15, 23, 42, 0.22)',
      hudBg: 'rgba(255, 255, 255, 0.86)',
      hudBorder: 'rgba(15, 23, 42, 0.14)',
      hudText: '#0f172a',
      hudSub: '#475569',
      pillBg: 'rgba(255, 255, 255, 0.88)',
      pillText: '#0f172a'
    }
  };

  class RouletteRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.themeName = 'dark';
      this.resolutionMode = 'high';

      this.cssWidth = 800;
      this.cssHeight = 600;
      this.dpr = 1;

      this.camX = 500;
      this.camY = 300;
      this.zoomMult = 1.0;
      this.shakeIntensity = 0;

      this.confetti = [];
      this.bannerTimer = 0;
      this.winnerNames = [];
      this.zoneBannerTimer = 0;
      this.zoneBannerText = '';
      this.cameraMode = 'auto';
      this.followedMarbleId = null;
      this.leaderboardHitBoxes = [];
      this.ticker = null;
    }

    setTheme(themeName) {
      this.themeName = themeName === 'light' ? 'light' : 'dark';
    }

    setResolution(mode) {
      this.resolutionMode = mode || 'high';
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.cssWidth = Math.max(320, Math.floor(rect.width || window.innerWidth));
      this.cssHeight = Math.max(320, Math.floor(rect.height || window.innerHeight));

      const rawDpr = global.devicePixelRatio || 1;
      let targetDpr = 1;
      if (this.resolutionMode === 'default') {
        targetDpr = 1;
      } else if (this.resolutionMode === 'high') {
        const maxDim = Math.max(this.cssWidth, this.cssHeight);
        const capScale = maxDim > 0 ? 1920 / maxDim : 1.5;
        targetDpr = Math.min(rawDpr, Math.max(1, capScale));
      } else {
        targetDpr = rawDpr;
      }

      this.dpr = targetDpr;
      // Round down to even integers for H.264/MP4 encoder compatibility
      this.canvas.width = Math.max(2, Math.floor(Math.round(this.cssWidth * this.dpr) / 2) * 2);
      this.canvas.height = Math.max(2, Math.floor(Math.round(this.cssHeight * this.dpr) / 2) * 2);
    }

    resetCamera(engine) {
      this.camX = engine && engine.map ? engine.map.width / 2 : 500;
      this.camY = 340;
      this.zoomMult = 1.0;
      this.shakeIntensity = 0;
      this.confetti = [];
      this.bannerTimer = 0;
      this.winnerNames = [];
      this.zoneBannerTimer = 0;
      this.zoneBannerText = '';
      this.cameraMode = 'auto';
      this.followedMarbleId = null;
      this.leaderboardHitBoxes = [];
      this.ticker = null;
    }

    addShake(amount) {
      this.shakeIntensity = Math.min(18, Math.max(this.shakeIntensity, amount));
    }

    setCameraTarget(mode, marbleId) {
      this.cameraMode = mode || 'auto';
      this.followedMarbleId = marbleId || null;
    }

    pushCommentary(text, tone) {
      if (!text) return;
      this.ticker = {
        text,
        tone: tone || 'cyan',
        timer: 2.8,
        maxTimer: 2.8
      };
    }

    hitTestLeaderboard(cssX, cssY) {
      for (let i = 0; i < this.leaderboardHitBoxes.length; i++) {
        const b = this.leaderboardHitBoxes[i];
        if (cssX >= b.x && cssX <= b.x + b.w && cssY >= b.y && cssY <= b.y + b.h) {
          return { marbleId: b.marbleId, name: b.name };
        }
      }
      return null;
    }

    triggerZoneBanner(zone) {
      if (!zone) return;
      this.zoneBannerText = `${zone.label} · ${zone.name}`;
      this.zoneBannerTimer = 2.2;
    }

    triggerWinnerCelebration(winnerMarbles) {
      this.winnerNames = (winnerMarbles || []).map((m) => m.name);
      this.bannerTimer = 4.5;

      const palette = ['#38bdf8', '#f472b6', '#fbbf24', '#34d399', '#a78bfa', '#fb7185'];
      for (let i = 0; i < 130; i++) {
        const fromLeft = i % 2 === 0;
        this.confetti.push({
          x: fromLeft ? this.cssWidth * 0.15 : this.cssWidth * 0.85,
          y: this.cssHeight * 0.65,
          vx: (fromLeft ? 1 : -1) * (2 + Math.random() * 8) + (Math.random() - 0.5) * 4,
          vy: -(6 + Math.random() * 11),
          size: 5 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          color: palette[i % palette.length],
          life: 1.0
        });
      }
    }

    _updateParticles(dtSec) {
      if (this.shakeIntensity > 0) {
        this.shakeIntensity = Math.max(0, this.shakeIntensity - dtSec * 36);
      }
      if (this.bannerTimer > 0) {
        this.bannerTimer = Math.max(0, this.bannerTimer - dtSec);
      }
      if (this.zoneBannerTimer > 0) {
        this.zoneBannerTimer = Math.max(0, this.zoneBannerTimer - dtSec);
      }
      if (this.ticker) {
        this.ticker.timer -= dtSec;
        if (this.ticker.timer <= 0) {
          this.ticker = null;
        }
      }
      for (let i = 0; i < this.confetti.length; i++) {
        const c = this.confetti[i];
        c.vy += 18 * dtSec;
        c.vx *= 0.992;
        c.x += c.vx * dtSec * 60;
        c.y += c.vy * dtSec * 60;
        c.rot += c.vRot;
        c.life -= dtSec * 0.24;
      }
      this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < this.cssHeight + 40);
    }

    _computeBaseScale(mapWidth) {
      // Reserve subtle margin for minimap on the right
      const availW = Math.max(280, this.cssWidth - 52);
      return Math.min(availW / (mapWidth + 30), 1.08);
    }

    _updateCamera(engine, dtSec) {
      if (!engine || !engine.map) return;

      const map = engine.map;
      let targetX = map.width / 2;
      let targetY = 340;
      let targetZoom = 1.0;

      if (engine.status === 'idle') {
        targetX = map.width / 2;
        if (this.cssWidth <= 768) {
          const baseScale = this._computeBaseScale(map.width);
          targetY = Math.min(map.height - 300, 145 + (this.cssHeight * 0.30) / baseScale);
        } else {
          targetY = Math.min(map.height - 260, Math.max(280, this.cssHeight * 0.36));
        }
        targetZoom = 1.0;
      } else {
        const tracked =
          engine.getMarbleByMode(this.cameraMode, this.followedMarbleId) ||
          engine.getTrackedMarble();
        if (tracked) {
          targetX = map.width / 2 + (tracked.body.position.x - map.width / 2) * 0.25;
          targetY = tracked.body.position.y + 45;
        }
        if (engine.isInSlowMotionZone() && this.cameraMode === 'auto') {
          targetZoom = 1.42;
        } else if (engine.status === 'finished') {
          targetZoom = 1.24;
        }
      }

      const smooth = 1 - Math.exp(-dtSec * 6.5);
      this.camX += (targetX - this.camX) * smooth;
      this.camY += (targetY - this.camY) * smooth;
      this.zoomMult += (targetZoom - this.zoomMult) * (1 - Math.exp(-dtSec * 4.5));
    }

    render(engine, dtMs) {
      const dtSec = Math.min(0.05, (dtMs || 16) / 1000);
      this._updateParticles(dtSec);
      this._updateCamera(engine, dtSec);

      const ctx = this.ctx;
      const theme = THEMES[this.themeName];
      const W = this.cssWidth;
      const H = this.cssHeight;

      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // 1. Background gradient
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, theme.bgTop);
      grad.addColorStop(1, theme.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      if (!engine || !engine.map) {
        ctx.restore();
        return;
      }

      const map = engine.map;
      const baseScale = this._computeBaseScale(map.width);
      const scale = baseScale * this.zoomMult;

      // Clamp camY slightly so we don't drift endlessly into empty void
      const halfViewH = H / (2 * scale);
      const minCamY = Math.min(260, halfViewH - 40);
      const maxCamY = map.height + 80 - halfViewH * 0.55;
      const clampedCamY = Math.max(minCamY, Math.min(maxCamY, this.camY));
      const viewMinY = clampedCamY - halfViewH - 340;
      const viewMaxY = clampedCamY + halfViewH + 340;

      const shakeX = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
      const shakeY = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;

      // World transform
      ctx.save();
      ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
      ctx.scale(scale, scale);
      ctx.translate(-this.camX, -clampedCamY);

      this._drawWorldBackground(ctx, map, theme, viewMinY, viewMaxY);
      this._drawZoneMarkers(ctx, map, theme, viewMinY, viewMaxY);
      this._drawFinishLine(ctx, map, theme);
      this._drawWindZones(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawBoostPads(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawPortals(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawStaticShapes(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawBreakables(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawConveyors(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawOscillators(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawGates(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawSeesaws(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawSpinners(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawPaddleWheels(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawDrums(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawBumpers(ctx, engine, theme, viewMinY, viewMaxY);
      this._drawShockwavesAndSparks(ctx, engine, viewMinY, viewMaxY);
      this._drawMarbles(ctx, engine, theme, viewMinY, viewMaxY);

      ctx.restore();

      // 2. Screen-space HUD (Minimap, Live Leaderboard, SlowMo badge, Zone Banner, Ticker, Confetti, Winner Banner)
      this._drawSlowMoOverlay(ctx, engine, W, H);
      this._drawMinimap(ctx, engine, theme, W, H, clampedCamY, scale);
      this._drawLeaderboard(ctx, engine, theme, W);
      this._drawZoneBanner(ctx, engine, W);
      this._drawCommentaryTicker(ctx, W, H);
      this._drawConfetti(ctx);
      this._drawWinnerBanner(ctx, W, H);

      ctx.restore();
    }

    _drawWorldBackground(ctx, map, theme, viewMinY, viewMaxY) {
      // Track corridor surface
      ctx.fillStyle = theme.trackBg;
      ctx.fillRect(0, -160, map.width, map.height + 360);

      // Subtle grid lines (culled vertically)
      const yStart = Math.max(0, Math.floor(viewMinY / 100) * 100);
      const yEnd = Math.min(map.height, Math.ceil(viewMaxY / 100) * 100);
      ctx.strokeStyle = theme.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= map.width; x += 100) {
        ctx.moveTo(x, Math.max(-140, yStart - 100));
        ctx.lineTo(x, Math.min(map.height + 160, yEnd + 100));
      }
      for (let y = yStart; y <= yEnd; y += 100) {
        ctx.moveTo(0, y);
        ctx.lineTo(map.width, y);
      }
      ctx.stroke();

      // Side containment rails
      ctx.strokeStyle = theme.rectStroke;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -140);
      ctx.lineTo(0, map.height + 160);
      ctx.moveTo(map.width, -140);
      ctx.lineTo(map.width, map.height + 160);
      ctx.stroke();

      // Spawn zone outline
      if (viewMinY <= 300) {
        const sa = map.spawnArea;
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.strokeRect(sa.x, sa.y - 24, sa.w, sa.h + 24);
        ctx.restore();
      }
    }

    _drawZoneMarkers(ctx, map, theme, viewMinY, viewMaxY) {
      if (!map.zones || map.zones.length === 0) return;
      ctx.save();
      for (let i = 1; i < map.zones.length; i++) {
        const z = map.zones[i];
        if (z.y < viewMinY || z.y > viewMaxY) continue;

        ctx.strokeStyle = theme.zoneLine;
        ctx.setLineDash([12, 10]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, z.y);
        ctx.lineTo(map.width, z.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const text = `${z.label} · ${z.name}`;
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(text).width;
        ctx.fillStyle = theme.hudBg;
        ctx.strokeStyle = theme.hudBorder;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(14, z.y - 28, tw + 20, 24, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = map.accentColor || '#38bdf8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 24, z.y - 16);
      }
      ctx.restore();
    }

    _drawFinishLine(ctx, map, theme) {
      const y = map.finishY;
      const sq = 25;
      const cols = Math.ceil(map.width / sq);

      ctx.save();
      // Glow strip above finish
      const g = ctx.createLinearGradient(0, y - 40, 0, y + 36);
      g.addColorStop(0, 'rgba(251, 191, 36, 0)');
      g.addColorStop(0.6, 'rgba(251, 191, 36, 0.22)');
      g.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 40, map.width, 76);

      // Checkered ribbon (2 rows)
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < cols; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#0f172a';
          ctx.fillRect(col * sq, y + row * 12, sq, 12);
        }
      }

      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH LINE', map.width / 2, y - 12);
      ctx.restore();
    }

    _drawWindZones(ctx, engine, theme, viewMinY, viewMaxY) {
      const t = performance.now() / 1000;
      for (let i = 0; i < engine.winds.length; i++) {
        const w = engine.winds[i];
        const d = w.def;
        if (d.y + d.h / 2 < viewMinY || d.y - d.h / 2 > viewMaxY) continue;

        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.fillStyle = theme.windBg;
        ctx.strokeStyle = theme.windStroke;
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, 18);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated rising wind streaks
        const cols = Math.max(3, Math.floor(d.w / 68));
        ctx.strokeStyle = theme.windStroke;
        ctx.lineWidth = 2.2;
        for (let c = 0; c < cols; c++) {
          const lx = -d.w / 2 + ((c + 0.5) * d.w) / cols;
          const phase = ((t * 1.4 + c * 0.27) % 1);
          const ly = d.h / 2 - phase * d.h;
          const len = Math.min(44, ly + d.h / 2);
          if (len > 8) {
            ctx.beginPath();
            ctx.moveTo(lx + Math.sin(t * 5 + c) * 5, ly);
            ctx.lineTo(lx - Math.sin(t * 5 + c) * 5, ly - len);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    _drawBoostPads(ctx, engine, theme, viewMinY, viewMaxY) {
      const t = performance.now() / 1000;
      for (let i = 0; i < engine.boosts.length; i++) {
        const b = engine.boosts[i];
        const d = b.def;
        if (d.y + d.h < viewMinY || d.y - d.h > viewMaxY) continue;
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle || 0);

        ctx.fillStyle = theme.boostBg;
        ctx.strokeStyle = theme.boostArrow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, 12);
        ctx.fill();
        ctx.stroke();

        // Animated downward chevrons
        const phase = (t * 2.5) % 1;
        ctx.strokeStyle = theme.boostArrow;
        ctx.lineWidth = 3;
        for (let k = -1; k <= 1; k++) {
          const cy = ((k + phase) * 26) % (d.h * 0.72) - d.h * 0.25;
          ctx.beginPath();
          ctx.moveTo(-18, cy - 8);
          ctx.lineTo(0, cy + 8);
          ctx.lineTo(18, cy - 8);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawPortals(ctx, engine, theme, viewMinY, viewMaxY) {
      const t = performance.now() / 1000;
      for (let i = 0; i < engine.portals.length; i++) {
        const p = engine.portals[i];
        const d = p.def;
        const r = d.r || 26;
        const inViewEntry = d.y + r + 30 >= viewMinY && d.y - r - 30 <= viewMaxY;
        const inViewDest = d.destY + r + 30 >= viewMinY && d.destY - r - 30 <= viewMaxY;
        if (!inViewEntry && !inViewDest) continue;

        const baseColor = d.isTrap ? '#e879f9' : '#22d3ee';
        const glowRgba = d.isTrap ? 'rgba(232, 121, 249, 0.22)' : 'rgba(34, 211, 238, 0.22)';

        // Destination landing ring
        if (inViewDest) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(d.destX, d.destY, r * 0.72, 0, Math.PI * 2);
          ctx.strokeStyle = baseColor;
          ctx.globalAlpha = 0.45 + p.flash * 0.4;
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }

        if (!inViewEntry) continue;

        // Entry swirling portal
        ctx.save();
        ctx.translate(d.x, d.y);

        // Outer aura
        ctx.beginPath();
        ctx.arc(0, 0, r + 6 + p.flash * 10, 0, Math.PI * 2);
        ctx.fillStyle = glowRgba;
        ctx.fill();

        // Rotating outer dashed ring
        ctx.save();
        ctx.rotate(t * (d.isTrap ? -2.6 : 2.6));
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.stroke();
        ctx.restore();

        // Counter-rotating inner ring
        ctx.save();
        ctx.rotate(-t * 3.4);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.restore();

        // Label
        ctx.fillStyle = baseColor;
        ctx.font = '800 10px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.isTrap ? 'TRAP' : 'WARP', 0, -r - 8);
        ctx.restore();
      }
    }

    _drawStaticShapes(ctx, engine, theme, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.staticShapes.length; i++) {
        const item = engine.staticShapes[i];
        const d = item.def;
        const margin = item.kind === 'rect' ? Math.max(d.w, d.h) : d.r;
        if (d.y + margin < viewMinY || d.y - margin > viewMaxY) continue;

        if (item.kind === 'rect') {
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.angle || 0);
          ctx.fillStyle = theme.rectFill;
          ctx.strokeStyle = theme.rectStroke;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, 6);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (item.kind === 'peg') {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fillStyle = theme.pegFill;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = theme.pegStroke;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(d.x - d.r * 0.28, d.y - d.r * 0.28, d.r * 0.28, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fill();
        }
      }
    }

    _drawBreakables(ctx, engine, theme, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.breakables.length; i++) {
        const rec = engine.breakables[i];
        if (rec.broken) continue;
        const d = rec.def;
        const margin = Math.max(d.w, d.h || 22);
        if (d.y + margin < viewMinY || d.y - margin > viewMaxY) continue;

        const h = d.h || 22;
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle || 0);

        // Translucent crystal block
        ctx.fillStyle = rec.hitFlash > 0.2 ? 'rgba(255, 255, 255, 0.72)' : 'rgba(125, 211, 252, 0.34)';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-d.w / 2, -h / 2, d.w, h, 5);
        ctx.fill();
        ctx.stroke();

        // Top specular glint
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fillRect(-d.w / 2 + 6, -h / 2 + 3, d.w - 12, 3);

        // Fracture cracks when damaged
        if (rec.hp < rec.maxHp) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-d.w * 0.18, -h / 2);
          ctx.lineTo(-d.w * 0.05, 0);
          ctx.lineTo(-d.w * 0.22, h / 2);
          ctx.moveTo(-d.w * 0.05, 0);
          ctx.lineTo(d.w * 0.12, h * 0.25);
          if (rec.hp <= 1) {
            ctx.moveTo(d.w * 0.2, -h / 2);
            ctx.lineTo(d.w * 0.08, 0);
            ctx.lineTo(d.w * 0.26, h / 2);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawConveyors(ctx, engine, theme, viewMinY, viewMaxY) {
      const t = performance.now() / 1000;
      for (let i = 0; i < engine.conveyors.length; i++) {
        const c = engine.conveyors[i];
        const d = c.def;
        if (d.y + d.w * 0.5 < viewMinY || d.y - d.w * 0.5 > viewMaxY) continue;

        const h = d.h || 22;
        const dirSign = Math.sign(d.speed || 1) || 1;
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle || 0);

        ctx.fillStyle = theme.conveyorFill;
        ctx.strokeStyle = theme.conveyorStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-d.w / 2, -h / 2, d.w, h, h / 2);
        ctx.fill();
        ctx.stroke();

        // Moving belt chevrons
        const spacing = 34;
        const offset = ((t * Math.abs(d.speed || 2.5) * 28) % spacing) * dirSign;
        ctx.strokeStyle = theme.conveyorBelt;
        ctx.lineWidth = 2.4;
        for (let bx = -d.w / 2 + 24; bx <= d.w / 2 - 24; bx += spacing) {
          let px = bx + offset;
          if (px > d.w / 2 - 18) px -= d.w - 36;
          if (px < -d.w / 2 + 18) px += d.w - 36;
          ctx.beginPath();
          ctx.moveTo(px - 6 * dirSign, -5);
          ctx.lineTo(px + 5 * dirSign, 0);
          ctx.lineTo(px - 6 * dirSign, 5);
          ctx.stroke();
        }

        // End rollers
        const rollerR = h * 0.34;
        ctx.fillStyle = theme.conveyorStroke;
        ctx.beginPath();
        ctx.arc(-d.w / 2 + h / 2, 0, rollerR, 0, Math.PI * 2);
        ctx.arc(d.w / 2 - h / 2, 0, rollerR, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawOscillators(ctx, engine, theme, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.oscillators.length; i++) {
        const osc = engine.oscillators[i];
        const pos = osc.body.position;
        const d = osc.def;
        if (pos.y + 80 < viewMinY || pos.y - 80 > viewMaxY) continue;

        // Faint rail line showing oscillation travel
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.2)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(osc.baseX - d.rangeX, osc.baseY);
        ctx.lineTo(osc.baseX + d.rangeX, osc.baseY);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(d.angle || 0);
        ctx.fillStyle = theme.oscFill;
        ctx.strokeStyle = theme.oscStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawGates(ctx, engine, theme, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.gates.length; i++) {
        const g = engine.gates[i];
        const d = g.def;
        if (d.y + 60 < viewMinY || d.y - 60 > viewMaxY) continue;

        const doorH = d.h || 22;
        const fill = g.isOpen ? theme.gateOpenFill : theme.gateClosedFill;
        const stroke = g.isOpen ? theme.gateOpenStroke : theme.gateClosedStroke;

        // Center seam guide when closed
        if (!g.isOpen) {
          ctx.save();
          ctx.strokeStyle = stroke;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - 20);
          ctx.lineTo(d.x, d.y + 20);
          ctx.stroke();
          ctx.restore();
        }

        const doors = [g.leftDoor, g.rightDoor];
        for (let k = 0; k < doors.length; k++) {
          const pos = doors[k].position;
          ctx.save();
          ctx.translate(pos.x, pos.y);
          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-g.doorW / 2, -doorH / 2, g.doorW, doorH, 6);
          ctx.fill();
          ctx.stroke();

          // Status light stripe
          ctx.fillStyle = stroke;
          ctx.fillRect(-g.doorW / 2 + 10, -2, g.doorW - 20, 4);
          ctx.restore();
        }
      }
    }

    _drawSeesaws(ctx, engine, theme, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.seesaws.length; i++) {
        const s = engine.seesaws[i];
        const d = s.def;
        if (d.y + d.w * 0.5 < viewMinY || d.y - d.w * 0.5 > viewMaxY) continue;

        const pos = s.body.position;
        const h = d.h || 18;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(s.body.angle);

        ctx.fillStyle = theme.seesawFill;
        ctx.strokeStyle = theme.seesawStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-d.w / 2, -h / 2, d.w, h, 8);
        ctx.fill();
        ctx.stroke();

        // Center pivot axle bolt
        ctx.beginPath();
        ctx.arc(0, 0, h * 0.52, 0, Math.PI * 2);
        ctx.fillStyle = theme.seesawStroke;
        ctx.fill();
        ctx.restore();
      }
    }

    _drawSpinners(ctx, engine, theme, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.spinners.length; i++) {
        const sp = engine.spinners[i];
        const d = sp.def;
        if (d.y + d.w * 0.6 < viewMinY || d.y - d.w * 0.6 > viewMaxY) continue;
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(sp.angle);

        ctx.fillStyle = theme.spinnerFill;
        ctx.strokeStyle = theme.spinnerStroke;
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, 8);
        ctx.fill();
        ctx.stroke();

        if (d.arms === 2) {
          ctx.beginPath();
          ctx.roundRect(-d.h / 2, -d.w / 2, d.h, d.w, 8);
          ctx.fill();
          ctx.stroke();
        }

        // Center hub bolt
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(8, d.h * 0.58), 0, Math.PI * 2);
        ctx.fillStyle = theme.spinnerStroke;
        ctx.fill();
        ctx.restore();
      }
    }

    _drawPaddleWheels(ctx, engine, theme, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.paddleWheels.length; i++) {
        const pw = engine.paddleWheels[i];
        const d = pw.def;
        const r = d.radius || 110;
        if (d.y + r + 20 < viewMinY || d.y - r - 20 > viewMaxY) continue;

        const blades = d.blades || 6;
        const barCount = Math.max(2, Math.floor(blades / 2));

        ctx.save();
        ctx.translate(d.x, d.y);

        // Faint outer motion ring
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.2)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.rotate(pw.angle);
        ctx.fillStyle = theme.paddleFill;
        ctx.strokeStyle = theme.paddleStroke;
        ctx.lineWidth = 2.2;

        for (let b = 0; b < barCount; b++) {
          ctx.save();
          ctx.rotate((b * Math.PI) / barCount);
          ctx.beginPath();
          ctx.roundRect(-r * 0.96, -7, r * 1.92, 14, 6);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Hub circle
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = theme.paddleFill;
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
        ctx.fillStyle = theme.paddleStroke;
        ctx.fill();
        ctx.restore();
      }
    }

    _drawDrums(ctx, engine, theme, viewMinY, viewMaxY) {
      if (!engine.drums || engine.drums.length === 0) return;
      for (let i = 0; i < engine.drums.length; i++) {
        const dm = engine.drums[i];
        const d = dm.def;
        const r = dm.radius;
        if (d.y + r + 30 < viewMinY || d.y - r - 30 > viewMaxY) continue;

        const step = (Math.PI * 2) / dm.segments;
        const openingArc = dm.openingSegments * step;
        const thick = dm.thickness;
        const cw = (d.speed !== undefined ? d.speed : 0.022) >= 0;

        ctx.save();
        ctx.translate(d.x, d.y);

        // Interior circular backdrop glow
        ctx.beginPath();
        ctx.arc(0, 0, r - thick * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = theme.drumGlow;
        ctx.fill();

        // Subtle center directional rotation arrow
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0.3, Math.PI * 1.45);
        ctx.stroke();
        const tipA = cw ? Math.PI * 1.45 : 0.3;
        const ax = Math.cos(tipA) * r * 0.34;
        const ay = Math.sin(tipA) * r * 0.34;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.beginPath();
        ctx.arc(ax, ay, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Rotate with drum body
        ctx.rotate(dm.angle);

        // Draw 2 solid curved wall arcs (matching exact openings)
        const arcs = [
          [openingArc, Math.PI],
          [Math.PI + openingArc, Math.PI * 2]
        ];
        for (let a = 0; a < arcs.length; a++) {
          const [startA, endA] = arcs[a];
          // Outer outline
          ctx.beginPath();
          ctx.arc(0, 0, r, startA, endA);
          ctx.strokeStyle = theme.drumStroke;
          ctx.lineWidth = thick + 4;
          ctx.lineCap = 'butt';
          ctx.stroke();

          // Inner body fill
          ctx.beginPath();
          ctx.arc(0, 0, r, startA, endA);
          ctx.strokeStyle = theme.drumFill;
          ctx.lineWidth = thick - 1;
          ctx.stroke();
        }

        // Bright exit lip markers on the 4 opening edges
        const lipAngles = [openingArc, Math.PI, Math.PI + openingArc, 0];
        ctx.fillStyle = theme.drumLip;
        for (let l = 0; l < lipAngles.length; l++) {
          const la = lipAngles[l];
          ctx.save();
          ctx.rotate(la);
          ctx.beginPath();
          ctx.roundRect(r - thick * 0.58, -4.5, thick * 1.16, 9, 4);
          ctx.fill();
          ctx.restore();
        }

        // Inner agitator vanes
        if (dm.vaneAngles && dm.vaneAngles.length > 0) {
          const vaneLen = 20;
          const rVane = r - thick * 0.5 - vaneLen * 0.45;
          ctx.fillStyle = theme.drumStroke;
          ctx.strokeStyle = theme.drumFill;
          ctx.lineWidth = 1.5;
          for (let v = 0; v < dm.vaneAngles.length; v++) {
            ctx.save();
            ctx.rotate(dm.vaneAngles[v]);
            ctx.beginPath();
            ctx.roundRect(rVane - vaneLen / 2, -5.5, vaneLen, 11, 4);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        ctx.restore();
      }
    }

    _drawBumpers(ctx, engine, theme, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.bumpers.length; i++) {
        const bp = engine.bumpers[i];
        const d = bp.def;
        if (d.y + d.r + 20 < viewMinY || d.y - d.r - 20 > viewMaxY) continue;
        const flash = bp.hitFlash;

        ctx.save();
        if (flash > 0) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r + 14 * (1 - flash * 0.3), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 114, 182, ${flash * 0.85})`;
          ctx.lineWidth = 4;
          ctx.stroke();
        }

        const scaleR = d.r * (1 + flash * 0.14);
        ctx.beginPath();
        ctx.arc(d.x, d.y, scaleR, 0, Math.PI * 2);
        ctx.fillStyle = flash > 0.2 ? '#f472b6' : theme.bumperFill;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = theme.bumperStroke;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(d.x, d.y, scaleR * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fill();
        ctx.restore();
      }
    }

    _drawShockwavesAndSparks(ctx, engine, viewMinY, viewMaxY) {
      for (let i = 0; i < engine.effects.shockwaves.length; i++) {
        const sw = engine.effects.shockwaves[i];
        if (sw.y + sw.radius < viewMinY || sw.y - sw.radius > viewMaxY) continue;
        const curR = sw.radius * sw.progress;
        const alpha = Math.max(0, 1 - sw.progress);
        ctx.save();
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, curR, 0, Math.PI * 2);
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 4 * (1 - sw.progress * 0.6);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < engine.effects.sparks.length; i++) {
        const sp = engine.effects.sparks[i];
        if (sp.y < viewMinY || sp.y > viewMaxY) continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawMarbles(ctx, engine, theme, viewMinY, viewMaxY) {
      const tracked =
        engine.getMarbleByMode(this.cameraMode, this.followedMarbleId) ||
        engine.getTrackedMarble();
      const isPinned = this.cameraMode === 'follow' && tracked && tracked.id === this.followedMarbleId;
      const showLabels = engine.marbles.length <= 160;
      const scale = this._computeBaseScale(engine.map.width) * this.zoomMult;
      const fontSize = Math.min(26, Math.max(11, Math.round(10.5 / Math.max(0.36, scale))));
      const pillPadX = Math.round(fontSize * 0.9);
      const pillH = fontSize + 6;

      for (let i = 0; i < engine.marbles.length; i++) {
        const m = engine.marbles[i];
        if (m.removed) continue;

        const pos = m.body.position;
        if (pos.y + 60 < viewMinY || pos.y - 60 > viewMaxY) continue;
        const r = m.radius;

        // Motion trail
        if (engine.status === 'running' && m.trail.length > 1) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(m.trail[0].x, m.trail[0].y);
          for (let t = 1; t < m.trail.length; t++) {
            ctx.lineTo(m.trail[t].x, m.trail[t].y);
          }
          ctx.strokeStyle = m.color;
          ctx.globalAlpha = 0.25;
          ctx.lineWidth = r * 0.9;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }

        // Tracked contender highlight ring
        if (tracked === m && engine.status === 'running') {
          ctx.save();
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r + 5, 0, Math.PI * 2);
          ctx.strokeStyle = isPinned ? '#22d3ee' : '#fbbf24';
          ctx.lineWidth = isPinned ? 3 : 2.5;
          ctx.stroke();
          ctx.restore();
        }

        // Skill flash aura
        if (m.skillFlash > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r + 7 * m.skillFlash, 0, Math.PI * 2);
          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = m.skillFlash;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }

        // Marble body
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.stroke();

        // Glossy specular highlight
        ctx.beginPath();
        ctx.arc(pos.x - r * 0.32, pos.y - r * 0.32, r * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fill();

        // Name pill above marble (always show for tracked/winner, or when <= 160 marbles)
        if (showLabels || tracked === m) {
          ctx.save();
          ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
          const rawName = m.name.length > 9 ? m.name.slice(0, 8) + '…' : m.name;
          const label = isPinned && tracked === m ? `🎯 ${rawName}` : rawName;
          const tw = ctx.measureText(label).width;
          const pw = tw + pillPadX;
          const ph = pillH;
          const px = pos.x - pw / 2;
          const py = pos.y - r - ph - 4;

          ctx.fillStyle = theme.pillBg;
          ctx.beginPath();
          ctx.roundRect(px, py, pw, ph, 5);
          ctx.fill();

          ctx.fillStyle =
            tracked === m && engine.status === 'running'
              ? isPinned
                ? '#22d3ee'
                : '#fbbf24'
              : theme.pillText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, pos.x, py + ph / 2 + 0.5);
          ctx.restore();
        }
      }
    }

    _drawSlowMoOverlay(ctx, engine, W, H) {
      if (engine.currentTimeScale >= 0.75 || engine.status !== 'running') return;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);

      ctx.fillStyle = 'rgba(251, 191, 36, 0.92)';
      ctx.font = '700 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH SLOW MOTION', W / 2, 26);
      ctx.restore();
    }

    _drawMinimap(ctx, engine, theme, W, H, camY, scale) {
      const map = engine.map;
      const barW = 14;
      const barH = Math.min(340, H - 150);
      if (barH < 100) return;
      const barX = W - 24;
      const barY = Math.max(70, (H - barH) / 2);

      ctx.save();
      // Backdrop
      ctx.fillStyle = theme.hudBg;
      ctx.strokeStyle = theme.hudBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(barX - 4, barY - 8, barW + 8, barH + 16, 10);
      ctx.fill();
      ctx.stroke();

      // Track bar
      ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fillRect(barX, barY, barW, barH);

      // Zone tick marks on minimap
      if (map.zones && map.zones.length > 1) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
        for (let z = 1; z < map.zones.length; z++) {
          const zRatio = Math.max(0, Math.min(1, map.zones[z].y / map.height));
          ctx.fillRect(barX - 2, barY + zRatio * barH, barW + 4, 1.5);
        }
      }

      // Finish line marker
      const finishRatio = Math.max(0, Math.min(1, map.finishY / map.height));
      const finPy = barY + finishRatio * barH;
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(barX - 2, finPy - 1, barW + 4, 2.5);

      // Camera viewport indicator
      const viewWorldH = H / scale;
      const viewTop = Math.max(0, Math.min(1, (camY - viewWorldH / 2) / map.height));
      const viewBot = Math.max(0, Math.min(1, (camY + viewWorldH / 2) / map.height));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(barX - 2, barY + viewTop * barH, barW + 4, Math.max(8, (viewBot - viewTop) * barH));

      // Marble dots
      const tracked =
        engine.getMarbleByMode(this.cameraMode, this.followedMarbleId) ||
        engine.getTrackedMarble();
      for (let i = 0; i < engine.marbles.length; i++) {
        const m = engine.marbles[i];
        const ratio = Math.max(0, Math.min(1, m.body.position.y / map.height));
        const mx = barX + (m.body.position.x / map.width) * barW;
        const my = barY + ratio * barH;

        ctx.beginPath();
        ctx.arc(mx, my, tracked === m ? 3.5 : 2, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.fill();

        if (tracked === m) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawLeaderboard(ctx, engine, theme, W) {
      this.leaderboardHitBoxes = [];
      if (engine.marbles.length === 0) return;
      if (W < 520 && engine.status === 'idle') return;

      const standings = engine.getFullStandings();
      const maxRows = W < 640 ? 5 : 8;
      const shown = standings.slice(0, maxRows);

      const boxW = W < 640 ? 164 : 210;
      const rowH = 21;
      const boxH = 34 + shown.length * rowH + 6;
      const boxX = W - boxW - 38;
      const boxY = W <= 640 && engine.status !== 'idle' ? (W < 360 ? 104 : 62) : 14;

      ctx.save();
      ctx.fillStyle = theme.hudBg;
      ctx.strokeStyle = theme.hudBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = theme.hudText;
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`실시간 순위 (${engine.finishedMarbles.length}/${engine.marbles.length})`, boxX + 10, boxY + 20);

      if (engine.status === 'running' && W >= 640) {
        ctx.textAlign = 'right';
        ctx.fillStyle = theme.hudSub;
        ctx.font = '600 10px system-ui, -apple-system, sans-serif';
        ctx.fillText('클릭 추적', boxX + boxW - 10, boxY + 19);
        ctx.textAlign = 'left';
      }

      for (let i = 0; i < shown.length; i++) {
        const m = shown[i];
        const ry = boxY + 38 + i * rowH;
        const rowTop = ry - 14;
        const isPinnedRow = this.cameraMode === 'follow' && this.followedMarbleId === m.id;

        this.leaderboardHitBoxes.push({
          x: boxX + 4,
          y: rowTop,
          w: boxW - 8,
          h: rowH,
          marbleId: m.id,
          name: m.name
        });

        if (isPinnedRow) {
          ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(boxX + 5, rowTop + 1, boxW - 10, rowH - 2, 6);
          ctx.fill();
          ctx.stroke();
        }

        ctx.fillStyle = i === 0 ? '#fbbf24' : theme.hudSub;
        ctx.font = '700 11px system-ui, -apple-system, sans-serif';
        ctx.fillText(`${i + 1}`, boxX + 10, ry);

        ctx.beginPath();
        ctx.arc(boxX + 32, ry - 4, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.fill();

        ctx.fillStyle = isPinnedRow ? '#22d3ee' : theme.hudText;
        ctx.font = isPinnedRow ? '700 11.5px system-ui, -apple-system, sans-serif' : '500 11.5px system-ui, -apple-system, sans-serif';
        const maxChars = W < 640 ? 7 : 10;
        const rawName = m.name.length > maxChars ? m.name.slice(0, maxChars - 1) + '…' : m.name;
        const label = isPinnedRow ? `🎯 ${rawName}` : rawName;
        ctx.fillText(label, boxX + 42, ry);

        ctx.textAlign = 'right';
        ctx.fillStyle = m.finished ? '#34d399' : theme.hudSub;
        ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
        const pct = m.finished
          ? '완주'
          : `${Math.max(0, Math.min(99, Math.round((m.body.position.y / engine.map.finishY) * 100)))}%`;
        ctx.fillText(pct, boxX + boxW - 10, ry);
        ctx.textAlign = 'left';
      }

      ctx.restore();
    }

    _drawConfetti(ctx) {
      for (let i = 0; i < this.confetti.length; i++) {
        const c = this.confetti[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 1.4));
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size * 0.55);
        ctx.restore();
      }
    }

    _drawZoneBanner(ctx, engine, W) {
      if (this.zoneBannerTimer <= 0 || !this.zoneBannerText || engine.status !== 'running') return;
      const alpha = Math.min(1, this.zoneBannerTimer * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 13px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(this.zoneBannerText).width;
      const bw = Math.min(W - 40, tw + 34);
      const bh = 32;
      const bx = (W - bw) / 2;
      const by = W <= 640 ? 216 : 58;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = engine.map.accentColor || '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.zoneBannerText, W / 2, by + bh / 2);
      ctx.restore();
    }

    _drawCommentaryTicker(ctx, W, H) {
      if (!this.ticker || this.ticker.timer <= 0) return;

      const t = this.ticker;
      const elapsed = t.maxTimer - t.timer;
      const fadeIn = Math.min(1, elapsed / 0.16);
      const fadeOut = Math.min(1, t.timer / 0.35);
      const alpha = Math.min(fadeIn, fadeOut);
      const slideOffset = (1 - fadeIn) * 10;

      const toneColors = {
        gold: '#fbbf24',
        cyan: '#22d3ee',
        emerald: '#34d399',
        pink: '#e879f9',
        amber: '#f59e0b'
      };
      const accent = toneColors[t.tone] || '#22d3ee';

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 13.5px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(t.text).width;
      const bw = Math.min(W - 44, tw + 40);
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = H - bh - (W <= 640 ? 28 : 20) + slideOffset;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 999);
      ctx.fill();
      ctx.stroke();

      // Left accent dot
      ctx.beginPath();
      ctx.arc(bx + 16, by + bh / 2, 4, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.text, W / 2 + 5, by + bh / 2 + 0.5);
      ctx.restore();
    }

    _drawWinnerBanner(ctx, W, H) {
      if (this.bannerTimer <= 0 || this.winnerNames.length === 0) return;

      const alpha = Math.min(1, this.bannerTimer * 1.5);
      const title = this.winnerNames.length > 1
        ? `당첨: ${this.winnerNames.slice(0, 3).join(', ')}${this.winnerNames.length > 3 ? ` 외 ${this.winnerNames.length - 3}명` : ''}`
        : `당첨: ${this.winnerNames[0]}`;

      ctx.save();
      ctx.globalAlpha = alpha;
      const bw = Math.min(W - 40, 440);
      const bh = 64;
      const bx = (W - bw) / 2;
      const by = H * 0.16;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  NS.Renderer = {
    RouletteRenderer
  };
})(window);
