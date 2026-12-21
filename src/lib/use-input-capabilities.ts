'use client';

import { useEffect, useState } from 'react';

export interface InputCapabilities {
  hydrated: boolean;
  anyCoarsePointer: boolean;
  coarsePointer: boolean;
  hoverNone: boolean;
  anyHover: boolean;
  maxTouchPoints: number;
  viewportWidth: number;
  screenWidth: number;
  screenHeight: number;
  /** True on any touch-capable device regardless of screen width (phones, tablets, touch desktops). */
  isTouchCapable: boolean;
  /** True when device has BOTH touch capability AND a mouse/trackpad pointer (e.g. Surface / hybrid laptop). */
  isHybrid: boolean;
  /** True when device is non-touch mouse-only (shows hover expand only, hides chevron). */
  isMouseOnly: boolean;
  /** True when the '>' sidebar chevron toggle should be visible. */
  showSidebarChevron: boolean;
}

const SAFE_SSR_DEFAULTS: InputCapabilities = {
  hydrated: false,
  anyCoarsePointer: false,
  coarsePointer: false,
  hoverNone: false,
  anyHover: true,
  maxTouchPoints: 0,
  viewportWidth: 1440,
  screenWidth: 1440,
  screenHeight: 900,
  isTouchCapable: false,
  isHybrid: false,
  isMouseOnly: true,
  showSidebarChevron: false,
};

function readCapabilities(): InputCapabilities {
  const anyCoarsePointer = window.matchMedia('(any-pointer: coarse)').matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const hoverNone = window.matchMedia('(hover: none)').matches;
  const anyHover = window.matchMedia('(any-hover: hover)').matches;
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const viewportWidth = window.innerWidth;
  const screenWidth = window.screen?.width || viewportWidth;
  const screenHeight = window.screen?.height || window.innerHeight;

  const isTouchCapable = anyCoarsePointer || coarsePointer || hoverNone || maxTouchPoints > 0;
  const isHybrid = isTouchCapable && anyHover;
  const isMouseOnly = !isTouchCapable && anyHover;
  // Show '>' chevron on ANY touch-capable device (including touch-screen desktops) OR viewports < 1024px.
  const showSidebarChevron = isTouchCapable || viewportWidth < 1024;

  return {
    hydrated: true,
    anyCoarsePointer,
    coarsePointer,
    hoverNone,
    anyHover,
    maxTouchPoints,
    viewportWidth,
    screenWidth,
    screenHeight,
    isTouchCapable,
    isHybrid,
    isMouseOnly,
    showSidebarChevron,
  };
}

/**
 * Capability-based input detector (no user-agent sniffing).
 * Renders safe SSR defaults first to prevent hydration mismatches, then subscribes
 * live to media-query and viewport changes (e.g. detaching a hybrid laptop keyboard).
 */
export function useInputCapabilities(): InputCapabilities {
  const [caps, setCaps] = useState<InputCapabilities>(SAFE_SSR_DEFAULTS);

  useEffect(() => {
    const update = () => setCaps(readCapabilities());
    update();

    const queries = [
      window.matchMedia('(any-pointer: coarse)'),
      window.matchMedia('(pointer: coarse)'),
      window.matchMedia('(hover: none)'),
      window.matchMedia('(any-hover: hover)'),
    ];

    for (const mq of queries) {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', update);
      } else {
        mq.addListener(update);
      }
    }
    window.addEventListener('resize', update);

    return () => {
      for (const mq of queries) {
        if (typeof mq.removeEventListener === 'function') {
          mq.removeEventListener('change', update);
        } else {
          mq.removeListener(update);
        }
      }
      window.removeEventListener('resize', update);
    };
  }, []);

  return caps;
}
