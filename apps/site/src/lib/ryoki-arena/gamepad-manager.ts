// SPDX-License-Identifier: Apache-2.0
import type { GamepadFamily, GamepadSnapshot } from "./types";

export interface GamepadCombatFrame {
  connected: boolean;
  snapshot: GamepadSnapshot;
  moveX: number; // -1..1 deadzone-filtered
  moveY: number; // -1..1 deadzone-filtered
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  lightPressed: boolean;
  mediumPressed: boolean;
  heavyPressed: boolean;
  specialPressed: boolean;
  ultimatePressed: boolean;
  jumpPressed: boolean;
  guardHeld: boolean;
  guardJustPressed: boolean;
  chargeHeld: boolean;
  superDashPressed: boolean;
  transformPressed: boolean;
  flyTogglePressed: boolean;
  sprintHeld: boolean;
  pausePressed: boolean;
  anyActivity: boolean;
}

export function detectGamepadFamily(id: string): GamepadFamily {
  const low = id.toLowerCase();
  if (
    low.includes("dualsense") ||
    low.includes("dualshock") ||
    low.includes("playstation") ||
    low.includes("054c") ||
    low.includes("ps4") ||
    low.includes("ps5")
  ) {
    return "playstation";
  }
  if (
    low.includes("nintendo") ||
    low.includes("switch") ||
    low.includes("pro controller") ||
    low.includes("joy-con") ||
    low.includes("057e")
  ) {
    return "nintendo";
  }
  if (
    low.includes("xbox") ||
    low.includes("xinput") ||
    low.includes("045e") ||
    low.includes("microsoft")
  ) {
    return "xbox";
  }
  return "generic";
}

export function gamepadButtonLabels(family: GamepadFamily): {
  jump: string;
  light: string;
  medium: string;
  heavy: string;
  guard: string;
  special: string;
  dash: string;
  charge: string;
  ultimate: string;
  transform: string;
  fly: string;
  pause: string;
} {
  if (family === "playstation") {
    return {
      jump: "Croix",
      light: "Carre",
      medium: "Triangle",
      heavy: "Rond",
      guard: "L1",
      special: "R1",
      dash: "L2",
      charge: "R2",
      ultimate: "L1+R1 / R3",
      transform: "Share / Haut",
      fly: "L3",
      pause: "Options",
    };
  }
  if (family === "nintendo") {
    return {
      jump: "B",
      light: "Y",
      medium: "X",
      heavy: "A",
      guard: "L",
      special: "R",
      dash: "ZL",
      charge: "ZR",
      ultimate: "L+R / R3",
      transform: "- / Haut",
      fly: "L3",
      pause: "+",
    };
  }
  return {
    jump: "A",
    light: "X",
    medium: "Y",
    heavy: "B",
    guard: "LB",
    special: "RB",
    dash: "LT",
    charge: "RT",
    ultimate: "LB+RB / R3",
    transform: "View / Haut",
    fly: "L3",
    pause: "Start",
  };
}

const DEADZONE = 0.24;

function applyDeadzone(v: number): number {
  if (Math.abs(v) < DEADZONE) return 0;
  return (v - Math.sign(v) * DEADZONE) / (1 - DEADZONE);
}

/**
 * Polls the browser HTML5 Gamepad API (Standard Gamepad layout) with edge detection and haptic rumble.
 */
export class GamepadManager {
  private prevButtons = new Map<number, boolean[]>();
  private activeSource: "keyboard" | "gamepad" | "touch" = "keyboard";
  private lastConnectedPadIndex: number | null = null;
  private onConnectBound: ((e: GamepadEvent) => void) | null = null;
  private onDisconnectBound: ((e: GamepadEvent) => void) | null = null;
  private listeners = new Set<(snap: GamepadSnapshot) => void>();

  public attach(): void {
    if (typeof window === "undefined" || this.onConnectBound) return;
    this.onConnectBound = (e: GamepadEvent) => {
      this.lastConnectedPadIndex = e.gamepad.index;
      this.activeSource = "gamepad";
      this.emit();
    };
    this.onDisconnectBound = (e: GamepadEvent) => {
      this.prevButtons.delete(e.gamepad.index);
      if (this.lastConnectedPadIndex === e.gamepad.index) {
        this.lastConnectedPadIndex = null;
      }
      this.emit();
    };
    window.addEventListener("gamepadconnected", this.onConnectBound);
    window.addEventListener("gamepaddisconnected", this.onDisconnectBound);
  }

  public detach(): void {
    if (typeof window === "undefined") return;
    if (this.onConnectBound) {
      window.removeEventListener("gamepadconnected", this.onConnectBound);
      this.onConnectBound = null;
    }
    if (this.onDisconnectBound) {
      window.removeEventListener("gamepaddisconnected", this.onDisconnectBound);
      this.onDisconnectBound = null;
    }
  }

  public subscribe(fn: (snap: GamepadSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  public setActiveInput(src: "keyboard" | "gamepad" | "touch"): void {
    if (this.activeSource !== src) {
      this.activeSource = src;
      this.emit();
    }
  }

  private pickPad(): Gamepad | null {
    if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
      return null;
    }
    const pads = navigator.getGamepads();
    if (!pads) return null;
    if (this.lastConnectedPadIndex !== null) {
      const preferred = pads[this.lastConnectedPadIndex];
      if (preferred && preferred.connected) return preferred;
    }
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        this.lastConnectedPadIndex = p.index;
        return p;
      }
    }
    return null;
  }

  public getSnapshot(): GamepadSnapshot {
    const pad = this.pickPad();
    if (!pad) {
      return {
        connected: false,
        name: "",
        family: "generic",
        index: null,
        activeInput: this.activeSource,
      };
    }
    return {
      connected: true,
      name: pad.id.replace(/\s*\(STANDARD GAMEPAD.*?\)/i, "").slice(0, 36),
      family: detectGamepadFamily(pad.id),
      index: pad.index,
      activeInput: this.activeSource,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) fn(snap);
  }

  public pollCombat(): GamepadCombatFrame {
    const pad = this.pickPad();
    const snap = this.getSnapshot();
    if (!pad) {
      return {
        connected: false,
        snapshot: snap,
        moveX: 0,
        moveY: 0,
        left: false,
        right: false,
        up: false,
        down: false,
        lightPressed: false,
        mediumPressed: false,
        heavyPressed: false,
        specialPressed: false,
        ultimatePressed: false,
        jumpPressed: false,
        guardHeld: false,
        guardJustPressed: false,
        chargeHeld: false,
        superDashPressed: false,
        transformPressed: false,
        flyTogglePressed: false,
        sprintHeld: false,
        pausePressed: false,
        anyActivity: false,
      };
    }

    const prev = this.prevButtons.get(pad.index) ?? [];
    const cur = pad.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.45)));
    const isHeld = (idx: number) => Boolean(cur[idx]);
    const justPressed = (idx: number) => Boolean(cur[idx] && !prev[idx]);
    this.prevButtons.set(pad.index, cur);

    const axX = applyDeadzone(pad.axes[0] ?? 0);
    const axY = applyDeadzone(pad.axes[1] ?? 0);
    const dUp = isHeld(12);
    const dDown = isHeld(13);
    const dLeft = isHeld(14);
    const dRight = isHeld(15);

    const moveX = dLeft ? -1 : dRight ? 1 : axX;
    const moveY = dUp ? -1 : dDown ? 1 : axY;

    const lbHeld = isHeld(4);
    const rbHeld = isHeld(5);
    const lbJust = justPressed(4);
    const rbJust = justPressed(5);
    const ltJust = justPressed(6);
    const rtHeld = isHeld(7);

    // Ultimate: LB+RB chord OR R3 click (button 11)
    const chordUlt = (lbHeld && rbJust) || (rbHeld && lbJust);
    const ultimatePressed = chordUlt || justPressed(11);

    const lightPressed = justPressed(2); // X / Square
    const mediumPressed = justPressed(3); // Y / Triangle
    const heavyPressed = justPressed(1); // B / Circle
    const jumpPressed = justPressed(0); // A / Cross
    const specialPressed = !chordUlt && rbJust; // RB / R1
    const guardHeld = lbHeld; // LB / L1
    const guardJustPressed = !chordUlt && lbJust;
    const superDashPressed = ltJust; // LT / L2
    const chargeHeld = rtHeld; // RT / R2
    const transformPressed = justPressed(8) || justPressed(12); // Select/Share or D-Pad Up
    const flyTogglePressed = justPressed(10); // L3 click
    const sprintHeld = Math.abs(moveX) > 0.88;
    const pausePressed = justPressed(9); // Start / Options

    const anyActivity = Math.abs(moveX) > 0.1 || Math.abs(moveY) > 0.1 || cur.some(Boolean);

    if (anyActivity && this.activeSource !== "gamepad") {
      this.activeSource = "gamepad";
      this.emit();
    }

    return {
      connected: true,
      snapshot: { ...snap, activeInput: this.activeSource },
      moveX,
      moveY,
      left: moveX < -0.15,
      right: moveX > 0.15,
      up: moveY < -0.35,
      down: moveY > 0.35,
      lightPressed,
      mediumPressed,
      heavyPressed,
      specialPressed,
      ultimatePressed,
      jumpPressed,
      guardHeld,
      guardJustPressed,
      chargeHeld,
      superDashPressed,
      transformPressed,
      flyTogglePressed,
      sprintHeld,
      pausePressed,
      anyActivity,
    };
  }

  public rumble(durationMs: number, weakMagnitude: number, strongMagnitude: number): void {
    const pad = this.pickPad();
    if (!pad) return;
    const actuator = (
      pad as unknown as {
        vibrationActuator?: {
          playEffect?: (
            type: string,
            params: {
              startDelay: number;
              duration: number;
              weakMagnitude: number;
              strongMagnitude: number;
            },
          ) => Promise<void>;
        };
      }
    ).vibrationActuator;
    if (actuator && typeof actuator.playEffect === "function") {
      void actuator
        .playEffect("dual-rumble", {
          startDelay: 0,
          duration: Math.max(30, Math.min(600, durationMs)),
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        })
        .catch(() => undefined);
    }
  }
}

export const sharedGamepadManager = new GamepadManager();
