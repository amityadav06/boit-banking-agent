import type { KeyboardEvent } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { usePopover } from '../../hooks/usePopover';
import { Check, ChevronDown } from './icons';

/** An option in a Select list. */
export interface SelectOption<V extends string> {
  value: V;
  label: string;
  /** Optional second line shown in the list only. */
  description?: string;
}

interface Props<V extends string> {
  value: V | '';
  options: readonly SelectOption<V>[];
  onChange: (value: V) => void;
  /** Lets an external `<label htmlFor>` name the control. */
  id?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  size?: 'md' | 'sm';
  className?: string;
}

/** How long typed characters are combined into one type-ahead search. */
const TYPEAHEAD_RESET_MS = 600;

/**
 * Themed replacement for `<select>`, following the WAI-ARIA "select-only combobox" pattern:
 * focus stays on the trigger button and `aria-activedescendant` tracks the highlighted option.
 *
 * Keyboard: ↑/↓/Enter/Space open the list. While open, ↑/↓/Home/End move, Enter/Space choose,
 * Esc closes, Tab closes, and typing jumps to the first option starting with those letters.
 */
export function Select<V extends string>({
  value,
  options,
  onChange,
  id,
  ariaLabel,
  ariaDescribedBy,
  invalid = false,
  disabled = false,
  placeholder = 'Select…',
  size = 'md',
  className = '',
}: Props<V>) {
  const listId = useId();
  const { open, setOpen, close, triggerRef, panelRef, style } = usePopover<HTMLButtonElement, HTMLUListElement>();
  const selectedIndex = options.findIndex((o) => o.value === value);
  const [active, setActive] = useState(Math.max(selectedIndex, 0));
  const typeahead = useRef({ text: '', at: 0 });
  const optionId = (i: number) => `${listId}-opt-${i}`;

  // Each time the list opens, start from the current value.
  useEffect(() => {
    if (open) setActive(Math.max(selectedIndex, 0));
  }, [open, selectedIndex]);

  // Keep the highlighted option visible inside the scrollable list.
  useEffect(() => {
    if (!open) return;
    const list = panelRef.current;
    const item = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!list || !item) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
    }
  }, [open, active, panelRef]);

  const choose = (i: number) => {
    const option = options[i];
    if (option && option.value !== value) onChange(option.value);
    close();
  };

  /** Find the next option whose label starts with the typed text, searching after the current one. */
  const jumpTo = (char: string) => {
    const now = Date.now();
    const t = typeahead.current;
    t.text = now - t.at > TYPEAHEAD_RESET_MS ? char : t.text + char;
    t.at = now;
    const start = t.text.length === 1 ? active + 1 : active;
    for (let k = 0; k < options.length; k++) {
      const i = (start + k) % options.length;
      if (options[i]?.label.toLowerCase().startsWith(t.text)) {
        setActive(i);
        return;
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    const last = options.length - 1;
    const moves: Record<string, () => void> = {
      ArrowDown: () => setActive((i) => Math.min(i + 1, last)),
      ArrowUp: () => setActive((i) => Math.max(i - 1, 0)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(active),
      ' ': () => choose(active),
      Escape: () => close(),
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      e.stopPropagation(); // Esc must close the list, not the surrounding dialog
      move();
    } else if (e.key === 'Tab') {
      setOpen(false);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      jumpTo(e.key.toLowerCase());
    }
  };

  const selected = options[selectedIndex];

  return (
    <div className={`select select--${size} ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        className={`select__trigger ${open ? 'is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKeyDown}
      >
        <span className={`select__value ${selected ? '' : 'is-placeholder'}`}>{selected?.label ?? placeholder}</span>
        <span className="select__chevron">
          <ChevronDown />
        </span>
      </button>
      {open && (
        <ul ref={panelRef} id={listId} role="listbox" className="popover select__list" style={style} tabIndex={-1}>
          {options.map((o, i) => {
            const isSelected = i === selectedIndex;
            return (
              <li
                key={o.value}
                id={optionId(i)}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                className={`select__option ${i === active ? 'is-active' : ''} ${isSelected ? 'is-selected' : ''}`}
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()} // keep focus on the trigger
                onClick={() => choose(i)}
              >
                <span className="select__text">
                  {o.label}
                  {o.description && <span className="select__desc">{o.description}</span>}
                </span>
                {isSelected && (
                  <span className="select__check">
                    <Check />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
