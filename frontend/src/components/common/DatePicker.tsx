import type { KeyboardEvent } from 'react';
import { useEffect, useState } from 'react';
import { usePopover } from '../../hooks/usePopover';
import type { Ymd } from '../../lib/dates';
import { MONTH_NAMES, WEEKDAY_SHORT, addDays, addMonths, formatIsoDate, monthGrid, parseIso, toIso, todayIso } from '../../lib/dates';
import { CalendarIcon, ChevronLeft, ChevronRight } from './icons';

interface Props {
  /** ISO date (`YYYY-MM-DD`) or '' when empty. */
  value: string;
  onChange: (iso: string) => void;
  id?: string;
  ariaDescribedBy?: string;
  invalid?: boolean;
  placeholder?: string;
}

type View = 'days' | 'months' | 'years';
const YEARS_PER_PAGE = 12;

/**
 * Themed date picker that replaces `<input type="date">`, whose popup cannot be styled and
 * looks different in every browser. The value stays a plain ISO string.
 *
 * Click the title to zoom out (days → months → years), which makes distant dates such as a
 * date of birth quick to reach. Keyboard on the day grid: arrows move by day or week,
 * PgUp/PgDn by month (with Shift, by year), Home/End to the start or end of the week,
 * Enter/Space to choose, Esc to close.
 */
export function DatePicker({ value, onChange, id, ariaDescribedBy, invalid = false, placeholder = 'Select date' }: Props) {
  const { open, setOpen, close, triggerRef, panelRef, style, reposition } = usePopover<HTMLButtonElement, HTMLDivElement>();
  const today = todayIso();
  const [view, setView] = useState<View>('days');
  const [focused, setFocused] = useState(value || today);
  const cursor: Ymd = parseIso(focused) ?? parseIso(today) ?? { y: 2026, m: 0, d: 1 };

  // Reset to the day view on the selected date each time the picker opens.
  useEffect(() => {
    if (!open) return;
    setView('days');
    setFocused(parseIso(value) ? value : today);
  }, [open, value, today]);

  // Roving focus: the focused day button is the only one in the tab order.
  useEffect(() => {
    if (open && view === 'days') panelRef.current?.querySelector<HTMLButtonElement>('[data-focused="true"]')?.focus({ preventScroll: true });
  }, [open, view, focused, panelRef]);

  // Views differ in height, so re-check the placement when switching.
  useEffect(() => {
    if (open) reposition();
  }, [open, view, reposition]);

  const choose = (iso: string) => {
    onChange(iso);
    close();
  };

  const shiftMonths = (n: number) => setFocused(toIso(addMonths(cursor, n)));

  const onGridKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const weekday = (new Date(`${focused}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = Monday
    const keys: Record<string, () => void> = {
      ArrowLeft: () => setFocused(addDays(focused, -1)),
      ArrowRight: () => setFocused(addDays(focused, 1)),
      ArrowUp: () => setFocused(addDays(focused, -7)),
      ArrowDown: () => setFocused(addDays(focused, 7)),
      Home: () => setFocused(addDays(focused, -weekday)),
      End: () => setFocused(addDays(focused, 6 - weekday)),
      PageUp: () => shiftMonths(e.shiftKey ? -12 : -1),
      PageDown: () => shiftMonths(e.shiftKey ? 12 : 1),
      Enter: () => choose(focused),
      ' ': () => choose(focused),
    };
    const action = keys[e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  };

  const onPanelKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // close the picker, not the surrounding dialog
      close();
    }
  };

  const yearPageStart = cursor.y - (((cursor.y % YEARS_PER_PAGE) + YEARS_PER_PAGE) % YEARS_PER_PAGE);
  const title = view === 'days' ? `${MONTH_NAMES[cursor.m]} ${cursor.y}` : view === 'months' ? String(cursor.y) : `${yearPageStart} – ${yearPageStart + YEARS_PER_PAGE - 1}`;
  const step = (dir: 1 | -1) => shiftMonths(dir * (view === 'days' ? 1 : view === 'months' ? 12 : 12 * YEARS_PER_PAGE));

  return (
    <div className="datepicker">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`select__trigger ${open ? 'is-open' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={`select__value ${value ? '' : 'is-placeholder'}`}>{value ? formatIsoDate(value) : placeholder}</span>
        <span className="select__chevron">
          <CalendarIcon />
        </span>
      </button>

      {open && (
        <div ref={panelRef} role="dialog" aria-label="Choose a date" className="popover calendar" style={style} onKeyDown={onPanelKeyDown}>
          <div className="calendar__head">
            <button type="button" className="calendar__nav" aria-label="Previous" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <button
              type="button"
              className="calendar__title"
              disabled={view === 'years'}
              aria-live="polite"
              onClick={() => setView(view === 'days' ? 'months' : 'years')}
            >
              {title}
            </button>
            <button type="button" className="calendar__nav" aria-label="Next" onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </div>

          {view === 'days' && (
            <div role="grid" className="calendar__grid" onKeyDown={onGridKeyDown}>
              {WEEKDAY_SHORT.map((d) => (
                <span key={d} className="calendar__weekday" aria-hidden>
                  {d}
                </span>
              ))}
              {monthGrid(cursor.y, cursor.m).map((cell) => (
                <button
                  key={cell.iso}
                  type="button"
                  role="gridcell"
                  tabIndex={cell.iso === focused ? 0 : -1}
                  data-focused={cell.iso === focused}
                  aria-selected={cell.iso === value}
                  aria-label={formatIsoDate(cell.iso)}
                  className={['calendar__day', cell.inMonth ? '' : 'is-outside', cell.iso === today ? 'is-today' : '', cell.iso === value ? 'is-selected' : ''].join(' ')}
                  onClick={() => choose(cell.iso)}
                >
                  {cell.day}
                </button>
              ))}
            </div>
          )}

          {view === 'months' && (
            <div className="calendar__picks">
              {MONTH_NAMES.map((name, m) => (
                <button
                  key={name}
                  type="button"
                  className={`calendar__pick ${m === cursor.m ? 'is-selected' : ''}`}
                  onClick={() => {
                    setFocused(toIso(addMonths(cursor, m - cursor.m)));
                    setView('days');
                  }}
                >
                  {name.slice(0, 3)}
                </button>
              ))}
            </div>
          )}

          {view === 'years' && (
            <div className="calendar__picks">
              {Array.from({ length: YEARS_PER_PAGE }, (_, i) => yearPageStart + i).map((y) => (
                <button
                  key={y}
                  type="button"
                  className={`calendar__pick ${y === cursor.y ? 'is-selected' : ''}`}
                  onClick={() => {
                    setFocused(toIso(addMonths(cursor, (y - cursor.y) * 12)));
                    setView('months');
                  }}
                >
                  {y}
                </button>
              ))}
            </div>
          )}

          <div className="calendar__foot">
            <button type="button" className="btn btn--link" onClick={() => choose(today)}>
              Today
            </button>
            {value && (
              <button type="button" className="btn btn--link" onClick={() => choose('')}>
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

