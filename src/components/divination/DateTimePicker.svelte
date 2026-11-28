<script lang="ts">
interface Props {
	id?: string;
	value?: string;
	placeholder?: string;
}

let {
	id,
	value = $bindable(""),
	placeholder = "此刻 · 随当前流年即时起盘",
}: Props = $props();

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const SHICHEN = [
	"子",
	"丑",
	"寅",
	"卯",
	"辰",
	"巳",
	"午",
	"未",
	"申",
	"酉",
	"戌",
	"亥",
];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

let open = $state(false);
let rootEl: HTMLDivElement | undefined = $state();

const initNow = new Date();
let viewYear = $state(initNow.getFullYear());
let viewMonth = $state(initNow.getMonth());
let selYear = $state(initNow.getFullYear());
let selMonth = $state(initNow.getMonth());
let selDay = $state(initNow.getDate());
let selHour = $state(initNow.getHours());
let selMinute = $state(initNow.getMinutes());

function pad2(n: number): string {
	return String(n).padStart(2, "0");
}

function getShichen(hour: number): string {
	const idx = Math.floor(((hour + 1) % 24) / 2);
	return `${SHICHEN[idx]}时`;
}

function toIsoLocal(
	year: number,
	month: number,
	day: number,
	hour: number,
	minute: number,
): string {
	return `${year}-${pad2(month + 1)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}`;
}

function syncFromValue(raw: string): void {
	const d = raw ? new Date(raw) : new Date();
	if (Number.isNaN(d.getTime())) return;
	selYear = d.getFullYear();
	selMonth = d.getMonth();
	selDay = d.getDate();
	selHour = d.getHours();
	selMinute = d.getMinutes();
	viewYear = selYear;
	viewMonth = selMonth;
}

function toggleOpen(): void {
	if (!open) {
		syncFromValue(value);
		open = true;
	} else {
		open = false;
	}
}

function shiftMonth(delta: number): void {
	const next = new Date(viewYear, viewMonth + delta, 1);
	viewYear = next.getFullYear();
	viewMonth = next.getMonth();
}

interface CalendarCell {
	year: number;
	month: number;
	day: number;
	outside: boolean;
	isToday: boolean;
	isSelected: boolean;
}

const calendarCells = $derived.by((): CalendarCell[] => {
	const today = new Date();
	const tY = today.getFullYear();
	const tM = today.getMonth();
	const tD = today.getDate();

	const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
	const startDate = new Date(viewYear, viewMonth, 1 - firstWeekday);

	return Array.from({ length: 42 }, (_, idx) => {
		const cellDate = new Date(
			startDate.getFullYear(),
			startDate.getMonth(),
			startDate.getDate() + idx,
		);
		const y = cellDate.getFullYear();
		const m = cellDate.getMonth();
		const d = cellDate.getDate();
		return {
			year: y,
			month: m,
			day: d,
			outside: m !== viewMonth || y !== viewYear,
			isToday: y === tY && m === tM && d === tD,
			isSelected: y === selYear && m === selMonth && d === selDay,
		};
	});
});

const displayText = $derived.by((): string => {
	if (!value) return "";
	const d = new Date(value);
	if (Number.isNaN(d.getTime())) return value;
	const y = d.getFullYear();
	const m = pad2(d.getMonth() + 1);
	const day = pad2(d.getDate());
	const hh = pad2(d.getHours());
	const mm = pad2(d.getMinutes());
	return `${y}-${m}-${day}  ${hh}:${mm} · ${getShichen(d.getHours())}`;
});

function pickDay(cell: CalendarCell): void {
	selYear = cell.year;
	selMonth = cell.month;
	selDay = cell.day;
	viewYear = cell.year;
	viewMonth = cell.month;
	value = toIsoLocal(selYear, selMonth, selDay, selHour, selMinute);
}

function pickHour(h: number): void {
	selHour = h;
	value = toIsoLocal(selYear, selMonth, selDay, selHour, selMinute);
}

function pickMinute(m: number): void {
	selMinute = m;
	value = toIsoLocal(selYear, selMonth, selDay, selHour, selMinute);
}

function pickNow(): void {
	const now = new Date();
	syncFromValue(now.toISOString());
	value = toIsoLocal(
		now.getFullYear(),
		now.getMonth(),
		now.getDate(),
		now.getHours(),
		now.getMinutes(),
	);
	open = false;
}

function clearValue(event?: MouseEvent): void {
	event?.stopPropagation();
	value = "";
	open = false;
}

function confirmSelection(): void {
	if (!value) {
		value = toIsoLocal(selYear, selMonth, selDay, selHour, selMinute);
	}
	open = false;
}

$effect(() => {
	if (!open) return;
	const onPointerDown = (event: PointerEvent) => {
		if (rootEl && !rootEl.contains(event.target as Node)) {
			open = false;
		}
	};
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === "Escape") {
			open = false;
		}
	};
	document.addEventListener("pointerdown", onPointerDown);
	document.addEventListener("keydown", onKeyDown);
	return () => {
		document.removeEventListener("pointerdown", onPointerDown);
		document.removeEventListener("keydown", onKeyDown);
	};
});
</script>

<div class="dt-picker" bind:this={rootEl}>
	<div class="dt-picker__control">
		<button
			{id}
			type="button"
			class="dt-picker__trigger"
			class:is-open={open}
			class:has-value={Boolean(value)}
			aria-haspopup="dialog"
			aria-expanded={open}
			onclick={toggleOpen}
		>
			<svg
				class="dt-picker__icon"
				viewBox="0 0 24 24"
				width="16"
				height="16"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<rect x="3" y="4" width="18" height="17" rx="3" />
				<path d="M16 2v4M8 2v4M3 9h18M12 13v3l2 1.5" />
			</svg>

			{#if displayText}
				<span class="dt-picker__value">{displayText}</span>
			{:else}
				<span class="dt-picker__placeholder">{placeholder}</span>
			{/if}

			<svg
				class="dt-picker__chevron"
				class:is-open={open}
				viewBox="0 0 24 24"
				width="15"
				height="15"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="m6 9 6 6 6-6" />
			</svg>
		</button>

		{#if value}
			<button
				type="button"
				class="dt-picker__reset-chip"
				title="恢复为当前时间"
				aria-label="清空自定义时间"
				onclick={clearValue}
			>
				×
			</button>
		{/if}
	</div>

	{#if open}
		<div class="dt-picker__popover" role="dialog" aria-label="选择日期与时辰">
			<div class="dt-picker__body">
				<!-- 左侧日历盘 -->
				<div class="dt-picker__calendar">
					<div class="dt-picker__nav">
						<button
							type="button"
							class="dt-picker__nav-btn"
							aria-label="上一年"
							onclick={() => shiftMonth(-12)}
						>
							«
						</button>
						<button
							type="button"
							class="dt-picker__nav-btn"
							aria-label="上一月"
							onclick={() => shiftMonth(-1)}
						>
							‹
						</button>
						<span class="dt-picker__month-title">
							{viewYear}年 {pad2(viewMonth + 1)}月
						</span>
						<button
							type="button"
							class="dt-picker__nav-btn"
							aria-label="下一月"
							onclick={() => shiftMonth(1)}
						>
							›
						</button>
						<button
							type="button"
							class="dt-picker__nav-btn"
							aria-label="下一年"
							onclick={() => shiftMonth(12)}
						>
							»
						</button>
					</div>

					<div class="dt-picker__weekdays" aria-hidden="true">
						{#each WEEKDAYS as wd, idx (wd)}
							<span class:is-weekend={idx >= 5}>{wd}</span>
						{/each}
					</div>

					<div class="dt-picker__days">
						{#each calendarCells as cell (`${cell.year}-${cell.month}-${cell.day}`)}
							<button
								type="button"
								class="dt-picker__day"
								class:is-outside={cell.outside}
								class:is-today={cell.isToday}
								class:is-selected={cell.isSelected}
								onclick={() => pickDay(cell)}
							>
								{cell.day}
							</button>
						{/each}
					</div>
				</div>

				<!-- 右侧时辰滚轮 -->
				<div class="dt-picker__clock">
					<div class="dt-picker__shichen-badge">
						<span>{pad2(selHour)}:{pad2(selMinute)}</span>
						<span class="dt-picker__shichen-tag">{getShichen(selHour)}</span>
					</div>

					<div class="dt-picker__columns">
						<div class="dt-picker__col" aria-label="小时">
							{#each HOURS as h (h)}
								<button
									type="button"
									class="dt-picker__time-item"
									class:is-selected={selHour === h}
									onclick={() => pickHour(h)}
								>
									{pad2(h)}
								</button>
							{/each}
						</div>

						<div class="dt-picker__col" aria-label="分钟">
							{#each MINUTES as m (m)}
								<button
									type="button"
									class="dt-picker__time-item"
									class:is-selected={selMinute === m}
									onclick={() => pickMinute(m)}
								>
									{pad2(m)}
								</button>
							{/each}
						</div>
					</div>
				</div>
			</div>

			<div class="dt-picker__footer">
				<div class="dt-picker__footer-left">
					<button
						type="button"
						class="dt-picker__ghost-btn"
						onclick={() => clearValue()}
					>
						随当前（留空）
					</button>
					<button type="button" class="dt-picker__ghost-btn" onclick={pickNow}>
						锁定此刻
					</button>
				</div>
				<button
					type="button"
					class="dt-picker__confirm-btn"
					onclick={confirmSelection}
				>
					确定时辰
				</button>
			</div>
		</div>
	{/if}
</div>
