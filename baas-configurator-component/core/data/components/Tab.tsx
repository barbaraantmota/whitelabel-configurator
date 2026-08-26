import React from "react";

/**
 * Tab / TabBar — section tabs for the configurator form.
 *
 * States (Figma 2527-11587):
 *   default   — regular, muted
 *   selected  — semibold, dark, dark underline
 *   completed — semibold, muted, check icon (user went through the step)
 * A tab that is both completed and selected renders as selected.
 */

export interface TabProps {
  tabName: string;
  selected?: boolean;
  completed?: boolean;
  /** Forward navigation to this step is currently not allowed. */
  blocked?: boolean;
  /** Hover hint while blocked. */
  blockedHint?: string;
  /** Click while blocked → e.g. jump to the first missing required group. */
  onBlockedClick?: () => void;
  onClick?: () => void;
}

function CheckIcon() {
  return (
    <svg
      className="cfg-tab__check"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M1.75 7.5 5.2 10.7 12.25 3.3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Tab({
  tabName,
  selected = false,
  completed = false,
  blocked = false,
  blockedHint,
  onBlockedClick,
  onClick,
}: TabProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      aria-disabled={blocked || undefined}
      title={blocked ? blockedHint : undefined}
      className={`cfg-tab${selected ? " is-selected" : ""}${completed && !selected ? " is-completed" : ""}${blocked ? " is-blocked" : ""}`}
      onClick={blocked ? onBlockedClick : onClick}
    >
      {completed && !selected && <CheckIcon />}
      {tabName}
    </button>
  );
}

export interface TabBarProps {
  tabs: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  /** Ids of steps the user has completed / gone through. */
  completedIds?: string[];
  /** Ids of steps that can't be navigated to yet (required groups unmet). */
  blockedIds?: string[];
  blockedHint?: string;
  onBlockedClick?: () => void;
  className?: string;
}

export function TabBar({
  tabs,
  value,
  onChange,
  completedIds = [],
  blockedIds = [],
  blockedHint,
  onBlockedClick,
  className = "",
}: TabBarProps) {
  return (
    <div className={`cfg-root cfg-tabbar ${className}`.trim()} role="tablist">
      {tabs.map((t) => (
        <Tab
          key={t.id}
          tabName={t.label}
          selected={t.id === value}
          completed={completedIds.includes(t.id)}
          blocked={blockedIds.includes(t.id)}
          blockedHint={blockedHint}
          onBlockedClick={onBlockedClick}
          onClick={() => onChange(t.id)}
        />
      ))}
    </div>
  );
}
