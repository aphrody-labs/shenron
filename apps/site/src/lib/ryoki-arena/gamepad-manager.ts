// SPDX-License-Identifier: Apache-2.0
import type { BindableAction, ControlBindings, GamepadFamily, GamepadSnapshot } from "./types";

const BINDINGS_STORAGE_KEY = "dragon_pixel_control_bindings_v1";

export const DEFAULT_CONTROL_BINDINGS: ControlBindings = {
  keyboard: {
    light: "KeyJ",
    medium: "KeyK",
    heavy: "KeyL",
    special: "KeyI",
    ultimate: "KeyO",
    guard: "ShiftLeft",
    charge: "KeyU",
    superDash: "KeyE",
    assist: "KeyR",
    transform: "KeyT",
    flyToggle: "KeyF",
  },
  gamepad: {
    light: 2, // X / Square
    medium: 3, // Y / Triangle
    heavy: 1, // B / Circle
    special: 5, // RB / R1
    ultimate: 11, // R3 (LB+RB chord also triggers Ultimate)
    guard: 4, // LB / L1
    charge: 7, // RT / R2
    superDash: 6, // LT / L2
    assist: 13, // D-Pad Down
    transform: 8, // Select / Share (D-Pad Up also works)
    flyToggle: 10, // L3
  },
};

export function loadControlBindings(): ControlBindings {
  if (typeof window === "undefined") return DEFAULT_CONTROL_BINDINGS;
  try {
    const raw = window.localStorage.getItem(BINDINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_CONTROL_BINDINGS;
    const parsed = JSON.parse(raw) as Partial<ControlBindings>;
    return {
      keyboard: { ...DEFAULT_CONTROL_BINDINGS.keyboard, ...parsed.keyboard },
      gamepad: { ...DEFAULT_CONTROL_BINDINGS.gamepad, ...parsed.gamepad },
    };
  } catch {
    return DEFAULT_CONTROL_BINDINGS;
  }
}

export function saveControlBindings(bindings: ControlBindings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BINDINGS_STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // ignore storage quota errors
  }
}

export function resetControlBindings(): ControlBindings {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(BINDINGS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return DEFAULT_CONTROL_BINDINGS;
}

export function formatKeyCodeLabel(code: string): string {
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code === "ShiftLeft" || code === "ShiftRight") return "Shift";
  if (code === "Space") return "Espace";
  return code;
}

export function formatGamepadButtonIndex(index: number, family: GamepadFamily): string {
  const map: Record<GamepadFamily, Record<number, string>> = {
    xbox: {
      0: "A",
      1: "B",
      2: "X",
      3: "Y",
      4: "LB",
      5: "RB",
      6: "LT",
      7: "RT",
      8: "View",
      9: "Start",
      10: "L3",
      11: "R3",
      12: "D-Haut",
      13: "D-Bas",
      14: "D-Gauche",
      15: "D-Droite",
    },
    playstation: {
      0: "Croix",
      1: "Rond",
      2: "Carré",
      3: "Triangle",
      4: "L1",
      5: "R1",
      6: "L2",
      7: "R2",
      8: "Share",
      9: "Options",
      10: "L3",
      11: "R3",
      12: "D-Haut",
      13: "D-Bas",
      14: "D-Gauche",
      15: "D-Droite",
    },
    nintendo: {
      0: "B",
      1: "A",
      2: "Y",
      3: "X",
      4: "L",
      5: "R",
      6: "ZL",
      7: "ZR",
      8: "-",
      9: "+",
      10: "L3",
      11: "R3",
      12: "D-Haut",
      13: "D-Bas",
      14: "D-Gauche",
      15: "D-Droite",
    },
    generic: {
      0: "Btn 0",
      1: "Btn 1",
      2: "Btn 2",
      3: "Btn 3",
      4: "L1",
      5: "R1",
      6: "L2",
      7: "R2",
      8: "Select",
      9: "Start",
      10: "L3",
      11: "R3",
      12: "D-Haut",
      13: "D-Bas",
      14: "D-Gauche",
      15: "D-Droite",
    },
  };
  return map[family][index] ?? `Btn ${index}`;
}

export interface GamepadCombatFrame {
  connected: boolean;
  snapshot: GamepadSnapshot;
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  lightPressed: boolean;
  mediumPressed: boolean;
  heavyPressed: boolean;
  heavyHeld: boolean;
  specialPressed: boolean;
  ultimatePressed: boolean;
  jumpPressed: boolean;
  guardHeld: boolean;
  guardJustPressed: boolean;
  chargeHeld: boolean;
  superDashPressed: boolean;
  assistPressed: boolean;
  transformPressed: boolean;
  flyTogglePressed: boolean;
  grabPressed: boolean;
  tauntPressed: boolean;
  sprintHeld: boolean;
  pausePressed: boolean;
  anyActivity: boolean;
}

export interface MenuNavEvent {
  left: boolean;
  right: boolean;
  confirm: boolean;
  cancel: boolean;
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

export function gamepadButtonLabels(
  family: GamepadFamily,
  bindings: ControlBindings["gamepad"] = DEFAULT_CONTROL_BINDINGS.gamepad,
): {
  jump: string;
  light: string;
  medium: string;
  heavy: string;
  guard: string;
  special: string;
  dash: string;
  charge: string;
  assist: string;
  ultimate: string;
  transform: string;
  fly: string;
  pause: string;
} {
  return {
    jump: formatGamepadButtonIndex(0, family),
    light: formatGamepadButtonIndex(bindings.light, family),
    medium: formatGamepadButtonIndex(bindings.medium, family),
    heavy: formatGamepadButtonIndex(bindings.heavy, family),
    guard: formatGamepadButtonIndex(bindings.guard, family),
    special: formatGamepadButtonIndex(bindings.special, family),
    dash: formatGamepadButtonIndex(bindings.superDash, family),
    charge: formatGamepadButtonIndex(bindings.charge, family),
    assist: formatGamepadButtonIndex(bindings.assist, family),
    ultimate: `${formatGamepadButtonIndex(bindings.guard, family)}+${formatGamepadButtonIndex(bindings.special, family)} / ${formatGamepadButtonIndex(bindings.ultimate, family)}`,
    transform: formatGamepadButtonIndex(bindings.transform, family),
    fly: formatGamepadButtonIndex(bindings.flyToggle, family),
    pause: formatGamepadButtonIndex(9, family),
  };
}

const DEADZONE = 0.24;

function applyDeadzone(v: number): number {
  if (Math.abs(v) < DEADZONE) return 0;
  return (v - Math.sign(v) * DEADZONE) / (1 - DEADZONE);
}

export class GamepadManager {
  private prevButtons = new Map<number, boolean[]>();
  private menuPrevButtons: boolean[] = [];
  private activeSource: "keyboard" | "gamepad" | "touch" = "keyboard";
  private hapticsEnabled = true;
  private onConnectBound: ((e: GamepadEvent) => void) | null = null;

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }
  private onDisconnectBound: ((e: GamepadEvent) => void) | null = null;
  private listeners = new Set<(snap: GamepadSnapshot) => void>();

  public attach(): void {
    if (typeof window === "undefined" || this.onConnectBound) return;
    this.onConnectBound = () => {
      this.activeSource = "gamepad";
      this.emit();
    };
    this.onDisconnectBound = (e: GamepadEvent) => {
      this.prevButtons.delete(e.gamepad.index);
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

  private getConnectedPads(): Gamepad[] {
    if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
      return [];
    }
    const pads = navigator.getGamepads();
    if (!pads) return [];
    const out: Gamepad[] = [];
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) out.push(p);
    }
    return out;
  }

  public getSnapshot(): GamepadSnapshot {
    const pads = this.getConnectedPads();
    const pad = pads[0] ?? null;
    if (!pad) {
      return {
        connected: false,
        connectedCount: 0,
        name: "",
        family: "generic",
        index: null,
        activeInput: this.activeSource,
      };
    }
    return {
      connected: true,
      connectedCount: pads.length,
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

  /**
   * Detects the first pressed button index on controller 0 (used by the Remapper UI).
   */
  public detectAnyButtonPress(): number | null {
    const pad = this.getConnectedPads()[0];
    if (!pad) return null;
    for (let i = 0; i < pad.buttons.length; i++) {
      const b = pad.buttons[i];
      if (b && (b.pressed || b.value > 0.6)) return i;
    }
    return null;
  }

  /**
   * Polls D-Pad / A / B for Hub / Menu navigation.
   */
  public pollMenuNav(): MenuNavEvent {
    const pad = this.getConnectedPads()[0];
    if (!pad) return { left: false, right: false, confirm: false, cancel: false };
    const cur = pad.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.5)));
    const prev = this.menuPrevButtons;
    this.menuPrevButtons = cur;
    const jp = (idx: number) => Boolean(cur[idx] && !prev[idx]);
    return {
      left: jp(14),
      right: jp(15),
      confirm: jp(0),
      cancel: jp(1),
    };
  }

  public pollCombat(
    slotIndex = 0,
    bindings: ControlBindings["gamepad"] = DEFAULT_CONTROL_BINDINGS.gamepad,
  ): GamepadCombatFrame {
    const pads = this.getConnectedPads();
    const pad = pads[slotIndex] ?? null;
    const snap = this.getSnapshot();
    if (!pad) {
      return {
        connected: false,
        snapshot: snap,
        moveX: 0,
        moveY: 0,
        aimX: 0,
        aimY: 0,
        left: false,
        right: false,
        up: false,
        down: false,
        lightPressed: false,
        mediumPressed: false,
        heavyPressed: false,
        heavyHeld: false,
        specialPressed: false,
        ultimatePressed: false,
        jumpPressed: false,
        guardHeld: false,
        guardJustPressed: false,
        chargeHeld: false,
        superDashPressed: false,
        assistPressed: false,
        transformPressed: false,
        flyTogglePressed: false,
        grabPressed: false,
        tauntPressed: false,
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
    const aimX = applyDeadzone(pad.axes[2] ?? 0);
    const aimY = applyDeadzone(pad.axes[3] ?? 0);
    const dUp = isHeld(12);
    const dDown = isHeld(13);
    const dLeft = isHeld(14);
    const dRight = isHeld(15);

    const moveX = dLeft ? -1 : dRight ? 1 : axX;
    const moveY = dUp ? -1 : dDown ? 1 : axY;

    const lbHeld = isHeld(bindings.guard);
    const rbHeld = isHeld(bindings.special);
    const lbJust = justPressed(bindings.guard);
    const rbJust = justPressed(bindings.special);
    const chordUlt = (lbHeld && rbJust) || (rbHeld && lbJust);
    const ultimatePressed = chordUlt || justPressed(bindings.ultimate);

    const lightPressed = justPressed(bindings.light);
    const mediumPressed = justPressed(bindings.medium);
    const heavyPressed = justPressed(bindings.heavy);
    const heavyHeld = isHeld(bindings.heavy);
    const jumpPressed = justPressed(0);
    const specialPressed = !chordUlt && rbJust;
    const guardHeld = lbHeld;
    const guardJustPressed = !chordUlt && lbJust;
    const superDashPressed = justPressed(bindings.superDash);
    const chargeHeld = isHeld(bindings.charge);
    const assistPressed = justPressed(bindings.assist);
    const transformPressed = justPressed(bindings.transform) || justPressed(12);
    const flyTogglePressed = justPressed(bindings.flyToggle);
    const grabPressed = lbHeld && lightPressed;
    const tauntPressed = justPressed(14) || justPressed(15);
    const sprintHeld = Math.abs(moveX) > 0.88;
    const pausePressed = justPressed(9);

    const anyActivity =
      Math.abs(moveX) > 0.1 ||
      Math.abs(moveY) > 0.1 ||
      Math.abs(aimX) > 0.15 ||
      Math.abs(aimY) > 0.15 ||
      cur.some(Boolean);
    if (anyActivity && slotIndex === 0 && this.activeSource !== "gamepad") {
      this.activeSource = "gamepad";
      this.emit();
    }

    return {
      connected: true,
      snapshot: { ...snap, activeInput: this.activeSource },
      moveX,
      moveY,
      aimX,
      aimY,
      left: moveX < -0.15,
      right: moveX > 0.15,
      up: moveY < -0.35,
      down: moveY > 0.35,
      lightPressed,
      mediumPressed,
      heavyPressed,
      heavyHeld,
      specialPressed,
      ultimatePressed,
      jumpPressed,
      guardHeld,
      guardJustPressed,
      chargeHeld,
      superDashPressed,
      assistPressed,
      transformPressed,
      flyTogglePressed,
      grabPressed,
      tauntPressed,
      sprintHeld,
      pausePressed,
      anyActivity,
    };
  }

  public rumble(
    durationMs: number,
    weakMagnitude: number,
    strongMagnitude: number,
    slotIndex = 0,
  ): void {
    if (!this.hapticsEnabled) return;
    const pad = this.getConnectedPads()[slotIndex];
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

export const BINDABLE_ACTION_LIST: readonly { id: BindableAction; label: string }[] = [
  { id: "light", label: "Combo Rapide" },
  { id: "medium", label: "Coup Moyen / Pied" },
  { id: "heavy", label: "Frappe Lourde" },
  { id: "special", label: "Technique Ki" },
  { id: "ultimate", label: "Technique Ultime" },
  { id: "guard", label: "Garde / Parade" },
  { id: "charge", label: "Charger le Ki" },
  { id: "superDash", label: "Super Dash / TP" },
  { id: "assist", label: "Appel Allié Z-Assist" },
  { id: "transform", label: "Transformation / Éveil" },
  { id: "flyToggle", label: "Vol de Ki" },
] as const;
