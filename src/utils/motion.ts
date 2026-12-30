import type { Transition } from "motion/react";

/**
 * FileKit Unified Spring Motion System
 * GPU-friendly transform/opacity springs designed for smooth retargeting
 * and immediate interruption on 60 Hz – 120 Hz displays.
 */

/** Ultra-crisp tactile feedback for buttons, pills, toggles, and presses. */
export const SPRING_QUICK: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 32,
  mass: 0.7,
};

/** Balanced spring for active nav indicators, tabs, and UI transitions. */
export const SPRING_STANDARD: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 34,
  mass: 0.85,
};

/** Natural elastic spring for subtle press-release and floating controls. */
export const SPRING_ELASTIC: Transition = {
  type: "spring",
  stiffness: 440,
  damping: 26,
  mass: 0.8,
};

/** Smooth settling spring for dialogs, command palette, and drawers. */
export const SPRING_PANEL: Transition = {
  type: "spring",
  stiffness: 360,
  damping: 32,
  mass: 0.9,
};

/** Soft ambient reveal spring for startup choreography. */
export const SPRING_SOFT: Transition = {
  type: "spring",
  stiffness: 220,
  damping: 28,
  mass: 1.0,
};

export const DURATION_FAST = 0.14;
export const DURATION_STANDARD = 0.2;
