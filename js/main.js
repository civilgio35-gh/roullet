(function (global) {
  'use strict';

  const NS = (global.PinballRoulette = global.PinballRoulette || {});

  function init() {
    const Utils = NS.Utils;
    const Audio = NS.Audio;
    const Recorder = NS.Recorder;
    const Maps = NS.Maps;
    const EngineClass = NS.Engine.RouletteEngine;
    const RendererClass = NS.Renderer.RouletteRenderer;

    // DOM Elements
    const canvas = document.getElementById('gameCanvas');
    const controlPanel = document.getElementById('controlPanel');
    const btnExpandPanel = document.getElementById('btnExpandPanel');
    const btnCollapsePanel = document.getElementById('btnCollapsePanel');
    const btnTheme = document.getElementById('btnTheme');

    const participantsInput = document.getElementById('participantsInput');
    const participantStats = document.getElementById('participantStats');
    const truncationWarn = document.getElementById('truncationWarn');
    const btnShuffle = document.getElementById('btnShuffle');
    const btnClear = document.getElementById('btnClear');
    const presetSelect = document.getElementById('presetSelect');

    const mapSelect = document.getElementById('mapSelect');
    const mapSubtitle = document.getElementById('mapSubtitle');
    const winnerModeSelect = document.getElementById('winnerModeSelect');
    const targetRankGroup = document.getElementById('targetRankGroup');
    const targetRankInput = document.getElementById('targetRankInput');

    const chkSkills = document.getElementById('chkSkills');
    const chkSound = document.getElementById('chkSound');
    const chkRecord = document.getElementById('chkRecord');
    const recordToggleLabel = document.getElementById('recordToggleLabel');
    const resolutionSelect = document.getElementById('resolutionSelect');
    const btnStart = document.getElementById('btnStart');

    const raceControls = document.getElementById('raceControls');
    const recBadge = document.getElementById('recBadge');
    const recTimer = document.getElementById('recTimer');
    const btnFastForward = document.getElementById('btnFastForward');
    const btnCameraMode = document.getElementById('btnCameraMode');
    const btnPause = document.getElementById('btnPause');
    const btnResetRace = document.getElementById('btnResetRace');

    const resultModal = document.getElementById('resultModal');
    const modalModeLabel = document.getElementById('modalModeLabel');
    const winnerHighlight = document.getElementById('winnerHighlight');
    const standingsList = document.getElementById('standingsList');
    const btnExcludeReroll = document.getElementById('btnExcludeReroll');
    const btnRerollSame = document.getElementById('btnRerollSame');
    const btnCopyResult = document.getElementById('btnCopyResult');
    const btnDownloadVideo = document.getElementById('btnDownloadVideo');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const toastEl = document.getElementById('toast');

    // Load saved state
    const settings = Utils.Storage.load();
    let parsedData = { entries: [], marbles: [], totalEntries: 0, totalMarbles: 0, truncated: false };
    let fastForwardPinned = false;
    let fastForwardHold = false;
    let cameraMode = 'auto'; // 'auto' | 'leader' | 'last' | 'follow'
    let followedMarbleId = null;
    let followedMarbleName = '';
    let lastWinners = [];
    let lastStandings = [];
    let recordStopTimer = null;
    let toastTimer = null;

    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toastEl.classList.add('hidden');
      }, 2400);
    }

    // Initialize Renderer & Engine
    const renderer = new RendererClass(canvas);
    const engine = new EngineClass({
      onHit(intensity) {
        Audio.playHit(intensity);
      },
      onBumperHit() {
        Audio.playBumper();
      },
      onSkill() {
        Audio.playSkill();
        renderer.addShake(7);
      },
      onFinishCross() {
        Audio.playFinish();
      },
      onZoneEnter(zone) {
        Audio.playZone();
        renderer.triggerZoneBanner(zone);
      },
      onPortal(marble, portal) {
        Audio.playPortal(portal.def.isTrap);
      },
      onBreakableShatter() {
        Audio.playShatter();
        renderer.addShake(5);
      },
      onCommentary(text, tone) {
        renderer.pushCommentary(text, tone);
      },
      onWinner(winners, standings) {
        handleWinner(winners, standings);
      }
    });

    // Populate Map options
    const mapList = Maps.listMaps();
    mapList.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.name;
      mapSelect.appendChild(opt);
    });

    // Apply initial settings to UI
    participantsInput.value = settings.participantsText;
    mapSelect.value = mapList.some((m) => m.id === settings.mapId) ? settings.mapId : 'wheel';
    winnerModeSelect.value = settings.winnerMode || 'first';
    targetRankInput.value = String(settings.targetRank || 2);
    chkSkills.checked = settings.skillsEnabled !== false;
    chkSound.checked = settings.soundEnabled !== false;
    chkRecord.checked = Boolean(settings.recordEnabled) && Recorder.isSupported();
    resolutionSelect.value = settings.resolution || 'high';

    if (!Recorder.isSupported()) {
      chkRecord.checked = false;
      chkRecord.disabled = true;
      recordToggleLabel.title = '이 브라우저는 Canvas 영상 녹화를 지원하지 않습니다.';
    }

    function applyTheme(themeName) {
      const t = themeName === 'light' ? 'light' : 'dark';
      settings.theme = t;
      document.documentElement.setAttribute('data-theme', t);
      btnTheme.textContent = t === 'dark' ? '🌙' : '☀️';
      renderer.setTheme(t);
    }

    function saveSettings() {
      settings.participantsText = participantsInput.value;
      settings.mapId = mapSelect.value;
      settings.winnerMode = winnerModeSelect.value;
      settings.targetRank = Math.max(1, parseInt(targetRankInput.value, 10) || 1);
      settings.skillsEnabled = chkSkills.checked;
      settings.soundEnabled = chkSound.checked;
      settings.recordEnabled = chkRecord.checked;
      settings.resolution = resolutionSelect.value;
      Utils.Storage.save(settings);
    }

    function updateRankVisibility() {
      const mode = winnerModeSelect.value;
      if (mode === 'rank' || mode === 'topN') {
        targetRankGroup.classList.remove('hidden');
      } else {
        targetRankGroup.classList.add('hidden');
      }
    }

    function updateMapSubtitle() {
      const info = mapList.find((m) => m.id === mapSelect.value);
      mapSubtitle.textContent = info ? info.subtitle : '';
    }

    function rebuildPreview() {
      parsedData = Utils.parseParticipants(participantsInput.value);
      participantStats.textContent = `참가자 ${parsedData.totalEntries}명 · 구슬 ${parsedData.totalMarbles}개`;
      truncationWarn.classList.toggle('hidden', !parsedData.truncated);

      const minNeeded = winnerModeSelect.value === 'last' ? 2 : 1;
      btnStart.disabled = parsedData.totalMarbles < minNeeded;

      engine.prepare(mapSelect.value, parsedData.marbles, {
        winnerMode: winnerModeSelect.value,
        targetRank: parseInt(targetRankInput.value, 10) || 1,
        skillsEnabled: chkSkills.checked
      });
      renderer.resetCamera(engine);
      updateMapSubtitle();
    }

    function setPanelCollapsed(collapsed) {
      controlPanel.classList.toggle('hidden', collapsed);
      btnExpandPanel.classList.toggle('hidden', !collapsed || engine.status === 'running' || engine.status === 'paused');
    }

    function setCameraMode(mode, marbleId, marbleName) {
      cameraMode = mode || 'auto';
      followedMarbleId = marbleId || null;
      followedMarbleName = marbleName || '';
      renderer.setCameraTarget(cameraMode, followedMarbleId);

      btnCameraMode.classList.remove('camera-pinned');
      if (cameraMode === 'follow' && followedMarbleName) {
        const shortName = followedMarbleName.length > 7 ? followedMarbleName.slice(0, 6) + '…' : followedMarbleName;
        btnCameraMode.textContent = `🎯 ${shortName}`;
        btnCameraMode.classList.add('camera-pinned');
      } else if (cameraMode === 'leader') {
        btnCameraMode.textContent = '시점: 선두';
      } else if (cameraMode === 'last') {
        btnCameraMode.textContent = '시점: 꼴찌';
      } else {
        btnCameraMode.textContent = '시점: 자동';
      }
    }

    function syncRaceControlsUI() {
      const active = engine.status === 'running' || engine.status === 'paused';
      raceControls.classList.toggle('hidden', !active);
      btnPause.textContent = engine.status === 'paused' ? '재개' : '일시정지';
      btnFastForward.classList.toggle('active', fastForwardPinned || fastForwardHold);

      if (engine.status === 'idle') {
        btnExpandPanel.classList.toggle('hidden', !controlPanel.classList.contains('hidden'));
      } else {
        btnExpandPanel.classList.add('hidden');
      }
    }

    function startRace() {
      if (recordStopTimer) {
        clearTimeout(recordStopTimer);
        recordStopTimer = null;
      }
      Audio.unlock();
      saveSettings();

      if (engine.status !== 'idle') {
        rebuildPreview();
      }
      if (parsedData.totalMarbles < 1) {
        showToast('참가자를 1명 이상 입력해주세요.');
        return;
      }
      if (winnerModeSelect.value === 'last' && parsedData.totalMarbles < 2) {
        showToast('꼴찌 당첨 모드는 구슬이 2개 이상 필요합니다.');
        return;
      }

      resultModal.classList.add('hidden');
      btnDownloadVideo.classList.add('hidden');
      fastForwardPinned = false;
      fastForwardHold = false;
      engine.setFastForward(false);
      setCameraMode('auto');

      if (chkRecord.checked && Recorder.isSupported()) {
        const started = Recorder.start(canvas);
        if (started) {
          recBadge.classList.remove('hidden');
        }
      } else {
        recBadge.classList.add('hidden');
      }

      controlPanel.classList.add('hidden');
      engine.start();
      syncRaceControlsUI();
    }

    function resetToSetup() {
      if (recordStopTimer) {
        clearTimeout(recordStopTimer);
        recordStopTimer = null;
      }
      if (Recorder.isRecording()) {
        Recorder.stop();
      }
      recBadge.classList.add('hidden');
      fastForwardPinned = false;
      fastForwardHold = false;
      engine.setFastForward(false);
      setCameraMode('auto');

      resultModal.classList.add('hidden');
      controlPanel.classList.remove('hidden');
      rebuildPreview();
      syncRaceControlsUI();
    }

    function describeMode(mode, rank) {
      if (mode === 'first') return '1등 당첨 모드';
      if (mode === 'last') return '꼴찌 당첨 모드';
      if (mode === 'rank') return `${rank}등 지정 모드`;
      if (mode === 'topN') return `상위 ${rank}명 선발 모드`;
      return '';
    }

    function handleWinner(winners, standings) {
      lastWinners = winners || [];
      lastStandings = standings || [];

      Audio.playFanfare();
      renderer.triggerWinnerCelebration(lastWinners);
      syncRaceControlsUI();

      // Build Modal contents
      const mode = winnerModeSelect.value;
      const rank = engine.getTargetRankClamped();
      modalModeLabel.textContent = `${mapList.find((m) => m.id === mapSelect.value).name} · ${describeMode(mode, rank)}`;

      winnerHighlight.innerHTML = '';
      lastWinners.forEach((w) => {
        const chip = document.createElement('div');
        chip.className = 'winner-chip';
        const dot = document.createElement('span');
        dot.className = 'color-dot';
        dot.style.backgroundColor = w.color;
        const nameSpan = document.createElement('span');
        nameSpan.textContent = w.name;
        chip.appendChild(dot);
        chip.appendChild(nameSpan);
        winnerHighlight.appendChild(chip);
      });

      const winnerSet = new Set(lastWinners.map((w) => w.id));
      standingsList.innerHTML = '';
      lastStandings.forEach((m, idx) => {
        const li = document.createElement('li');
        li.className = 'standings-row' + (winnerSet.has(m.id) ? ' is-winner' : '');

        const rankSpan = document.createElement('span');
        rankSpan.className = 'rank-num';
        rankSpan.textContent = `${idx + 1}위`;

        const dot = document.createElement('span');
        dot.className = 'color-dot';
        dot.style.backgroundColor = m.color;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'standings-name';
        nameSpan.textContent = m.name;

        const statusSpan = document.createElement('span');
        statusSpan.className = 'standings-status';
        statusSpan.textContent = m.finished
          ? `${(m.finishTimeMs / 1000).toFixed(2)}s`
          : '진행 중';

        li.appendChild(rankSpan);
        li.appendChild(dot);
        li.appendChild(nameSpan);
        li.appendChild(statusSpan);
        standingsList.appendChild(li);
      });

      // Enable/disable exclude-reroll if nobody would remain
      const remainingText = Utils.removeWinnersFromText(
        participantsInput.value,
        lastWinners.map((w) => w.name)
      );
      btnExcludeReroll.disabled = Utils.parseParticipants(remainingText).totalMarbles < 1;

      // Show modal after brief celebration beat
      setTimeout(() => {
        if (engine.status === 'finished') {
          resultModal.classList.remove('hidden');
        }
      }, 1300);

      // Stop recording after 2.3s of celebration
      if (Recorder.isRecording()) {
        recordStopTimer = setTimeout(() => {
          Recorder.stop().then((rec) => {
            recBadge.classList.add('hidden');
            if (rec && rec.blob && rec.blob.size > 0) {
              const fmt = rec.format || 'MP4';
              btnDownloadVideo.textContent = `녹화 영상 저장 (${fmt})`;
              btnDownloadVideo.classList.remove('hidden');
              Recorder.downloadLast();
              showToast(`${fmt} 녹화 영상이 저장되었습니다.`);
            }
          });
        }, 2300);
      }
    }

    // Event Bindings
    btnTheme.addEventListener('click', () => {
      applyTheme(settings.theme === 'dark' ? 'light' : 'dark');
      saveSettings();
    });

    btnCollapsePanel.addEventListener('click', () => {
      setPanelCollapsed(true);
    });

    btnExpandPanel.addEventListener('click', () => {
      setPanelCollapsed(false);
    });

    participantsInput.addEventListener('input', () => {
      saveSettings();
      if (engine.status === 'idle') {
        rebuildPreview();
      }
    });

    btnShuffle.addEventListener('click', () => {
      participantsInput.value = Utils.shuffleParticipantText(participantsInput.value);
      saveSettings();
      if (engine.status === 'idle') {
        rebuildPreview();
      }
      showToast('참가자 순서를 섞었습니다.');
    });

    btnClear.addEventListener('click', () => {
      participantsInput.value = '';
      saveSettings();
      if (engine.status === 'idle') {
        rebuildPreview();
      }
    });

    presetSelect.addEventListener('change', () => {
      const key = presetSelect.value;
      if (!key || !Utils.PRESETS[key]) return;
      participantsInput.value = Utils.PRESETS[key].text;
      presetSelect.value = '';
      saveSettings();
      if (engine.status === 'idle') {
        rebuildPreview();
      }
      showToast(`${Utils.PRESETS[key].label} 명단을 불러왔습니다.`);
    });

    mapSelect.addEventListener('change', () => {
      saveSettings();
      if (engine.status === 'idle') {
        rebuildPreview();
      } else {
        updateMapSubtitle();
      }
    });

    winnerModeSelect.addEventListener('change', () => {
      updateRankVisibility();
      saveSettings();
      if (engine.status === 'idle') {
        rebuildPreview();
      } else {
        engine.updateOptions({ winnerMode: winnerModeSelect.value });
      }
    });

    targetRankInput.addEventListener('input', () => {
      saveSettings();
      engine.updateOptions({ targetRank: parseInt(targetRankInput.value, 10) || 1 });
    });

    chkSkills.addEventListener('change', () => {
      saveSettings();
      engine.updateOptions({ skillsEnabled: chkSkills.checked });
    });

    chkSound.addEventListener('change', () => {
      Audio.setEnabled(chkSound.checked);
      saveSettings();
    });

    chkRecord.addEventListener('change', () => {
      saveSettings();
    });

    resolutionSelect.addEventListener('change', () => {
      renderer.setResolution(resolutionSelect.value);
      saveSettings();
    });

    btnStart.addEventListener('click', startRace);

    btnPause.addEventListener('click', () => {
      if (engine.status === 'running') {
        engine.pause();
      } else if (engine.status === 'paused') {
        engine.resume();
      }
      syncRaceControlsUI();
    });

    btnFastForward.addEventListener('click', () => {
      fastForwardPinned = !fastForwardPinned;
      engine.setFastForward(fastForwardPinned || fastForwardHold);
      syncRaceControlsUI();
    });

    btnCameraMode.addEventListener('click', () => {
      if (cameraMode === 'follow') {
        setCameraMode('auto');
        showToast('카메라 추적을 자동으로 복귀했습니다.');
        return;
      }
      const next = cameraMode === 'auto' ? 'leader' : cameraMode === 'leader' ? 'last' : 'auto';
      setCameraMode(next);
    });

    btnResetRace.addEventListener('click', resetToSetup);

    // Canvas Hold-to-Speed-Up (pointer + spacebar) & Leaderboard Click-to-Follow
    canvas.addEventListener('pointerdown', (ev) => {
      Audio.unlock();
      if (engine.status !== 'running') return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;

      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      const hit = renderer.hitTestLeaderboard(x, y);
      if (hit) {
        if (cameraMode === 'follow' && followedMarbleId === hit.marbleId) {
          setCameraMode('auto');
          showToast('구슬 고정을 해제했습니다.');
        } else {
          setCameraMode('follow', hit.marbleId, hit.name);
          showToast(`🎯 ${hit.name} 구슬 추적 시작`);
        }
        return;
      }

      fastForwardHold = true;
      engine.setFastForward(true);
      syncRaceControlsUI();
    });

    function releaseHoldSpeed() {
      if (!fastForwardHold) return;
      fastForwardHold = false;
      engine.setFastForward(fastForwardPinned);
      syncRaceControlsUI();
    }

    global.addEventListener('pointerup', releaseHoldSpeed);
    global.addEventListener('pointercancel', releaseHoldSpeed);

    global.addEventListener('keydown', (ev) => {
      if (ev.code === 'Space' && document.activeElement !== participantsInput && document.activeElement !== targetRankInput) {
        if (engine.status === 'running') {
          ev.preventDefault();
          fastForwardHold = true;
          engine.setFastForward(true);
          syncRaceControlsUI();
        }
      }
    });

    global.addEventListener('keyup', (ev) => {
      if (ev.code === 'Space') {
        releaseHoldSpeed();
      }
    });

    // Modal Buttons
    btnExcludeReroll.addEventListener('click', () => {
      const winnerNames = lastWinners.map((w) => w.name);
      participantsInput.value = Utils.removeWinnersFromText(participantsInput.value, winnerNames);
      saveSettings();
      resetToSetup();
      showToast('당첨자를 제외했습니다.');
    });

    btnRerollSame.addEventListener('click', () => {
      resetToSetup();
      startRace();
    });

    btnCopyResult.addEventListener('click', () => {
      const lines = lastStandings.map((m, idx) => {
        const mark = lastWinners.some((w) => w.id === m.id) ? ' 🏆' : '';
        return `${idx + 1}위: ${m.name}${mark}`;
      });
      const text = `[핀볼 룰렛 추첨 결과]\n` + lines.join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast('결과를 클립보드에 복사했습니다.'),
          () => showToast('클립보드 복사에 실패했습니다.')
        );
      } else {
        showToast('이 환경에서는 자동 복사를 지원하지 않습니다.');
      }
    });

    btnDownloadVideo.addEventListener('click', () => {
      if (!Recorder.downloadLast()) {
        showToast('저장할 녹화 영상이 없습니다.');
      }
    });

    btnCloseModal.addEventListener('click', () => {
      resultModal.classList.add('hidden');
      controlPanel.classList.remove('hidden');
      rebuildPreview();
      syncRaceControlsUI();
    });

    // Window resize & animation loop
    global.addEventListener('resize', () => renderer.resize());
    global.addEventListener('beforeunload', () => Recorder.cleanup());

    // Initial boot
    applyTheme(settings.theme);
    Audio.setEnabled(chkSound.checked);
    renderer.setResolution(resolutionSelect.value);
    updateRankVisibility();
    rebuildPreview();
    syncRaceControlsUI();

    let lastFrameMs = performance.now();
    function loop(nowMs) {
      const dtMs = nowMs - lastFrameMs;
      lastFrameMs = nowMs;

      engine.stepFrame(dtMs);

      if (cameraMode === 'follow' && followedMarbleId) {
        const stillTrackable = engine.getMarbleByMode('follow', followedMarbleId);
        if (!stillTrackable) {
          setCameraMode('auto');
        }
      }

      renderer.render(engine, dtMs);

      if (Recorder.isRecording()) {
        const sec = Math.floor(Recorder.getElapsedSeconds());
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        recTimer.textContent = `REC ${mm}:${ss}`;
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
