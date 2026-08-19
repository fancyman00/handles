export type HandlePoseDebug = {
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
  profileDeg: number;
  offsetMm: { x: number; y: number; z: number };
};

export type HandleMountDebug = {
  showAxes: boolean;
  left: HandlePoseDebug;
  right: HandlePoseDebug;
};

/** Tuned on double-door / wardrobe: mountings face each other on the meeting stiles. */
export const DEFAULT_HANDLE_MOUNT_DEBUG: HandleMountDebug = {
  showAxes: false,
  left: {
    pitchDeg: -180,
    yawDeg: -91,
    rollDeg: 0,
    profileDeg: 0,
    offsetMm: { x: -15.5, y: -16.5, z: 8 },
  },
  right: {
    pitchDeg: -180,
    yawDeg: 89,
    rollDeg: -180,
    profileDeg: 0,
    offsetMm: { x: 16.5, y: -16.5, z: 8 },
  },
};

export const HANDLE_MOUNT_DEBUG_KEY = "lonso-handle-mount-debug-v6";

/** Tuned on the bedside table only. */
export const DEFAULT_DRAWER_HANDLE_MOUNT_DEBUG: HandleMountDebug = {
  showAxes: false,
  left: {
    pitchDeg: 90,
    yawDeg: -91,
    rollDeg: 0,
    profileDeg: 0,
    offsetMm: { x: -15.5, y: -16.5, z: 24 },
  },
  // Drawer view uses only `left`, but we keep a complete object shape.
  right: DEFAULT_HANDLE_MOUNT_DEBUG.right,
};

export const HANDLE_DRAWER_MOUNT_DEBUG_KEY =
  "lonso-handle-mount-debug-drawer-v1";

export function degToRad(deg: number) {
  return (deg * Math.PI) / 180;
}

export function wrapDeg(deg: number) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

export function poseFacingPartner(pose: HandlePoseDebug): HandlePoseDebug {
  return {
    ...pose,
    yawDeg: wrapDeg(pose.yawDeg + 180),
    offsetMm: {
      x: -pose.offsetMm.x,
      y: pose.offsetMm.y,
      z: pose.offsetMm.z,
    },
  };
}

export function normalizeHandleMountDebug(raw: unknown): HandleMountDebug {
  const parsed = (raw ?? {}) as Record<string, unknown>;
  if (parsed.left && parsed.right) {
    return {
      showAxes: parsed.showAxes === true,
      left: mergePose(DEFAULT_HANDLE_MOUNT_DEBUG.left, parsed.left),
      right: mergePose(DEFAULT_HANDLE_MOUNT_DEBUG.right, parsed.right),
    };
  }
  return {
    showAxes: false,
    left: { ...DEFAULT_HANDLE_MOUNT_DEBUG.left, offsetMm: { ...DEFAULT_HANDLE_MOUNT_DEBUG.left.offsetMm } },
    right: { ...DEFAULT_HANDLE_MOUNT_DEBUG.right, offsetMm: { ...DEFAULT_HANDLE_MOUNT_DEBUG.right.offsetMm } },
  };
}

function mergePose(base: HandlePoseDebug, raw: unknown): HandlePoseDebug {
  const parsed = (raw ?? {}) as Partial<HandlePoseDebug>;
  return {
    pitchDeg: num(parsed.pitchDeg, base.pitchDeg),
    yawDeg: num(parsed.yawDeg, base.yawDeg),
    rollDeg: num(parsed.rollDeg, base.rollDeg),
    profileDeg: num(parsed.profileDeg, base.profileDeg),
    offsetMm: {
      x: num(parsed.offsetMm?.x, base.offsetMm.x),
      y: num(parsed.offsetMm?.y, base.offsetMm.y),
      z: num(parsed.offsetMm?.z, base.offsetMm.z),
    },
  };
}

function num(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
