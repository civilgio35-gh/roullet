(function (global) {
  'use strict';

  const NS = (global.PinballRoulette = global.PinballRoulette || {});

  const WORLD_WIDTH = 1000;
  const DEG = Math.PI / 180;

  function gridPegs(rows, cols, startY, stepY, marginX, radius, staggerOffset) {
    const pegs = [];
    const usableW = WORLD_WIDTH - marginX * 2;
    const stepX = cols > 1 ? usableW / (cols - 1) : 0;

    for (let r = 0; r < rows; r++) {
      const isOdd = r % 2 === 1;
      const count = isOdd ? cols - 1 : cols;
      const offsetX = isOdd ? stepX * 0.5 + (staggerOffset || 0) : 0;
      const y = startY + r * stepY;

      for (let c = 0; c < count; c++) {
        const x = marginX + offsetX + c * stepX;
        if (x > 48 && x < WORLD_WIDTH - 48) {
          pegs.push({ type: 'peg', x: Math.round(x), y: Math.round(y), r: radius || 12 });
        }
      }
    }
    return pegs;
  }

  function funnelGate(y, cycleSec, phase, openRatio) {
    return [
      { type: 'rect', x: 185, y: y - 95, w: 430, h: 22, angle: 22 * DEG },
      { type: 'rect', x: 815, y: y - 95, w: 430, h: 22, angle: -22 * DEG },
      {
        type: 'gate',
        x: 500,
        y,
        w: 240,
        h: 22,
        openOffset: 120,
        cycleSec: cycleSec || 4.5,
        openRatio: openRatio || 0.48,
        phase: phase || 0
      }
    ];
  }

  /**
   * Full-width alternating zigzag slopes spanning ~80% of the track with wide turn gaps.
   */
  function longZigzagSlopes(startY, count, startFromLeft, angleDeg) {
    const slopes = [];
    const deg = angleDeg || 18;
    const stepY = 360;
    for (let i = 0; i < count; i++) {
      const fromLeft = startFromLeft ? i % 2 === 0 : i % 2 === 1;
      slopes.push({
        type: 'rect',
        x: fromLeft ? 402 : 598,
        y: startY + i * stepY,
        w: 850,
        h: 22,
        angle: (fromLeft ? deg : -deg) * DEG
      });
    }
    return slopes;
  }

  /**
   * Rotating hollow tumbler drum with guide lips safely spaced above it.
   */
  function drumTrap(x, y, radius, speed) {
    const r = radius || 160;
    const lipY = y - r - 165;
    return [
      { type: 'rect', x: 190, y: lipY, w: 440, h: 20, angle: 23 * DEG },
      { type: 'rect', x: 810, y: lipY, w: 440, h: 20, angle: -23 * DEG },
      {
        type: 'drum',
        x,
        y,
        radius: r,
        segments: 24,
        thickness: 18,
        openingSegments: 5,
        speed: speed !== undefined ? speed : 0.022,
        innerVanes: true
      }
    ];
  }

  function buildWheelMap() {
    const zones = [
      { label: 'ZONE 1', name: '시작의 수레바퀴', y: 0 },
      { label: 'ZONE 2', name: '회전 드럼 공방', y: 2300 },
      { label: 'ZONE 3', name: '폭풍의 톱니바퀴', y: 4350 },
      { label: 'FINAL ZONE', name: '운명의 결승선', y: 6220 }
    ];

    const obstacles = [
      // === ZONE 1: 시작의 수레바퀴 (0 ~ 2300) ===
      { type: 'rect', x: 140, y: 370, w: 360, h: 22, angle: 23 * DEG },
      { type: 'rect', x: 860, y: 370, w: 360, h: 22, angle: -23 * DEG },
      ...gridPegs(3, 8, 530, 95, 130, 12),

      { type: 'spinner', x: 280, y: 950, w: 260, h: 18, speed: 0.032, arms: 2 },
      { type: 'spinner', x: 720, y: 950, w: 260, h: 18, speed: -0.032, arms: 2 },
      { type: 'bumper', x: 500, y: 950, r: 28, force: 0.068 },
      { type: 'bumper', x: 100, y: 1140, r: 24, force: 0.06 },
      { type: 'bumper', x: 900, y: 1140, r: 24, force: 0.06 },

      // Twin Physics Seesaws
      { type: 'seesaw', x: 270, y: 1440, w: 250, h: 18, maxAngle: 0.6 },
      { type: 'seesaw', x: 730, y: 1440, w: 250, h: 18, maxAngle: 0.6 },
      { type: 'bumper', x: 500, y: 1580, r: 24, force: 0.066 },

      // Long Zigzag Slopes feeding into Drum #1
      ...longZigzagSlopes(1760, 2, true, 18),

      // === ZONE 2: 회전 드럼 공방 (2400 ~ 4450) ===
      ...drumTrap(500, 2700, 160, -0.023),

      { type: 'paddleWheel', x: 280, y: 3140, radius: 125, blades: 6, speed: 0.025 },
      { type: 'paddleWheel', x: 720, y: 3140, radius: 125, blades: 6, speed: -0.025 },
      { type: 'bumper', x: 500, y: 3140, r: 24, force: 0.065 },

      // Opposing Conveyors feeding center drop
      { type: 'conveyor', x: 190, y: 3520, w: 390, h: 22, angle: 14 * DEG, speed: 3.0 },
      { type: 'conveyor', x: 810, y: 3520, w: 390, h: 22, angle: -14 * DEG, speed: -3.0 },
      { type: 'bumper', x: 500, y: 3710, r: 28, force: 0.072 },

      { type: 'oscillator', x: 500, y: 3910, w: 190, h: 20, angle: 12 * DEG, rangeX: 210, speed: 1.55, phase: 0 },

      // Timed Shutter Gate #1
      ...funnelGate(4210, 5.2, 0.3, 0.5),
      { type: 'bumper', x: 350, y: 4360, r: 22, force: 0.06 },
      { type: 'bumper', x: 650, y: 4360, r: 22, force: 0.06 },

      // === ZONE 3: 폭풍의 톱니바퀴 (4450 ~ 6320) ===
      { type: 'spinner', x: 205, y: 4650, w: 210, h: 18, speed: 0.038, arms: 2 },
      { type: 'spinner', x: 500, y: 4650, w: 220, h: 18, speed: -0.044, arms: 2 },
      { type: 'spinner', x: 795, y: 4650, w: 210, h: 18, speed: 0.038, arms: 2 },

      // Central Updraft Wind Scrambler
      { type: 'wind', x: 500, y: 5080, w: 340, h: 320, fx: 0, fy: -0.0023, turbulence: 0.0008, phase: 0 },
      { type: 'rect', x: 115, y: 5040, w: 290, h: 20, angle: 25 * DEG },
      { type: 'rect', x: 885, y: 5040, w: 290, h: 20, angle: -25 * DEG },
      { type: 'bumper', x: 350, y: 5160, r: 24, force: 0.068 },
      { type: 'bumper', x: 650, y: 5160, r: 24, force: 0.068 },

      // Giant Central Wheel + Side PaddleWheels
      { type: 'spinner', x: 500, y: 5560, w: 340, h: 20, speed: 0.026, arms: 2 },
      { type: 'paddleWheel', x: 165, y: 5560, radius: 95, blades: 6, speed: -0.036 },
      { type: 'paddleWheel', x: 835, y: 5560, radius: 95, blades: 6, speed: 0.036 },

      // Staggered Seesaw Cascade
      { type: 'seesaw', x: 320, y: 5950, w: 240, h: 18, maxAngle: 0.58 },
      { type: 'seesaw', x: 680, y: 6080, w: 240, h: 18, maxAngle: 0.58 },
      { type: 'bumper', x: 500, y: 6210, r: 24, force: 0.062 },

      // === FINAL ZONE: 운명의 결승선 (6320 ~ 8100) ===
      ...funnelGate(6550, 5.0, 1.2, 0.52),

      // 2nd Rotating Drum Trap
      ...drumTrap(500, 7010, 155, 0.025),

      { type: 'bumper', x: 330, y: 7380, r: 26, force: 0.068 },
      { type: 'bumper', x: 500, y: 7340, r: 28, force: 0.072 },
      { type: 'bumper', x: 670, y: 7380, r: 26, force: 0.068 },

      ...gridPegs(3, 8, 7550, 92, 140, 12),

      { type: 'rect', x: 130, y: 7890, w: 330, h: 22, angle: 24 * DEG },
      { type: 'rect', x: 870, y: 7890, w: 330, h: 22, angle: -24 * DEG },
      { type: 'bumper', x: 500, y: 7940, r: 22, force: 0.058 }
    ];

    return {
      id: 'wheel',
      name: '운명의 수레바퀴',
      subtitle: '풍차·긴 슬로프·회전 드럼 함정 2기가 어우러진 4구간 대장정',
      accentColor: '#38bdf8',
      width: WORLD_WIDTH,
      height: 8320,
      finishY: 8100,
      spawnArea: { x: 170, y: 70, w: 660, h: 180 },
      zones,
      obstacles
    };
  }

  function buildPlinkoMap() {
    const zones = [
      { label: 'ZONE 1', name: '클래식 파친코', y: 0 },
      { label: 'ZONE 2', name: '슬로프 & 회전 드럼', y: 1850 },
      { label: 'ZONE 3', name: '에어 쿠션 아레나', y: 4700 },
      { label: 'FINAL ZONE', name: '라스트 잭팟', y: 7150 }
    ];

    const obstacles = [
      // === ZONE 1: 클래식 파친코 (0 ~ 1850) ===
      { type: 'rect', x: 95, y: 340, w: 260, h: 20, angle: 28 * DEG },
      { type: 'rect', x: 905, y: 340, w: 260, h: 20, angle: -28 * DEG },
      ...gridPegs(6, 9, 460, 96, 95, 13),

      // Central Hexagonal Bumper Cluster
      { type: 'bumper', x: 500, y: 1140, r: 30, force: 0.07 },
      { type: 'bumper', x: 350, y: 1230, r: 26, force: 0.068 },
      { type: 'bumper', x: 650, y: 1230, r: 26, force: 0.068 },
      { type: 'bumper', x: 500, y: 1320, r: 28, force: 0.072 },
      { type: 'bumper', x: 350, y: 1410, r: 26, force: 0.068 },
      { type: 'bumper', x: 650, y: 1410, r: 26, force: 0.068 },
      { type: 'bumper', x: 500, y: 1500, r: 30, force: 0.07 },
      { type: 'rect', x: 110, y: 1320, w: 230, h: 20, angle: 26 * DEG },
      { type: 'rect', x: 890, y: 1320, w: 230, h: 20, angle: -26 * DEG },

      // === ZONE 2: 슬로프 & 회전 드럼 (1850 ~ 4700) ===
      { type: 'oscillator', x: 320, y: 1960, w: 170, h: 20, angle: 12 * DEG, rangeX: 150, speed: 1.55, phase: 0 },
      { type: 'oscillator', x: 680, y: 2140, w: 170, h: 20, angle: -12 * DEG, rangeX: 150, speed: 1.65, phase: Math.PI },

      // 2 Long Zigzag Slopes (bottom tip at ~2850)
      ...longZigzagSlopes(2360, 2, true, 18),

      // Rotating Drum Trap (lips at 3040, ~190px clear below Slope 1)
      ...drumTrap(500, 3360, 155, 0.022),

      // Timed Shutter Gate #1
      ...funnelGate(3890, 5.2, 0.5, 0.5),

      // Mid 5-row Plinko grid
      ...gridPegs(5, 9, 4090, 98, 95, 13),

      // === ZONE 3: 에어 쿠션 아레나 (4700 ~ 7150) ===
      { type: 'wind', x: 300, y: 4950, w: 240, h: 320, fx: 0.0002, fy: -0.0023, turbulence: 0.0007, phase: 0 },
      { type: 'wind', x: 700, y: 4950, w: 240, h: 320, fx: -0.0002, fy: -0.0023, turbulence: 0.0007, phase: 1.6 },
      { type: 'bumper', x: 300, y: 4930, r: 24, force: 0.068 },
      { type: 'bumper', x: 700, y: 4930, r: 24, force: 0.068 },
      { type: 'bumper', x: 500, y: 5080, r: 28, force: 0.07 },

      // Seesaw Trio
      { type: 'seesaw', x: 230, y: 5360, w: 210, h: 18, maxAngle: 0.6 },
      { type: 'seesaw', x: 500, y: 5480, w: 230, h: 18, maxAngle: 0.6 },
      { type: 'seesaw', x: 770, y: 5360, w: 210, h: 18, maxAngle: 0.6 },

      // Twin 6-blade PaddleWheels
      { type: 'paddleWheel', x: 300, y: 5830, radius: 118, blades: 6, speed: -0.028 },
      { type: 'paddleWheel', x: 700, y: 5830, radius: 118, blades: 6, speed: 0.028 },
      ...gridPegs(3, 8, 6140, 96, 130, 12),

      // Mid-lower angled conveyor & Regroup Shutter Gate #2
      { type: 'conveyor', x: 240, y: 6460, w: 420, h: 22, angle: 15 * DEG, speed: 3.0 },
      { type: 'conveyor', x: 760, y: 6460, w: 420, h: 22, angle: -15 * DEG, speed: -3.0 },
      ...funnelGate(6760, 5.2, 1.4, 0.5),
      { type: 'bumper', x: 360, y: 6950, r: 24, force: 0.064 },
      { type: 'bumper', x: 640, y: 6950, r: 24, force: 0.064 },

      // === FINAL ZONE: 라스트 잭팟 (7150 ~ 8580) ===
      ...gridPegs(4, 9, 7240, 98, 95, 13),

      { type: 'rect', x: 100, y: 7760, w: 250, h: 20, angle: 24 * DEG },
      { type: 'rect', x: 900, y: 7760, w: 250, h: 20, angle: -24 * DEG },

      { type: 'bumper', x: 290, y: 7980, r: 28, force: 0.07 },
      { type: 'bumper', x: 500, y: 7930, r: 30, force: 0.074 },
      { type: 'bumper', x: 710, y: 7980, r: 28, force: 0.07 },

      { type: 'oscillator', x: 500, y: 8180, w: 180, h: 20, angle: -12 * DEG, rangeX: 200, speed: 1.75, phase: 0.4 },
      ...gridPegs(2, 7, 8320, 95, 160, 12)
    ];

    return {
      id: 'plinko',
      name: '핀볼 파친코',
      subtitle: '파친코 핀·긴 슬로프·회전 드럼·상승 기류가 어우러진 4구간 난타전 코스',
      accentColor: '#f472b6',
      width: WORLD_WIDTH,
      height: 8800,
      finishY: 8580,
      spawnArea: { x: 160, y: 70, w: 680, h: 180 },
      zones,
      obstacles
    };
  }

  function buildCanyonMap() {
    const zones = [
      { label: 'ZONE 1', name: '초장거리 지그재그 협곡', y: 0 },
      { label: 'ZONE 2', name: '회전 드럼 & 분기 계곡', y: 1750 },
      { label: 'ZONE 3', name: '돌풍 시소 절벽', y: 4100 },
      { label: 'FINAL ZONE', name: '최후의 긴 협곡', y: 6050 }
    ];

    const obstacles = [
      // === ZONE 1: 초장거리 지그재그 협곡 (0 ~ 1750) ===
      ...longZigzagSlopes(460, 3, true, 20),
      { type: 'bumper', x: 150, y: 1450, r: 26, force: 0.068 },
      { type: 'spinner', x: 770, y: 1570, w: 190, h: 18, speed: -0.042, arms: 2 },
      { type: 'bumper', x: 450, y: 1590, r: 24, force: 0.065 },

      // === ZONE 2: 회전 드럼 & 분기 계곡 (1750 ~ 4100) ===
      // Chevron Split Peak
      { type: 'rect', x: 425, y: 1830, w: 170, h: 20, angle: -28 * DEG },
      { type: 'rect', x: 575, y: 1830, w: 170, h: 20, angle: 28 * DEG },

      // Center Express Boost Chute vs Outer Conveyor Switchbacks
      { type: 'rect', x: 350, y: 2190, w: 24, h: 460, angle: 0 },
      { type: 'rect', x: 650, y: 2190, w: 24, h: 460, angle: 0 },
      { type: 'boost', x: 500, y: 2090, w: 110, h: 150, fx: 0, fy: 0.0025, angle: 0 },
      { type: 'bumper', x: 500, y: 2320, r: 24, force: 0.072 },

      { type: 'conveyor', x: 160, y: 2090, w: 290, h: 20, angle: 16 * DEG, speed: 2.9 },
      { type: 'conveyor', x: 840, y: 2090, w: 290, h: 20, angle: -16 * DEG, speed: -2.9 },
      { type: 'spinner', x: 175, y: 2390, w: 185, h: 18, speed: -0.04, arms: 2 },
      { type: 'spinner', x: 825, y: 2390, w: 185, h: 18, speed: 0.04, arms: 2 },

      ...gridPegs(2, 8, 2620, 95, 130, 12),

      // Giant Rotating Drum Trap
      ...drumTrap(500, 3230, 165, 0.022),

      // Canyon Dam Regroup Shutter Gate
      ...funnelGate(3740, 5.4, 0.2, 0.5),
      { type: 'bumper', x: 500, y: 3960, r: 24, force: 0.064 },

      // === ZONE 3: 돌풍 시소 절벽 (4100 ~ 6050) ===
      { type: 'wind', x: 500, y: 4370, w: 460, h: 320, fx: 0, fy: -0.0023, turbulence: 0.0008, phase: 0.6 },
      { type: 'bumper', x: 310, y: 4310, r: 22, force: 0.065 },
      { type: 'bumper', x: 690, y: 4310, r: 22, force: 0.065 },

      // Alternating Seesaws spanning canyon ledges
      { type: 'seesaw', x: 280, y: 4690, w: 260, h: 18, maxAngle: 0.62 },
      { type: 'seesaw', x: 720, y: 4870, w: 260, h: 18, maxAngle: 0.62 },
      { type: 'seesaw', x: 500, y: 5080, w: 260, h: 18, maxAngle: 0.62 },

      // 8-blade PaddleWheel Churner
      { type: 'paddleWheel', x: 500, y: 5450, radius: 135, blades: 8, speed: 0.024 },
      { type: 'rect', x: 115, y: 5430, w: 240, h: 20, angle: 26 * DEG },
      { type: 'rect', x: 885, y: 5430, w: 240, h: 20, angle: -26 * DEG },

      { type: 'oscillator', x: 500, y: 5790, w: 210, h: 20, angle: 12 * DEG, rangeX: 220, speed: 1.7, phase: 0 },

      // === FINAL ZONE: 최후의 긴 협곡 (6050 ~ 7880) ===
      ...longZigzagSlopes(6230, 2, true, 20),

      ...gridPegs(3, 8, 6920, 95, 130, 12),
      { type: 'bumper', x: 260, y: 7260, r: 26, force: 0.068 },
      { type: 'bumper', x: 500, y: 7300, r: 28, force: 0.072 },
      { type: 'bumper', x: 740, y: 7260, r: 26, force: 0.068 },

      // Double-funnel choke finish
      { type: 'rect', x: 150, y: 7530, w: 390, h: 22, angle: 23 * DEG },
      { type: 'rect', x: 850, y: 7530, w: 390, h: 22, angle: -23 * DEG },
      { type: 'spinner', x: 500, y: 7710, w: 220, h: 18, speed: 0.046, arms: 2 }
    ];

    return {
      id: 'canyon',
      name: '지그재그 캐니언',
      subtitle: '끝에서 끝까지 가로지르는 긴 슬로프와 대형 회전 드럼 함정의 대협곡 코스',
      accentColor: '#fbbf24',
      width: WORLD_WIDTH,
      height: 8100,
      finishY: 7880,
      spawnArea: { x: 170, y: 70, w: 660, h: 180 },
      zones,
      obstacles
    };
  }

  function buildVortexMap() {
    const zones = [
      { label: 'ZONE 1', name: '트윈 보텍스', y: 0 },
      { label: 'ZONE 2', name: '소용돌이 드럼 기류', y: 1950 },
      { label: 'ZONE 3', name: '롱 슬로프 & 시소 링', y: 4350 },
      { label: 'FINAL ZONE', name: '아레나 피니시', y: 7200 }
    ];

    const obstacles = [
      // === ZONE 1: 트윈 보텍스 (0 ~ 1950) ===
      { type: 'rect', x: 110, y: 350, w: 290, h: 20, angle: 24 * DEG },
      { type: 'rect', x: 890, y: 350, w: 290, h: 20, angle: -24 * DEG },
      { type: 'spinner', x: 300, y: 560, w: 230, h: 18, speed: 0.036, arms: 2 },
      { type: 'spinner', x: 700, y: 560, w: 230, h: 18, speed: -0.036, arms: 2 },

      // Giant Central Arena Wheel ringed by 6 bumpers
      { type: 'spinner', x: 500, y: 1180, w: 450, h: 20, speed: 0.022, arms: 2 },
      { type: 'bumper', x: 500, y: 880, r: 24, force: 0.068 },
      { type: 'bumper', x: 240, y: 1020, r: 24, force: 0.068 },
      { type: 'bumper', x: 760, y: 1020, r: 24, force: 0.068 },
      { type: 'bumper', x: 200, y: 1320, r: 24, force: 0.068 },
      { type: 'bumper', x: 800, y: 1320, r: 24, force: 0.068 },
      { type: 'bumper', x: 500, y: 1490, r: 26, force: 0.07 },
      ...gridPegs(2, 7, 1680, 95, 160, 12),

      // === ZONE 2: 소용돌이 드럼 기류 (1950 ~ 4350) ===
      { type: 'boost', x: 140, y: 2140, w: 120, h: 90, fx: 0.002, fy: 0.002, angle: 28 * DEG },
      { type: 'boost', x: 860, y: 2140, w: 120, h: 90, fx: -0.002, fy: 0.002, angle: -28 * DEG },

      // Central Updraft Vortex Wind + Flanking 6-blade PaddleWheels
      { type: 'wind', x: 500, y: 2420, w: 280, h: 300, fx: 0, fy: -0.0024, turbulence: 0.0009, phase: 0.4 },
      { type: 'paddleWheel', x: 210, y: 2440, radius: 110, blades: 6, speed: 0.03 },
      { type: 'paddleWheel', x: 790, y: 2440, radius: 110, blades: 6, speed: -0.03 },

      // Rotating Drum Trap
      ...drumTrap(500, 3040, 160, -0.024),

      ...gridPegs(3, 8, 3420, 95, 130, 12),

      // Timed Shutter Gate #1
      ...funnelGate(3940, 5.2, 0.9, 0.5),
      { type: 'bumper', x: 340, y: 4180, r: 22, force: 0.062 },
      { type: 'bumper', x: 660, y: 4180, r: 22, force: 0.062 },

      // === ZONE 3: 롱 슬로프 & 시소 링 (4350 ~ 7200) ===
      ...longZigzagSlopes(4520, 2, false, 18),

      // Triple Seesaws
      { type: 'seesaw', x: 250, y: 5230, w: 220, h: 18, maxAngle: 0.6 },
      { type: 'seesaw', x: 750, y: 5230, w: 220, h: 18, maxAngle: 0.6 },
      { type: 'seesaw', x: 500, y: 5470, w: 260, h: 18, maxAngle: 0.6 },

      // Lower Twin Vortex Spinners + Oscillating Divider
      { type: 'spinner', x: 270, y: 5820, w: 270, h: 18, speed: -0.038, arms: 2 },
      { type: 'spinner', x: 730, y: 5820, w: 270, h: 18, speed: 0.038, arms: 2 },
      { type: 'oscillator', x: 500, y: 6140, w: 190, h: 20, angle: -12 * DEG, rangeX: 190, speed: 1.5, phase: 0.8 },

      // Opposing Conveyors + Shutter Gate #2 before Final Zone
      { type: 'conveyor', x: 200, y: 6420, w: 380, h: 22, angle: 15 * DEG, speed: 3.0 },
      { type: 'conveyor', x: 800, y: 6420, w: 380, h: 22, angle: -15 * DEG, speed: -3.0 },
      ...funnelGate(6760, 5.1, 1.5, 0.5),
      { type: 'bumper', x: 340, y: 6960, r: 22, force: 0.064 },
      { type: 'bumper', x: 660, y: 6960, r: 22, force: 0.064 },

      // === FINAL ZONE: 아레나 피니시 (7200 ~ 8780) ===
      { type: 'boost', x: 300, y: 7380, w: 120, h: 120, fx: 0.0006, fy: 0.0024, angle: 10 * DEG },
      { type: 'boost', x: 700, y: 7380, w: 120, h: 120, fx: -0.0006, fy: 0.0024, angle: -10 * DEG },
      { type: 'bumper', x: 500, y: 7580, r: 28, force: 0.072 },

      { type: 'paddleWheel', x: 500, y: 7920, radius: 130, blades: 8, speed: -0.026 },
      { type: 'bumper', x: 210, y: 7920, r: 24, force: 0.066 },
      { type: 'bumper', x: 790, y: 7920, r: 24, force: 0.066 },

      ...gridPegs(2, 7, 8240, 95, 150, 12),
      { type: 'rect', x: 115, y: 8560, w: 310, h: 22, angle: 24 * DEG },
      { type: 'rect', x: 885, y: 8560, w: 310, h: 22, angle: -24 * DEG }
    ];

    return {
      id: 'vortex',
      name: '소용돌이 아레나',
      subtitle: '거대 아레나 휠·회전 드럼·롱 슬로프가 휘몰아치는 4구간 변칙 코스',
      accentColor: '#a78bfa',
      width: WORLD_WIDTH,
      height: 9000,
      finishY: 8780,
      spawnArea: { x: 170, y: 70, w: 660, h: 180 },
      zones,
      obstacles
    };
  }

  function buildChaosMap() {
    const zones = [
      { label: 'ZONE 1', name: '브레이크 & 롱 슬로프', y: 0 },
      { label: 'ZONE 2', name: '카오스 드럼 팩토리', y: 2300 },
      { label: 'ZONE 3', name: '돌풍 시소 아레나', y: 4700 },
      { label: 'FINAL ZONE', name: '올스타 피니시', y: 6750 }
    ];

    const obstacles = [
      // === ZONE 1: 브레이크 & 롱 슬로프 (0 ~ 2300) ===
      { type: 'rect', x: 140, y: 370, w: 340, h: 22, angle: 23 * DEG },
      { type: 'rect', x: 860, y: 370, w: 340, h: 22, angle: -23 * DEG },

      // Center Breakable Glass Plug (flanked by wide open pin lanes)
      { type: 'breakable', x: 500, y: 540, w: 220, h: 24, angle: 10 * DEG, hp: 3 },
      { type: 'peg', x: 200, y: 540, r: 12 },
      { type: 'peg', x: 295, y: 610, r: 12 },
      { type: 'peg', x: 800, y: 540, r: 12 },
      { type: 'peg', x: 705, y: 610, r: 12 },

      ...gridPegs(2, 8, 700, 92, 130, 12),

      // Twin Windmills
      { type: 'spinner', x: 290, y: 980, w: 250, h: 18, speed: 0.034, arms: 2 },
      { type: 'spinner', x: 710, y: 980, w: 250, h: 18, speed: -0.034, arms: 2 },
      { type: 'bumper', x: 500, y: 980, r: 26, force: 0.068 },

      // Left Risky Pocket Shortcut Portal -> drops cleanly into Zone 1 exit
      { type: 'portal', x: 120, y: 1280, r: 26, destX: 500, destY: 2200, isTrap: false, cooldownMs: 3200 },
      { type: 'bumper', x: 350, y: 1320, r: 24, force: 0.064 },
      { type: 'bumper', x: 650, y: 1320, r: 24, force: 0.064 },
      { type: 'bumper', x: 880, y: 1280, r: 24, force: 0.064 },

      // 2 Long Zigzag Slopes
      ...longZigzagSlopes(1530, 2, true, 18),
      ...gridPegs(2, 7, 2110, 92, 160, 12),

      // === ZONE 2: 카오스 드럼 팩토리 (2300 ~ 4700) ===
      { type: 'paddleWheel', x: 280, y: 2520, radius: 120, blades: 6, speed: 0.026 },
      { type: 'paddleWheel', x: 720, y: 2520, radius: 120, blades: 6, speed: -0.026 },
      { type: 'bumper', x: 500, y: 2520, r: 24, force: 0.066 },

      // Opposing Conveyors
      { type: 'conveyor', x: 190, y: 2900, w: 380, h: 22, angle: 14 * DEG, speed: 3.0 },
      { type: 'conveyor', x: 810, y: 2900, w: 380, h: 22, angle: -14 * DEG, speed: -3.0 },

      // Trap Backtrack Portal (1-time per marble) + protective bumpers
      { type: 'portal', x: 760, y: 3180, r: 26, destX: 280, destY: 2700, isTrap: true, cooldownMs: 3600 },
      { type: 'bumper', x: 320, y: 3180, r: 26, force: 0.068 },
      { type: 'bumper', x: 540, y: 3220, r: 26, force: 0.068 },

      // Boss Rotating Drum Trap
      ...drumTrap(500, 3690, 165, 0.024),

      // Timed Shutter Gate #1
      ...funnelGate(4260, 5.2, 0.35, 0.5),
      { type: 'bumper', x: 340, y: 4500, r: 22, force: 0.062 },
      { type: 'bumper', x: 660, y: 4500, r: 22, force: 0.062 },

      // === ZONE 3: 돌풍 시소 아레나 (4700 ~ 6750) ===
      { type: 'wind', x: 500, y: 5000, w: 380, h: 320, fx: 0, fy: -0.0023, turbulence: 0.0008, phase: 0.2 },
      { type: 'bumper', x: 240, y: 4980, r: 24, force: 0.066 },
      { type: 'bumper', x: 760, y: 4980, r: 24, force: 0.066 },

      // Triple Physics Seesaws
      { type: 'seesaw', x: 270, y: 5360, w: 230, h: 18, maxAngle: 0.6 },
      { type: 'seesaw', x: 730, y: 5360, w: 230, h: 18, maxAngle: 0.6 },
      { type: 'seesaw', x: 500, y: 5540, w: 260, h: 18, maxAngle: 0.6 },

      // Double Breakable Glass Shortcut (open side lanes 0..290 & 710..1000)
      { type: 'breakable', x: 380, y: 5920, w: 180, h: 22, angle: 16 * DEG, hp: 2 },
      { type: 'breakable', x: 620, y: 5920, w: 180, h: 22, angle: -16 * DEG, hp: 2 },
      { type: 'peg', x: 160, y: 5920, r: 13 },
      { type: 'peg', x: 840, y: 5920, r: 13 },

      { type: 'oscillator', x: 500, y: 6220, w: 190, h: 20, angle: 12 * DEG, rangeX: 210, speed: 1.65, phase: 0 },
      { type: 'conveyor', x: 200, y: 6480, w: 360, h: 22, angle: 15 * DEG, speed: 3.1 },
      { type: 'conveyor', x: 800, y: 6480, w: 360, h: 22, angle: -15 * DEG, speed: -3.1 },

      // === FINAL ZONE: 올스타 피니시 (6750 ~ 8580) ===
      ...funnelGate(6960, 5.0, 1.1, 0.52),

      // Outer Shortcut Portal -> jumps past boss wheel straight to final sprint
      { type: 'portal', x: 870, y: 7260, r: 26, destX: 500, destY: 7820, isTrap: false, cooldownMs: 3200 },
      { type: 'bumper', x: 150, y: 7260, r: 24, force: 0.066 },

      // 8-Blade Boss PaddleWheel + Mega Bumpers
      { type: 'paddleWheel', x: 500, y: 7520, radius: 135, blades: 8, speed: -0.025 },
      { type: 'bumper', x: 210, y: 7520, r: 26, force: 0.07 },
      { type: 'bumper', x: 790, y: 7520, r: 26, force: 0.07 },

      // Twin Boost Sprint
      { type: 'boost', x: 310, y: 7980, w: 120, h: 130, fx: 0.0006, fy: 0.0024, angle: 10 * DEG },
      { type: 'boost', x: 690, y: 7980, w: 120, h: 130, fx: -0.0006, fy: 0.0024, angle: -10 * DEG },
      { type: 'bumper', x: 500, y: 8060, r: 26, force: 0.07 },

      // Final Funnel
      { type: 'rect', x: 135, y: 8340, w: 340, h: 22, angle: 24 * DEG },
      { type: 'rect', x: 865, y: 8340, w: 340, h: 22, angle: -24 * DEG }
    ];

    return {
      id: 'chaos',
      name: '올스타 카오스',
      subtitle: '긴 슬로프·회전 드럼·포털·유리 블록까지 모든 기믹이 총출동하는 보스 코스',
      accentColor: '#34d399',
      width: WORLD_WIDTH,
      height: 8800,
      finishY: 8580,
      spawnArea: { x: 170, y: 70, w: 660, h: 180 },
      zones,
      obstacles
    };
  }

  const MAP_BUILDERS = {
    wheel: buildWheelMap,
    plinko: buildPlinkoMap,
    canyon: buildCanyonMap,
    vortex: buildVortexMap,
    chaos: buildChaosMap
  };

  function getMap(mapId) {
    const builder = MAP_BUILDERS[mapId] || MAP_BUILDERS.wheel;
    return builder();
  }

  function listMaps() {
    return ['wheel', 'plinko', 'canyon', 'vortex', 'chaos'].map((id) => {
      const m = MAP_BUILDERS[id]();
      return {
        id: m.id,
        name: m.name,
        subtitle: m.subtitle,
        accentColor: m.accentColor,
        height: m.height
      };
    });
  }

  NS.Maps = {
    WORLD_WIDTH,
    getMap,
    listMaps
  };
})(window);
