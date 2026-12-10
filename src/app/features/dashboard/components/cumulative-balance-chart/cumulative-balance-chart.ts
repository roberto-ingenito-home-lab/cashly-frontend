import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import {
  ApexAnnotations,
  ApexAxisChartSeries,
  ApexChart,
  ApexDataLabels,
  ApexFill,
  ApexGrid,
  ApexMarkers,
  ApexStroke,
  ApexTooltip,
  ApexXAxis,
  ApexYAxis,
  ChartComponent,
} from 'ng-apexcharts';
import { TransactionType } from '../../../../../lib/types/transaction';
import { ChartCard } from '../chart-card/chart-card';
import { useChartColors, useChartThemeMode } from '../chart-theme';

const MAIN_CHART_ID = 'cumulative-balance-main';
const DAY_MS = 24 * 60 * 60 * 1000;

export type BalanceRangePreset = '1M' | '3M' | '6M' | '1Y' | 'ALL';

interface RangePresetOption {
  id: BalanceRangePreset;
  label: string;
  days: number | null;
}

const RANGE_PRESETS: RangePresetOption[] = [
  { id: '1M', label: '1M', days: 30 },
  { id: '3M', label: '3M', days: 90 },
  { id: '6M', label: '6M', days: 180 },
  { id: '1Y', label: '1A', days: 365 },
  { id: 'ALL', label: 'Tutto', days: null },
];

@Component({
  selector: 'app-cumulative-balance-chart',
  imports: [ChartComponent],
  templateUrl: './cumulative-balance-chart.html',
  styleUrl: './cumulative-balance-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-fullscreen]': 'isFullscreen()',
  },
})
export class CumulativeBalanceChart {
  private colors = useChartColors();
  private themeMode = useChartThemeMode();
  private chartCard = inject(ChartCard, { optional: true });

  protected isFullscreen = computed(() => this.chartCard?.isFullscreen() ?? false);

  points = input<{ x: number; y: number }[] | undefined>();
  currency = input.required<string>();

  protected readonly rangePresets = RANGE_PRESETS;
  protected activePreset = signal<BalanceRangePreset>('3M');

  private computedPoints = computed<{ x: number; y: number }[]>(() => {
    return this.points() ?? [];
  });

  hasMultiplePoints = computed(() => this.computedPoints().length > 1);

  private selectionXaxis = computed<{ min?: number; max?: number }>(() => {
    const pts = this.computedPoints();
    if (pts.length < 2) return {};

    const first = pts[0].x;
    const last = pts[pts.length - 1].x;
    const preset = RANGE_PRESETS.find((p) => p.id === this.activePreset());
    if (!preset || preset.days === null) {
      return { min: first, max: last };
    }

    const min = Math.max(first, last - preset.days * DAY_MS);
    return { min, max: last };
  });

  selectPreset(preset: BalanceRangePreset) {
    this.activePreset.set(preset);
  }

  private range = computed(() => {
    const pts = this.computedPoints();
    if (pts.length === 0) return { min: -1, max: 1 };
    const ys = pts.map((p) => p.y);
    const min = Math.min(...ys);
    const max = Math.max(...ys);
    if (min === max) return { min: min - 1, max: max + 1 };
    const pad = (max - min) * 0.05;
    return { min: min - pad, max: max + pad };
  });

  finalBalance = computed(() => {
    const pts = this.computedPoints();
    return pts[pts.length - 1]?.y ?? 0;
  });

  series = computed<ApexAxisChartSeries>(() => [
    {
      name: 'Saldo',
      data: this.computedPoints(),
    },
  ]);

  chart = computed<ApexChart>(() => ({
    id: MAIN_CHART_ID,
    type: 'area',
    height: '100%',
    width: '100%',
    fontFamily: 'inherit',
    background: 'transparent',
    toolbar: { show: false, tools: { pan: false, selection: false, zoom: false } },
    zoom: {
      enabled: true,
      type: 'x',
      autoScaleYaxis: true,
      allowMouseWheelZoom: false,
    },
    animations: { enabled: true, speed: 400 },
  }));

  brushChart = computed<ApexChart>(() => {
    const c = this.colors();
    const sel = this.selectionXaxis();
    return {
      id: 'cumulative-balance-brush',
      height: 80,
      width: '100%',
      type: 'area',
      fontFamily: 'inherit',
      background: 'transparent',
      brush: {
        target: MAIN_CHART_ID,
        enabled: true,
        autoScaleYaxis: true,
      },
      selection: {
        enabled: true,
        xaxis: sel,
        fill: {
          color: c.primary,
          opacity: 0.2,
        },
        stroke: {
          width: 1,
          color: c.primary,
          opacity: 0.5,
        },
      },
      animations: { enabled: false },
    };
  });

  brushXaxis = computed<ApexXAxis>(() => {
    const c = this.colors();
    return {
      type: 'datetime',
      labels: {
        datetimeUTC: false,
        style: { colors: c.default500, fontSize: '10px' },
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
    };
  });

  brushYaxis: ApexYAxis = {
    tickAmount: 2,
    labels: { show: false },
  };

  brushGrid = computed<ApexGrid>(() => {
    const c = this.colors();
    return {
      borderColor: c.default200,
      strokeDashArray: 4,
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: false } },
      padding: { left: 10, right: 10, top: 0, bottom: 0 },
    };
  });

  chartColors = computed<string[]>(() => [this.colors().primary]);

  stroke: ApexStroke = {
    curve: 'straight',
    width: 2,
    lineCap: 'round',
  };

  fill = computed<ApexFill>(() => ({
    type: 'gradient',
    gradient: {
      shadeIntensity: 1,
      opacityFrom: 0.35,
      opacityTo: 0.05,
      stops: [0, 100],
    },
  }));

  dataLabels: ApexDataLabels = { enabled: false };

  markers = computed<ApexMarkers>(() => ({
    size: 0,
    hover: { size: 5 },
    strokeWidth: 0,
    colors: [this.colors().primary],
  }));

  xaxis = computed<ApexXAxis>(() => {
    const c = this.colors();
    const sel = this.selectionXaxis();
    return {
      type: 'datetime',
      min: sel.min,
      max: sel.max,
      labels: {
        datetimeUTC: false,
        style: { colors: c.default500, fontSize: '10px' },
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
    };
  });

  yaxis = computed<ApexYAxis>(() => {
    const c = this.colors();
    return {
      min: (min: number) => (Number.isFinite(min) && min < 0 ? min : 0),
      tickAmount: 4,
      forceNiceScale: true,
      labels: {
        formatter: (value: number) => this.formatCurrency(value),
        style: { colors: c.default500, fontSize: '10px' },
      },
    };
  });

  grid = computed<ApexGrid>(() => {
    const c = this.colors();
    return {
      borderColor: c.default200,
      strokeDashArray: 4,
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
      padding: { left: 10, right: 10 },
    };
  });

  annotations = computed<ApexAnnotations>(() => {
    const { min, max } = this.range();
    if (min > 0 || max < 0) return {};
    const c = this.colors();
    return {
      yaxis: [
        {
          y: 0,
          borderColor: c.default400,
          strokeDashArray: 0,
        },
      ],
    };
  });

  tooltip = computed<ApexTooltip>(() => ({
    theme: this.themeMode(),
    followCursor: true,
    x: {
      format: 'dd MMM yyyy',
    },
    y: {
      formatter: (value: number) => this.formatCurrency(value),
    },
  }));

  formatCurrency(value: number) {
    return value.toLocaleString('it-IT', {
      style: 'currency',
      currency: this.currency(),
    });
  }
}
