(function (global) {
  'use strict';

  const NS = (global.PinballRoulette = global.PinballRoulette || {});

  const FIXED_DT = 1000 / 60;
  const MAX_SPEED = 9.6;
  const SLOW_MO_ZONE = 240;
  const FINISH_REMOVE_OFFSET = 190;
  const SHOCKWAVE_RADIUS = 135;

  class RouletteEngine {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.engine = null;
      this.world = null;
      this.map = null;
      this.status = 'idle'; // 'idle' | 'running' | 'paused' | 'finished'

      this.marbles = [];
      this.marbleMap = new Map();
      this.finishedMarbles = [];
      this.winnerMarbles = [];

      this.spinners = [];
      this.oscillators = [];
      this.bumpers = [];
      this.boosts = [];
      this.gates = [];
      this.seesaws = [];
      this.winds = [];
      this.conveyors = [];
      this.paddleWheels = [];
      this.drums = [];
      this.portals = [];
      this.breakables = [];
      this.staticShapes = [];
      this.currentZoneIndex = 0;
      this.lastLeaderName = null;
      this.lastLeadAnnounceMs = 0;
      this.slowMoAnnounced = false;

      this.options = {
        winnerMode: 'first',
        targetRank: 1,
        skillsEnabled: true
      };

      this.simTimeMs = 0;
      this.accumulator = 0;
      this.fastForward = false;
      this.currentTimeScale = 1.0;

      this.lastSkillAtMs = 0;
      this.nextSkillDelayMs = 1700;
      this.lastStuckCheckMs = 0;
      this.marbleRadius = 13;

      this.effects = {
        shockwaves: [],
        sparks: []
      };
    }

    computeMarbleRadius(count) {
      if (count <= 60) return 13;
      if (count <= 130) return 11.5;
      return 10;
    }

    prepare(mapId, parsedEntries, options) {
      const Matter = global.Matter;
      if (!Matter) throw new Error('Matter.js is not loaded.');

      this.map = NS.Maps.getMap(mapId);
      this.options = Object.assign(
        {
          winnerMode: 'first',
          targetRank: 1,
          skillsEnabled: true
        },
        options || {}
      );

      this.status = 'idle';
      this.simTimeMs = 0;
      this.accumulator = 0;
      this.fastForward = false;
      this.currentTimeScale = 1.0;
      this.lastSkillAtMs = 0;
      this.nextSkillDelayMs = 1700;
      this.lastStuckCheckMs = 0;

      this.marbles = [];
      this.marbleMap = new Map();
      this.finishedMarbles = [];
      this.winnerMarbles = [];
      this.spinners = [];
      this.oscillators = [];
      this.bumpers = [];
      this.boosts = [];
      this.gates = [];
      this.seesaws = [];
      this.winds = [];
      this.conveyors = [];
      this.paddleWheels = [];
      this.drums = [];
      this.portals = [];
      this.breakables = [];
      this.staticShapes = [];
      this.currentZoneIndex = 0;
      this.lastLeaderName = null;
      this.lastLeadAnnounceMs = 0;
      this.slowMoAnnounced = false;
      this.effects.shockwaves = [];
      this.effects.sparks = [];

      this.engine = Matter.Engine.create({
        positionIterations: 8,
        velocityIterations: 6
      });
      this.engine.gravity.y = 0.45;
      this.world = this.engine.world;

      this._buildBounds();
      this._buildObstacles();
      this._spawnMarbles(parsedEntries || []);
      this._bindCollisions();
    }

    _buildBounds() {
      const { Bodies, World } = global.Matter;
      const w = this.map.width;
      const h = this.map.height;
      const wallOpts = {
        isStatic: true,
        restitution: 0.45,
        friction: 0.02,
        label: 'wall'
      };

      const leftWall = Bodies.rectangle(-40, h / 2, 80, h + 1200, wallOpts);
      const rightWall = Bodies.rectangle(w + 40, h / 2, 80, h + 1200, wallOpts);
      const ceiling = Bodies.rectangle(w / 2, -350, w + 200, 80, wallOpts);

      World.add(this.world, [leftWall, rightWall, ceiling]);
    }

    _buildObstacles() {
      const { Bodies, Body, Constraint, World } = global.Matter;
      const obsList = this.map.obstacles;
      const toAdd = [];

      for (let i = 0; i < obsList.length; i++) {
        const o = obsList[i];
        if (o.type === 'rect') {
          const body = Bodies.rectangle(o.x, o.y, o.w, o.h, {
            isStatic: true,
            angle: o.angle || 0,
            restitution: 0.45,
            friction: 0.015,
            label: 'rect'
          });
          toAdd.push(body);
          this.staticShapes.push({ kind: 'rect', def: o, body });
        } else if (o.type === 'peg') {
          const body = Bodies.circle(o.x, o.y, o.r, {
            isStatic: true,
            restitution: 0.65,
            friction: 0.01,
            label: 'peg'
          });
          toAdd.push(body);
          this.staticShapes.push({ kind: 'peg', def: o, body });
        } else if (o.type === 'bumper') {
          const body = Bodies.circle(o.x, o.y, o.r, {
            isStatic: true,
            restitution: 1.15,
            friction: 0.005,
            label: 'bumper'
          });
          body._bumperDef = o;
          toAdd.push(body);
          this.bumpers.push({ def: o, body, hitFlash: 0 });
        } else if (o.type === 'spinner') {
          const arms = o.arms === 2 ? 2 : 1;
          const parts = [];
          parts.push(
            Bodies.rectangle(o.x, o.y, o.w, o.h, {
              isStatic: true,
              restitution: 0.65,
              friction: 0.01
            })
          );
          if (arms === 2) {
            parts.push(
              Bodies.rectangle(o.x, o.y, o.h, o.w, {
                isStatic: true,
                restitution: 0.65,
                friction: 0.01
              })
            );
          }
          const compound = Body.create({
            parts,
            isStatic: true,
            label: 'spinner'
          });
          compound._spinnerSpeed = o.speed || 0.03;
          toAdd.push(compound);
          this.spinners.push({ def: o, body: compound, angle: 0 });
        } else if (o.type === 'paddleWheel') {
          const blades = o.blades || 6;
          const radius = o.radius || 110;
          const barCount = Math.max(2, Math.floor(blades / 2));
          const parts = [
            Bodies.circle(o.x, o.y, radius * 0.3, {
              isStatic: true,
              restitution: 0.55,
              friction: 0.01
            })
          ];
          for (let b = 0; b < barCount; b++) {
            parts.push(
              Bodies.rectangle(o.x, o.y, radius * 1.92, 14, {
                isStatic: true,
                angle: (b * Math.PI) / barCount,
                restitution: 0.65,
                friction: 0.01
              })
            );
          }
          const compound = Body.create({
            parts,
            isStatic: true,
            label: 'paddleWheel'
          });
          compound._spinnerSpeed = o.speed || 0.025;
          toAdd.push(compound);
          this.paddleWheels.push({ def: o, body: compound, angle: 0 });
        } else if (o.type === 'oscillator') {
          const body = Bodies.rectangle(o.x, o.y, o.w, o.h, {
            isStatic: true,
            angle: o.angle || 0,
            restitution: 0.55,
            friction: 0.01,
            label: 'oscillator'
          });
          toAdd.push(body);
          this.oscillators.push({
            def: o,
            body,
            baseX: o.x,
            baseY: o.y,
            lastX: o.x
          });
        } else if (o.type === 'boost') {
          const body = Bodies.rectangle(o.x, o.y, o.w, o.h, {
            isStatic: true,
            isSensor: true,
            angle: o.angle || 0,
            label: 'boost'
          });
          toAdd.push(body);
          this.boosts.push({ def: o, body });
        } else if (o.type === 'wind') {
          const body = Bodies.rectangle(o.x, o.y, o.w, o.h, {
            isStatic: true,
            isSensor: true,
            label: 'wind'
          });
          toAdd.push(body);
          this.winds.push({ def: o, body });
        } else if (o.type === 'conveyor') {
          const body = Bodies.rectangle(o.x, o.y, o.w, o.h || 22, {
            isStatic: true,
            angle: o.angle || 0,
            restitution: 0.35,
            friction: 0.04,
            label: 'conveyor'
          });
          body._conveyorDef = o;
          toAdd.push(body);
          this.conveyors.push({ def: o, body });
        } else if (o.type === 'seesaw') {
          const body = Bodies.rectangle(o.x, o.y, o.w, o.h || 18, {
            density: 0.0028,
            friction: 0.015,
            frictionAir: 0.025,
            restitution: 0.45,
            label: 'seesaw'
          });
          const constraint = Constraint.create({
            pointA: { x: o.x, y: o.y },
            bodyB: body,
            stiffness: 1,
            length: 0
          });
          toAdd.push(body, constraint);
          this.seesaws.push({
            def: o,
            body,
            constraint,
            maxAngle: o.maxAngle || 0.6
          });
        } else if (o.type === 'gate') {
          const doorW = (o.w || 220) / 2;
          const doorH = o.h || 22;
          const leftDoor = Bodies.rectangle(o.x - doorW / 2, o.y, doorW, doorH, {
            isStatic: true,
            restitution: 0.4,
            friction: 0.02,
            label: 'gate'
          });
          const rightDoor = Bodies.rectangle(o.x + doorW / 2, o.y, doorW, doorH, {
            isStatic: true,
            restitution: 0.4,
            friction: 0.02,
            label: 'gate'
          });
          toAdd.push(leftDoor, rightDoor);
          this.gates.push({
            def: o,
            leftDoor,
            rightDoor,
            doorW,
            openAmount: 0,
            isOpen: false
          });
        } else if (o.type === 'portal') {
          this.portals.push({
            id: i,
            def: o,
            flash: 0
          });
        } else if (o.type === 'breakable') {
          const hp = o.hp || 3;
          const body = Bodies.rectangle(o.x, o.y, o.w, o.h || 22, {
            isStatic: true,
            angle: o.angle || 0,
            restitution: 0.55,
            friction: 0.015,
            label: 'breakable'
          });
          const rec = {
            def: o,
            body,
            hp,
            maxHp: hp,
            broken: false,
            hitFlash: 0,
            lastHitMs: -999
          };
          body._breakable = rec;
          toAdd.push(body);
          this.breakables.push(rec);
        } else if (o.type === 'drum') {
          const radius = o.radius || 160;
          const segments = o.segments || 24;
          const thickness = o.thickness || 18;
          const openingSegments = o.openingSegments || 3;
          const half = Math.floor(segments / 2);
          const step = (Math.PI * 2) / segments;
          const segLen = 2 * radius * Math.sin(Math.PI / segments) + 3;
          const parts = [];

          for (let k = 0; k < segments; k++) {
            const inGap1 = k >= 0 && k < openingSegments;
            const inGap2 = k >= half && k < half + openingSegments;
            if (inGap1 || inGap2) continue;

            const theta = (k + 0.5) * step;
            parts.push(
              Bodies.rectangle(
                o.x + Math.cos(theta) * radius,
                o.y + Math.sin(theta) * radius,
                segLen,
                thickness,
                {
                  isStatic: true,
                  angle: theta + Math.PI / 2,
                  restitution: 0.45,
                  friction: 0.02
                }
              )
            );
          }

          // 2 symmetric inner agitator vanes at solid arc midpoints so marbles tumble without blocking exits
          let vaneAngles = [];
          if (o.innerVanes !== false) {
            const openingArc = openingSegments * step;
            const mid1 = (openingArc + Math.PI) / 2;
            const vaneLen = 20;
            const rVane = radius - thickness * 0.5 - vaneLen * 0.45;
            vaneAngles = [mid1, mid1 + Math.PI];
            for (let v = 0; v < vaneAngles.length; v++) {
              const va = vaneAngles[v];
              parts.push(
                Bodies.rectangle(
                  o.x + Math.cos(va) * rVane,
                  o.y + Math.sin(va) * rVane,
                  vaneLen,
                  11,
                  {
                    isStatic: true,
                    angle: va,
                    restitution: 0.5,
                    friction: 0.02
                  }
                )
              );
            }
          }

          const compound = Body.create({
            parts,
            isStatic: true,
            label: 'drum'
          });
          compound._drumSpeed = o.speed !== undefined ? o.speed : 0.022;
          toAdd.push(compound);
          this.drums.push({
            def: o,
            body: compound,
            radius,
            segments,
            thickness,
            openingSegments,
            vaneAngles,
            angle: 0,
            lastAnnounceMs: -9999
          });
        }
      }

      World.add(this.world, toAdd);
    }

    _spawnMarbles(marbleSpecs) {
      const { Bodies, World } = global.Matter;
      const count = marbleSpecs.length;
      if (count === 0) return;

      const r = this.computeMarbleRadius(count);
      this.marbleRadius = r;
      const area = this.map.spawnArea;
      const spacing = r * 2.35;
      const cols = Math.max(1, Math.floor(area.w / spacing));
      const startX = area.x + (area.w - (cols - 1) * spacing) / 2;

      const bodies = [];
      for (let i = 0; i < count; i++) {
        const spec = marbleSpecs[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const jitterX = (Math.random() - 0.5) * (r * 0.45);
        const jitterY = (Math.random() - 0.5) * (r * 0.35);
        const x = Math.max(36, Math.min(this.map.width - 36, startX + col * spacing + jitterX));
        const y = area.y + row * spacing + jitterY;

        const body = Bodies.circle(x, y, r, {
          restitution: 0.56,
          friction: 0.008,
          frictionAir: 0.0045,
          density: 0.0025,
          slop: 0.02,
          label: 'marble'
        });

        const marbleRecord = {
          id: spec.id,
          name: spec.name,
          color: spec.color,
          weight: spec.weight,
          radius: r,
          body,
          finished: false,
          finishOrder: null,
          finishTimeMs: null,
          removed: false,
          trail: [],
          lastCheckPos: { x, y },
          lastMovedAtMs: 0,
          skillFlash: 0,
          portalCooldownUntilMs: 0,
          usedTrapPortals: new Set()
        };

        body._marble = marbleRecord;
        this.marbles.push(marbleRecord);
        this.marbleMap.set(body.id, marbleRecord);
        bodies.push(body);
      }

      World.add(this.world, bodies);
    }

    _bindCollisions() {
      const { Events, Body, Vector } = global.Matter;

      Events.on(this.engine, 'collisionStart', (event) => {
        if (this.status !== 'running') return;
        const pairs = event.pairs;

        for (let i = 0; i < pairs.length; i++) {
          const pair = pairs[i];
          const a = pair.bodyA;
          const b = pair.bodyB;

          const marbleBody = a.label === 'marble' ? a : b.label === 'marble' ? b : null;
          const otherBody = marbleBody === a ? b : a;
          if (!marbleBody) continue;

          if (otherBody.label === 'bumper' && otherBody._bumperDef) {
            const dx = marbleBody.position.x - otherBody.position.x;
            const dy = marbleBody.position.y - otherBody.position.y;
            const len = Math.hypot(dx, dy) || 1;
            const forceMag = (otherBody._bumperDef.force || 0.065) * 0.58;
            Body.applyForce(marbleBody, marbleBody.position, {
              x: (dx / len) * forceMag,
              y: (dy / len) * forceMag - 0.0045
            });

            const bumperObj = this.bumpers.find((bp) => bp.body === otherBody);
            if (bumperObj) bumperObj.hitFlash = 1.0;

            if (this.callbacks.onBumperHit) {
              this.callbacks.onBumperHit(otherBody.position.x, otherBody.position.y);
            }
          } else if (otherBody.label === 'spinner' || otherBody.label === 'paddleWheel') {
            // Apply tangential kick from spinning blade
            const rx = marbleBody.position.x - otherBody.position.x;
            const ry = marbleBody.position.y - otherBody.position.y;
            const dist = Math.hypot(rx, ry) || 1;
            const w = otherBody._spinnerSpeed || 0.03;
            const tx = (-ry / dist) * Math.sign(w);
            const ty = (rx / dist) * Math.sign(w);
            const kick = Math.min(0.055, Math.abs(w) * dist * 0.012 + 0.015) * 0.58;
            Body.applyForce(marbleBody, marbleBody.position, {
              x: tx * kick,
              y: ty * kick - 0.004
            });
            if (this.callbacks.onHit) this.callbacks.onHit(0.6);
          } else if (otherBody.label === 'drum') {
            const speed = Vector.magnitude(marbleBody.velocity);
            if (speed > 1.8 && this.callbacks.onHit) {
              this.callbacks.onHit(Math.min(0.65, speed / 15));
            }
          } else if (otherBody.label === 'breakable' && otherBody._breakable && !otherBody._breakable.broken) {
            const rec = otherBody._breakable;
            if (this.simTimeMs - rec.lastHitMs >= 75) {
              rec.lastHitMs = this.simTimeMs;
              rec.hp -= 1;
              rec.hitFlash = 1.0;

              const bx = marbleBody.position.x;
              const by = marbleBody.position.y;
              const sparkCount = rec.hp <= 0 ? 14 : 4;
              for (let s = 0; s < sparkCount; s++) {
                this.effects.sparks.push({
                  x: bx,
                  y: by,
                  vx: (Math.random() - 0.5) * 4.2,
                  vy: (Math.random() - 0.5) * 4.2,
                  color: '#bae6fd',
                  life: 1.0
                });
              }

              if (rec.hp <= 0) {
                rec.broken = true;
                global.Matter.World.remove(this.world, rec.body);
                const hitter = marbleBody._marble;
                if (this.callbacks.onBreakableShatter) {
                  this.callbacks.onBreakableShatter(hitter, rec);
                }
                if (this.callbacks.onCommentary && hitter) {
                  this.callbacks.onCommentary(`💥 ${hitter.name} 유리 블록 파괴! 지름길 개방!`, 'cyan');
                }
              } else if (this.callbacks.onHit) {
                this.callbacks.onHit(0.75);
              }
            }
          } else if (
            otherBody.label === 'peg' ||
            otherBody.label === 'wall' ||
            otherBody.label === 'rect' ||
            otherBody.label === 'oscillator' ||
            otherBody.label === 'seesaw' ||
            otherBody.label === 'gate'
          ) {
            const speed = Vector.magnitude(marbleBody.velocity);
            if (speed > 2.2 && this.callbacks.onHit) {
              this.callbacks.onHit(Math.min(1, speed / 15));
            }
          }
        }
      });

      Events.on(this.engine, 'collisionActive', (event) => {
        if (this.status !== 'running') return;
        const pairs = event.pairs;
        for (let i = 0; i < pairs.length; i++) {
          const pair = pairs[i];
          const a = pair.bodyA;
          const b = pair.bodyB;
          const marbleBody = a.label === 'marble' ? a : b.label === 'marble' ? b : null;
          const otherBody = marbleBody === a ? b : a;
          if (!marbleBody || otherBody.label !== 'conveyor' || !otherBody._conveyorDef) continue;

          const def = otherBody._conveyorDef;
          const angle = def.angle || 0;
          const speed = def.speed || 2.5;
          const dirSign = Math.sign(speed) || 1;
          const ux = Math.cos(angle) * dirSign;
          const uy = Math.sin(angle) * dirSign;

          const forceMag = Math.abs(speed) * 0.0008 * marbleBody.mass;
          Body.applyForce(marbleBody, marbleBody.position, {
            x: ux * forceMag,
            y: uy * forceMag
          });

          // Gentle belt surface traction along tangent
          const curTangential = marbleBody.velocity.x * ux + marbleBody.velocity.y * uy;
          const targetSpeed = Math.abs(speed) * 2.1;
          if (curTangential < targetSpeed) {
            const boost = Math.min(0.65, (targetSpeed - curTangential) * 0.16);
            Body.setVelocity(marbleBody, {
              x: marbleBody.velocity.x + ux * boost,
              y: marbleBody.velocity.y + uy * boost
            });
          }
        }
      });
    }

    start() {
      if (this.marbles.length === 0) return false;
      this.status = 'running';
      return true;
    }

    pause() {
      if (this.status === 'running') {
        this.status = 'paused';
      }
    }

    resume() {
      if (this.status === 'paused') {
        this.status = 'running';
      }
    }

    setFastForward(active) {
      this.fastForward = Boolean(active);
    }

    updateOptions(partial) {
      Object.assign(this.options, partial || {});
    }

    getTargetRankClamped() {
      const total = Math.max(1, this.marbles.length);
      const raw = parseInt(this.options.targetRank, 10) || 1;
      return Math.max(1, Math.min(total, raw));
    }

    /**
     * Returns the marble currently closest to being the decisive target for camera tracking.
     */
    getTrackedMarble() {
      const active = this.marbles.filter((m) => !m.finished);
      if (active.length === 0) {
        return this.winnerMarbles[0] || this.finishedMarbles[0] || this.marbles[0] || null;
      }

      // Sort active marbles by Y descending (furthest down the track first)
      active.sort((a, b) => b.body.position.y - a.body.position.y);

      const mode = this.options.winnerMode;
      if (mode === 'last') {
        // Track the highest-up (last) marble
        return active[active.length - 1];
      }
      if (mode === 'rank') {
        const targetRank = this.getTargetRankClamped();
        const remainingNeeded = Math.max(1, targetRank - this.finishedMarbles.length);
        const idx = Math.min(active.length - 1, remainingNeeded - 1);
        return active[idx];
      }
      if (mode === 'topN') {
        // Track the active marble closest to claiming the next top-N spot
        return active[0];
      }
      // Default: 'first'
      return active[0];
    }

    /**
     * Resolves camera target based on explicit user camera mode ('auto' | 'leader' | 'last' | 'follow').
     */
    getMarbleByMode(cameraMode, followedMarbleId) {
      if (cameraMode === 'follow' && followedMarbleId) {
        const pinned = this.marbles.find((m) => m.id === followedMarbleId && !m.removed);
        if (pinned) return pinned;
        return null;
      }

      const active = this.marbles.filter((m) => !m.finished);
      if (active.length > 0 && (cameraMode === 'leader' || cameraMode === 'last')) {
        active.sort((a, b) => b.body.position.y - a.body.position.y);
        return cameraMode === 'last' ? active[active.length - 1] : active[0];
      }

      return this.getTrackedMarble();
    }

    /**
     * Checks if the deciding marble is right above the finish line to engage slow-motion.
     */
    isInSlowMotionZone() {
      if (this.status !== 'running' || this.fastForward) return false;
      const finishY = this.map.finishY;
      const mode = this.options.winnerMode;
      const active = this.marbles.filter((m) => !m.finished);
      if (active.length === 0) return false;

      if (mode === 'last') {
        if (active.length > 1) return false;
        const lastY = active[0].body.position.y;
        return lastY >= finishY - SLOW_MO_ZONE && lastY < finishY;
      }

      if (mode === 'rank') {
        const targetRank = this.getTargetRankClamped();
        if (this.finishedMarbles.length + 1 !== targetRank) return false;
        active.sort((a, b) => b.body.position.y - a.body.position.y);
        const y = active[0].body.position.y;
        return y >= finishY - SLOW_MO_ZONE && y < finishY;
      }

      if (mode === 'topN') {
        const n = this.getTargetRankClamped();
        if (this.finishedMarbles.length + 1 !== n) return false;
        active.sort((a, b) => b.body.position.y - a.body.position.y);
        const y = active[0].body.position.y;
        return y >= finishY - SLOW_MO_ZONE && y < finishY;
      }

      // 'first'
      if (this.finishedMarbles.length > 0) return false;
      active.sort((a, b) => b.body.position.y - a.body.position.y);
      const leaderY = active[0].body.position.y;
      return leaderY >= finishY - SLOW_MO_ZONE && leaderY < finishY;
    }

    stepFrame(realDeltaMs) {
      if (!this.engine) return;

      // Decay visual flashes even when paused/finished
      this._decayVisuals(realDeltaMs);

      if (this.status !== 'running') return;

      const clampedDelta = Math.min(50, Math.max(0, realDeltaMs));
      const targetScale = this.fastForward ? 2.0 : this.isInSlowMotionZone() ? 0.26 : 1.0;
      this.currentTimeScale += (targetScale - this.currentTimeScale) * 0.18;

      this.accumulator += clampedDelta * this.currentTimeScale;

      let substeps = 0;
      const maxSubsteps = 6;
      while (this.accumulator >= FIXED_DT && substeps < maxSubsteps) {
        this._fixedTick(FIXED_DT);
        this.accumulator -= FIXED_DT;
        substeps++;
      }
    }

    _decayVisuals(dtMs) {
      const factor = dtMs / 1000;
      for (let i = 0; i < this.bumpers.length; i++) {
        if (this.bumpers[i].hitFlash > 0) {
          this.bumpers[i].hitFlash = Math.max(0, this.bumpers[i].hitFlash - factor * 3.8);
        }
      }
      for (let i = 0; i < this.portals.length; i++) {
        if (this.portals[i].flash > 0) {
          this.portals[i].flash = Math.max(0, this.portals[i].flash - factor * 2.8);
        }
      }
      for (let i = 0; i < this.breakables.length; i++) {
        if (this.breakables[i].hitFlash > 0) {
          this.breakables[i].hitFlash = Math.max(0, this.breakables[i].hitFlash - factor * 4.0);
        }
      }
      for (let i = 0; i < this.effects.shockwaves.length; i++) {
        const sw = this.effects.shockwaves[i];
        sw.progress += factor * 2.2;
      }
      this.effects.shockwaves = this.effects.shockwaves.filter((sw) => sw.progress < 1);

      for (let i = 0; i < this.effects.sparks.length; i++) {
        const sp = this.effects.sparks[i];
        sp.x += sp.vx * factor * 60;
        sp.y += sp.vy * factor * 60;
        sp.life -= factor * 2.4;
      }
      this.effects.sparks = this.effects.sparks.filter((sp) => sp.life > 0);
    }

    _fixedTick(dt) {
      const { Engine, Body, Bounds, World } = global.Matter;

      this.simTimeMs += dt;
      const tSec = this.simTimeMs / 1000;

      // 1. Rotate spinners & paddleWheels
      for (let i = 0; i < this.spinners.length; i++) {
        const sp = this.spinners[i];
        sp.angle += sp.def.speed;
        Body.setAngle(sp.body, sp.angle);
        Body.setAngularVelocity(sp.body, sp.def.speed);
      }
      for (let i = 0; i < this.paddleWheels.length; i++) {
        const pw = this.paddleWheels[i];
        pw.angle += pw.def.speed;
        Body.setAngle(pw.body, pw.angle);
        Body.setAngularVelocity(pw.body, pw.def.speed);
      }
      for (let i = 0; i < this.drums.length; i++) {
        const dm = this.drums[i];
        const spd = dm.def.speed !== undefined ? dm.def.speed : 0.022;
        dm.angle += spd;
        Body.setAngle(dm.body, dm.angle);
        Body.setAngularVelocity(dm.body, spd);

        if (this.callbacks.onCommentary && this.simTimeMs - dm.lastAnnounceMs >= 5500) {
          const d = dm.def;
          const threshold = dm.radius * 0.72;
          const hasInside = this.marbles.some((m) => {
            if (m.finished || m.removed) return false;
            return Math.hypot(m.body.position.x - d.x, m.body.position.y - d.y) < threshold;
          });
          if (hasInside) {
            dm.lastAnnounceMs = this.simTimeMs;
            this.callbacks.onCommentary('🎡 회전 드럼 함정 진입! 뱅글뱅글 대혼전!', 'amber');
          }
        }
      }

      // 2. Move oscillators
      for (let i = 0; i < this.oscillators.length; i++) {
        const osc = this.oscillators[i];
        const nextX = osc.baseX + Math.sin(tSec * osc.def.speed + (osc.def.phase || 0)) * osc.def.rangeX;
        const vx = nextX - osc.lastX;
        osc.lastX = nextX;
        Body.setPosition(osc.body, { x: nextX, y: osc.baseY });
        Body.setVelocity(osc.body, { x: vx, y: 0 });
      }

      // 2b. Animate opening/closing regroup gates
      for (let i = 0; i < this.gates.length; i++) {
        const g = this.gates[i];
        const d = g.def;
        const cycleSec = d.cycleSec || 4.8;
        const openRatio = d.openRatio || 0.42;
        const openOffset = d.openOffset || 120;
        const u = ((tSec + (d.phase || 0)) % cycleSec) / cycleSec;
        const shouldOpen = u >= 1 - openRatio;
        const wasOpen = g.isOpen;
        g.isOpen = shouldOpen;

        if (!wasOpen && g.isOpen && this.callbacks.onCommentary) {
          const nearGate = this.marbles.some(
            (m) => !m.finished && m.body.position.y >= d.y - 260 && m.body.position.y <= d.y + 40
          );
          if (nearGate) {
            this.callbacks.onCommentary('🚪 셔터 게이트 개방! 대역전 찬스!', 'emerald');
          }
        }

        const targetOpen = shouldOpen ? 1 : 0;
        const stepOpen = dt / 260;
        if (g.openAmount < targetOpen) {
          g.openAmount = Math.min(1, g.openAmount + stepOpen);
        } else if (g.openAmount > targetOpen) {
          g.openAmount = Math.max(0, g.openAmount - stepOpen);
        }

        const prevLeftX = g.leftDoor.position.x;
        const prevRightX = g.rightDoor.position.x;
        const nextLeftX = d.x - g.doorW / 2 - g.openAmount * openOffset;
        const nextRightX = d.x + g.doorW / 2 + g.openAmount * openOffset;

        Body.setPosition(g.leftDoor, { x: nextLeftX, y: d.y });
        Body.setVelocity(g.leftDoor, { x: nextLeftX - prevLeftX, y: 0 });
        Body.setPosition(g.rightDoor, { x: nextRightX, y: d.y });
        Body.setVelocity(g.rightDoor, { x: nextRightX - prevRightX, y: 0 });
      }

      // 2c. Clamp seesaws and prevent dead-flat balance
      for (let i = 0; i < this.seesaws.length; i++) {
        const s = this.seesaws[i];
        const angle = s.body.angle;
        if (angle > s.maxAngle) {
          Body.setAngle(s.body, s.maxAngle);
          if (s.body.angularVelocity > 0) Body.setAngularVelocity(s.body, 0);
        } else if (angle < -s.maxAngle) {
          Body.setAngle(s.body, -s.maxAngle);
          if (s.body.angularVelocity < 0) Body.setAngularVelocity(s.body, 0);
        } else if (Math.abs(angle) < 0.05 && Math.abs(s.body.angularVelocity) < 0.004) {
          Body.setAngularVelocity(s.body, (angle >= 0 ? 1 : -1) * 0.005);
        }
      }

      // 3. Apply boost pads & wind updrafts (mass-normalized)
      for (let i = 0; i < this.boosts.length; i++) {
        const b = this.boosts[i];
        for (let mIdx = 0; mIdx < this.marbles.length; mIdx++) {
          const m = this.marbles[mIdx];
          if (m.removed) continue;
          if (Bounds.overlaps(b.body.bounds, m.body.bounds)) {
            const massScale = (m.body.mass / 1.33) * 0.5;
            Body.applyForce(m.body, m.body.position, {
              x: b.def.fx * massScale,
              y: b.def.fy * massScale
            });
          }
        }
      }

      for (let i = 0; i < this.winds.length; i++) {
        const w = this.winds[i];
        const d = w.def;
        const gust = Math.max(0.1, 0.45 + 0.65 * Math.sin(tSec * 2.5 + (d.phase || 0)));
        for (let mIdx = 0; mIdx < this.marbles.length; mIdx++) {
          const m = this.marbles[mIdx];
          if (m.removed) continue;
          if (Bounds.overlaps(w.body.bounds, m.body.bounds)) {
            const turbX = Math.sin(tSec * 4.8 + m.body.id * 1.7) * (d.turbulence || 0.0005) * 0.52;
            const fy = m.body.velocity.y > -4.0 ? (d.fy || -0.0024) * 0.44 * gust : 0;
            Body.applyForce(m.body, m.body.position, {
              x: ((d.fx || 0) * 0.52 + turbX) * m.body.mass,
              y: fy * m.body.mass
            });
          }
        }
      }

      // 4. Advance Matter physics
      Engine.update(this.engine, dt);

      // 5. Clamp velocities & bounds, update trails, detect finish crossings
      const finishY = this.map.finishY;
      for (let i = 0; i < this.marbles.length; i++) {
        const m = this.marbles[i];
        if (m.removed) continue;

        const body = m.body;
        const vx = body.velocity.x;
        const vy = body.velocity.y;
        const speed = Math.hypot(vx, vy);
        if (speed > MAX_SPEED) {
          const scale = MAX_SPEED / speed;
          Body.setVelocity(body, { x: vx * scale, y: vy * scale });
        }

        // Safety horizontal clamp in case of high-speed corner glitch
        if (body.position.x < m.radius || body.position.x > this.map.width - m.radius) {
          const clampedX = Math.max(m.radius + 4, Math.min(this.map.width - m.radius - 4, body.position.x));
          Body.setPosition(body, { x: clampedX, y: body.position.y });
          Body.setVelocity(body, { x: -body.velocity.x * 0.5, y: body.velocity.y });
        }

        // Record short motion trail
        m.trail.push({ x: body.position.x, y: body.position.y });
        if (m.trail.length > 7) m.trail.shift();

        if (m.skillFlash > 0) {
          m.skillFlash = Math.max(0, m.skillFlash - 0.03);
        }

        // Finish line check
        if (!m.finished && body.position.y >= finishY) {
          m.finished = true;
          m.finishOrder = this.finishedMarbles.length + 1;
          m.finishTimeMs = this.simTimeMs;
          this.finishedMarbles.push(m);

          if (this.callbacks.onFinishCross) {
            this.callbacks.onFinishCross(m);
          }
          this._evaluateWinCondition();
        }

        // Remove marble from physics world well after crossing so large crowds don't pile back up
        if (m.finished && !m.removed && body.position.y > finishY + FINISH_REMOVE_OFFSET) {
          m.removed = true;
          World.remove(this.world, body);
        }
      }

      // 5b. Warp Portals
      for (let i = 0; i < this.portals.length; i++) {
        const p = this.portals[i];
        const d = p.def;
        const triggerR = d.r || 26;
        for (let mIdx = 0; mIdx < this.marbles.length; mIdx++) {
          const m = this.marbles[mIdx];
          if (m.finished || m.removed) continue;
          if (this.simTimeMs < m.portalCooldownUntilMs) continue;
          if (d.isTrap && m.usedTrapPortals.has(p.id)) continue;

          const dist = Math.hypot(m.body.position.x - d.x, m.body.position.y - d.y);
          if (dist <= triggerR + m.radius * 0.55) {
            m.portalCooldownUntilMs = this.simTimeMs + (d.cooldownMs || 3200);
            if (d.isTrap) m.usedTrapPortals.add(p.id);

            const entryX = m.body.position.x;
            const entryY = m.body.position.y;
            const destX = Math.max(40, Math.min(this.map.width - 40, d.destX + (Math.random() - 0.5) * 16));
            const destY = d.destY;

            Body.setPosition(m.body, { x: destX, y: destY });
            Body.setVelocity(m.body, { x: (Math.random() - 0.5) * 2.5, y: 1.8 });
            m.trail = [];
            m.lastCheckPos = { x: destX, y: destY };
            m.lastMovedAtMs = this.simTimeMs;
            p.flash = 1.0;

            const sparkColor = d.isTrap ? '#e879f9' : '#22d3ee';
            for (let s = 0; s < 7; s++) {
              this.effects.sparks.push({
                x: entryX,
                y: entryY,
                vx: (Math.random() - 0.5) * 3.4,
                vy: (Math.random() - 0.5) * 3.4,
                color: sparkColor,
                life: 1.0
              });
              this.effects.sparks.push({
                x: destX,
                y: destY,
                vx: (Math.random() - 0.5) * 3.4,
                vy: (Math.random() - 0.5) * 3.4,
                color: sparkColor,
                life: 1.0
              });
            }

            if (this.callbacks.onPortal) {
              this.callbacks.onPortal(m, p);
            }
            if (this.callbacks.onCommentary) {
              const msg = d.isTrap
                ? `🌀 ${m.name} 역주행 포털 함정!`
                : `🌀 ${m.name} 지름길 워프 성공!`;
              this.callbacks.onCommentary(msg, d.isTrap ? 'pink' : 'cyan');
            }
          }
        }
      }

      // 6. Shockwave skill bursts
      if (this.options.skillsEnabled && this.status === 'running') {
        this._maybeTriggerShockwave();
      }

      // 7. Anti-stuck check every 400ms
      if (this.simTimeMs - this.lastStuckCheckMs >= 400) {
        this.lastStuckCheckMs = this.simTimeMs;
        this._checkStuckMarbles();
      }

      // 8. Zone checkpoint detection for tracked marble
      if (this.map.zones && this.map.zones.length > 0 && this.status === 'running') {
        const tracked = this.getTrackedMarble();
        if (tracked) {
          const py = tracked.body.position.y;
          let zIdx = 0;
          for (let i = 0; i < this.map.zones.length; i++) {
            if (py >= this.map.zones[i].y) zIdx = i;
          }
          if (zIdx > this.currentZoneIndex) {
            this.currentZoneIndex = zIdx;
            if (this.callbacks.onZoneEnter) {
              this.callbacks.onZoneEnter(this.map.zones[zIdx], zIdx);
            }
          }
        }
      }

      // 9. Live commentary: lead changes & finish slow-motion
      if (this.status === 'running' && this.callbacks.onCommentary) {
        if (this.simTimeMs > 1500 && this.finishedMarbles.length === 0) {
          let leader = null;
          for (let i = 0; i < this.marbles.length; i++) {
            const m = this.marbles[i];
            if (!m.finished && (!leader || m.body.position.y > leader.body.position.y)) {
              leader = m;
            }
          }
          if (leader && leader.body.position.y > 400 && leader.name !== this.lastLeaderName) {
            if (this.lastLeaderName && this.simTimeMs - this.lastLeadAnnounceMs >= 2000) {
              this.callbacks.onCommentary(`🔥 ${leader.name} 선두 탈환!`, 'gold');
              this.lastLeadAnnounceMs = this.simTimeMs;
            }
            this.lastLeaderName = leader.name;
          }
        }

        if (!this.slowMoAnnounced && this.isInSlowMotionZone()) {
          this.slowMoAnnounced = true;
          this.callbacks.onCommentary('🏁 결승선 눈앞! 최후의 승부!', 'gold');
        }
      }
    }

    _maybeTriggerShockwave() {
      if (this.simTimeMs - this.lastSkillAtMs < this.nextSkillDelayMs) return;

      const active = this.marbles.filter((m) => !m.finished && m.body.position.y > 260);
      if (active.length < 2) return;

      this.lastSkillAtMs = this.simTimeMs;
      this.nextSkillDelayMs = 1500 + Math.random() * 1200;

      // Prefer marbles with nearby neighbors so shockwaves cause exciting flips
      const caster = active[Math.floor(Math.random() * active.length)];
      const cx = caster.body.position.x;
      const cy = caster.body.position.y;
      caster.skillFlash = 1.0;

      const { Body } = global.Matter;
      let affected = 0;

      for (let i = 0; i < active.length; i++) {
        const target = active[i];
        if (target === caster) continue;
        const dx = target.body.position.x - cx;
        const dy = target.body.position.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist <= SHOCKWAVE_RADIUS) {
          const falloff = 1 - dist / SHOCKWAVE_RADIUS;
          const strength = 0.045 * (0.45 + falloff * 0.85);
          Body.applyForce(target.body, target.body.position, {
            x: (dx / dist) * strength,
            y: (dy / dist) * strength - 0.012
          });
          affected++;
        }
      }

      // Give caster a subtle recoil boost too
      Body.applyForce(caster.body, caster.body.position, {
        x: (Math.random() - 0.5) * 0.025,
        y: -0.015
      });

      this.effects.shockwaves.push({
        x: cx,
        y: cy,
        radius: SHOCKWAVE_RADIUS,
        color: caster.color,
        progress: 0
      });

      if (this.callbacks.onSkill) {
        this.callbacks.onSkill(caster, affected);
      }
      if (affected >= 1 && this.callbacks.onCommentary) {
        this.callbacks.onCommentary(`⚡ ${caster.name} 충격파 발동! ${affected}명 튕겨나감!`, 'cyan');
      }
    }

    _checkStuckMarbles() {
      const { Body } = global.Matter;
      for (let i = 0; i < this.marbles.length; i++) {
        const m = this.marbles[i];
        if (m.finished || m.removed) continue;

        const pos = m.body.position;
        const moved = Math.hypot(pos.x - m.lastCheckPos.x, pos.y - m.lastCheckPos.y);

        if (moved >= 6) {
          m.lastCheckPos = { x: pos.x, y: pos.y };
          m.lastMovedAtMs = this.simTimeMs;
        } else if (this.simTimeMs - m.lastMovedAtMs >= 1300) {
          // Give stuck marble an escape kick
          const dir = pos.x < this.map.width / 2 ? 1 : -1;
          Body.applyForce(m.body, pos, {
            x: dir * (0.016 + Math.random() * 0.014),
            y: -0.018
          });
          m.lastMovedAtMs = this.simTimeMs;
          m.lastCheckPos = { x: pos.x, y: pos.y };

          for (let s = 0; s < 5; s++) {
            this.effects.sparks.push({
              x: pos.x,
              y: pos.y,
              vx: (Math.random() - 0.5) * 3,
              vy: (Math.random() - 0.5) * 3,
              color: m.color,
              life: 1
            });
          }
        }
      }
    }

    _evaluateWinCondition() {
      if (this.status === 'finished') return;

      const total = this.marbles.length;
      const finishedCount = this.finishedMarbles.length;
      const mode = this.options.winnerMode;

      if (mode === 'first') {
        if (finishedCount >= 1) {
          this.winnerMarbles = [this.finishedMarbles[0]];
          this._finishRace();
        }
      } else if (mode === 'last') {
        if (finishedCount >= total) {
          this.winnerMarbles = [this.finishedMarbles[total - 1]];
          this._finishRace();
        }
      } else if (mode === 'rank') {
        const rank = this.getTargetRankClamped();
        if (finishedCount >= rank) {
          this.winnerMarbles = [this.finishedMarbles[rank - 1]];
          this._finishRace();
        }
      } else if (mode === 'topN') {
        const n = this.getTargetRankClamped();
        if (finishedCount >= n) {
          this.winnerMarbles = this.finishedMarbles.slice(0, n);
          this._finishRace();
        }
      }
    }

    _finishRace() {
      this.status = 'finished';
      if (this.callbacks.onWinner) {
        this.callbacks.onWinner(this.winnerMarbles, this.getFullStandings());
      }
    }

    /**
     * Returns live standings combining finished marbles and active marbles sorted by progress.
     */
    getFullStandings() {
      const active = this.marbles
        .filter((m) => !m.finished)
        .sort((a, b) => b.body.position.y - a.body.position.y);

      return this.finishedMarbles.concat(active);
    }
  }

  NS.Engine = {
    RouletteEngine
  };
})(window);
