import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import configData from './config.json';
import wordsData from './words.json';

export const FPS = 30;

/* ============================== Config ============================== */

export type StyleId =
  | 'editorial-elegant'
  | 'bold-authority'
  | 'cinematic-story'
  | 'data-motion'
  | 'clean-creator'
  | 'vertical-elegant'
  | 'vertical-bold'
  | 'vertical-cinematic'
  | 'vertical-data'
  | 'vertical-creator'
  | 'simple-serif'
  | 'simple-light'
  | 'simple-mono'
  | 'simple-vertical'
  | 'simple-soft'
  | 'split-title'
  | 'kinetic-caption';

export const VERTICAL_STYLES: StyleId[] = [
  'vertical-elegant',
  'vertical-bold',
  'vertical-cinematic',
  'vertical-data',
  'vertical-creator',
  'simple-vertical',
  'simple-soft',
  'kinetic-caption',
];

/** Simple-elegant family: very few effects/icons, at most one small
 *  graphic element at a time, lots of whitespace, gentle motion only. */
export const SIMPLE_STYLES: StyleId[] = [
  'simple-serif',
  'simple-light',
  'simple-mono',
  'simple-vertical',
  'simple-soft',
];

export type AssetType =
  | 'dots'
  | 'staircase'
  | 'arc'
  | 'timeline'
  | 'bars'
  | 'big-number'
  | 'checklist'
  | 'quote';

export interface AssetConfig {
  type: AssetType;
  from: number;
  to: number;
  title?: string;
  label?: string;
  items?: string[];
  value?: number;
  max?: number;
  unit?: string;
  /** split-title: giant red lowercase keyword for this segment. */
  keyword?: string;
  /** split-title / kinetic-caption: original SVG icon card glyph. */
  icon?: 'phone' | 'grid' | 'tag' | 'person' | 'check' | 'chart';
  contextTop?: string;
  contextBottom?: string;
  /** kinetic-caption comparison card: index of the winning column
   *  (green check); the other column gets a red cross. Omit when the
   *  clip does not actually declare a winner. */
  compareWinner?: number;
}

export interface ClipConfig {
  style: StyleId;
  hookTitle: string;
  hookAccent: string;
  hookSubtitle: string;
  showLabel: string;
  episodeLabel: string;
  speakerName: string;
  speakerRole: string;
  footerCredit: string;
  /** Explicit opt-in credit alias; empty/absent = no credit shown. */
  credit?: string;
  endingQuote: string;
  endingAccent: string;
  durationSec: number;
  emphasisWords: string[];
  /** kinetic-caption: words rendered as serif-italic caption layer. */
  kineticItalicWords?: string[];
  crop: {
    wideRanges: [number, number][];
    wideScale: number;
    origin: string;
    /** Vertical crop focus: 0 = left edge of source, 0.5 = centre, 1 = right.
     *  Set from a contact sheet so the speaker's face stays in frame. */
    x?: number;
    /** Extra zoom for the vertical crop (1 = plain cover crop). */
    scale?: number;
    /** Crop focus x during wideRanges (e.g. speaker far left in a two-shot). */
    wideX?: number;
  };
  assets: AssetConfig[];
}

const raw = configData as Partial<ClipConfig>;
const cfg: ClipConfig = {
  style: 'editorial-elegant',
  hookTitle: '',
  hookAccent: '',
  hookSubtitle: '',
  showLabel: '',
  episodeLabel: '',
  speakerName: '',
  speakerRole: '',
  footerCredit: '',
  endingQuote: '',
  endingAccent: '',
  durationSec: 30,
  emphasisWords: [],
  assets: [],
  ...raw,
  crop: {
    wideRanges: [],
    wideScale: 1.85,
    origin: '50% 45%',
    x: 0.5,
    scale: 1,
    ...(raw.crop ?? {}),
  },
};
if (!cfg.durationSec || cfg.durationSec <= 0) cfg.durationSec = 30;
/* Credit is hidden by default in every style; it only renders when
 * footerCredit/credit is explicitly filled (autoedit --credit). */
if (!cfg.footerCredit && raw.credit) cfg.footerCredit = raw.credit;

export const DURATION_FRAMES = Math.max(30, Math.round(cfg.durationSec * FPS));

type Word = {w: string; t: number};
/* Standalone filler tokens never appear as burned captions
 * (heeh/eee/emm/nah/... from auto-subtitles). Mirrors
 * scripts/text_clean.py FILLER_WORDS. */
const FILLER = new Set([
  'heeh', 'heh', 'eee', 'ee', 'eem', 'emm', 'em', 'hmm', 'hm',
  'eh', 'uh', 'um', 'err', 'er', 'anu', 'nah',
]);
const rawWords = (wordsData as Word[]).filter(
  (w) => w && typeof w.w === 'string' && typeof w.t === 'number',
);
const keptWords = rawWords.filter(
  (w) => !FILLER.has(w.w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')),
);
const words = keptWords.length ? keptWords : rawWords;

const emphasisSet = new Set(cfg.emphasisWords.map((w) => w.toLowerCase()));
const isEmphasis = (w: string) =>
  emphasisSet.has(w.toLowerCase()) || /\d/.test(w);

/* ============================== Themes ============================== */

interface Theme {
  layout: 'horizontal' | 'vertical';
  bg: string;
  text: string;
  muted: string;
  faint: string;
  accent: string;
  onAccent: string;
  line: string;
  cardBg: string;
  margin: number;
  panelTop: number;
  panelHeight: number;
  panelRadius: number;
  panelBorder: string;
  panelShadow: string;
  captionTop: number;
  captionSize: number;
  captionWeight: number;
  captionMaxWords: number;
  captionCard: boolean;
  assetTop: number;
  assetHeight: number;
  assetCard: boolean;
  hookFont: string;
  hookSize: number;
  hookWeight: number;
  hookItalic: boolean;
  hookUpper: boolean;
  hookAlign: 'center' | 'left';
  hookTop: number;
  headerSize: number;
  headerTop: number;
  labelFont: string;
  labelWeight: number;
  labelSpacing: number;
  progressH: number;
  footerBottom: number;
  fadeDur: number;
  riseDist: number;
  pushEnd: number;
  punch: number;
  stroke: number;
  frame: boolean;
  sideBar: boolean;
  grid: boolean;
  grain: boolean;
  glow: string;
  quoteFont: string;
  quoteItalic: boolean;
  quoteUpper: boolean;
  lowerStyle: 'gradient' | 'block' | 'pill' | 'bar';
}

const SERIF = "'Playfair Display', serif";
const SANS = "'Inter', sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

const THEMES: Record<StyleId, Theme> = {
  // 1 — the proven template: charcoal / cream / gold, Playfair + Inter
  'editorial-elegant': {
    layout: 'horizontal',
    bg: '#141311', text: '#F2EDE3', muted: 'rgba(242,237,227,0.55)',
    faint: 'rgba(242,237,227,0.32)', accent: '#C6A15B', onAccent: '#141311',
    line: 'rgba(242,237,227,0.16)', cardBg: 'transparent',
    margin: 84, panelTop: 420, panelHeight: 513, panelRadius: 16,
    panelBorder: '1px solid rgba(242,237,227,0.16)',
    panelShadow: '0 40px 90px rgba(0,0,0,0.55)',
    captionTop: 1000, captionSize: 54, captionWeight: 500, captionMaxWords: 4,
    captionCard: false, assetTop: 1210, assetHeight: 460, assetCard: false,
    hookFont: SERIF, hookSize: 104, hookWeight: 500, hookItalic: false,
    hookUpper: false, hookAlign: 'center', hookTop: 168,
    headerSize: 58, headerTop: 196,
    labelFont: SANS, labelWeight: 500, labelSpacing: 6,
    progressH: 3, footerBottom: 76, fadeDur: 18, riseDist: 26,
    pushEnd: 1.11, punch: 0.025, stroke: 1.8,
    frame: true, sideBar: false, grid: false, grain: false,
    glow: 'radial-gradient(ellipse 90% 55% at 50% 30%, rgba(198,161,91,0.10), transparent 65%), radial-gradient(ellipse 120% 90% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'gradient',
  },
  // 2 — black / white / signal yellow, huge bold type, hard punch-ins
  'bold-authority': {
    layout: 'horizontal',
    bg: '#0A0A0A', text: '#FFFFFF', muted: 'rgba(255,255,255,0.62)',
    faint: 'rgba(255,255,255,0.34)', accent: '#FFD60A', onAccent: '#0A0A0A',
    line: 'rgba(255,255,255,0.22)', cardBg: '#111111',
    margin: 48, panelTop: 408, panelHeight: 554, panelRadius: 8,
    panelBorder: '2px solid #FFD60A',
    panelShadow: '0 30px 70px rgba(0,0,0,0.7)',
    captionTop: 1006, captionSize: 64, captionWeight: 800, captionMaxWords: 3,
    captionCard: false, assetTop: 1246, assetHeight: 430, assetCard: true,
    hookFont: SANS, hookSize: 84, hookWeight: 900, hookItalic: false,
    hookUpper: true, hookAlign: 'left', hookTop: 148,
    headerSize: 54, headerTop: 216,
    labelFont: SANS, labelWeight: 800, labelSpacing: 4,
    progressH: 8, footerBottom: 56, fadeDur: 10, riseDist: 40,
    pushEnd: 1.04, punch: 0.12, stroke: 5,
    frame: false, sideBar: true, grid: false, grain: false,
    glow: 'radial-gradient(ellipse 80% 40% at 50% 0%, rgba(255,214,10,0.07), transparent 60%)',
    quoteFont: SANS, quoteItalic: false, quoteUpper: true,
    lowerStyle: 'block',
  },
  // 3 — warm dark brown, oversized panel, grain + vignette, slow fades
  'cinematic-story': {
    layout: 'horizontal',
    bg: '#1A120B', text: '#F5E9D5', muted: 'rgba(245,233,213,0.58)',
    faint: 'rgba(245,233,213,0.34)', accent: '#D9A441', onAccent: '#1A120B',
    line: 'rgba(245,233,213,0.18)', cardBg: 'transparent',
    margin: 36, panelTop: 452, panelHeight: 640, panelRadius: 6,
    panelBorder: '1px solid rgba(217,164,65,0.35)',
    panelShadow: '0 50px 110px rgba(0,0,0,0.75)',
    captionTop: 1136, captionSize: 46, captionWeight: 500, captionMaxWords: 4,
    captionCard: false, assetTop: 1336, assetHeight: 372, assetCard: false,
    hookFont: SERIF, hookSize: 88, hookWeight: 500, hookItalic: true,
    hookUpper: false, hookAlign: 'center', hookTop: 156,
    headerSize: 54, headerTop: 208,
    labelFont: SANS, labelWeight: 500, labelSpacing: 7,
    progressH: 3, footerBottom: 64, fadeDur: 30, riseDist: 14,
    pushEnd: 1.05, punch: 0.015, stroke: 2.2,
    frame: false, sideBar: false, grid: false, grain: true,
    glow: 'radial-gradient(ellipse 100% 60% at 50% 34%, rgba(217,164,65,0.13), transparent 62%), radial-gradient(ellipse 115% 88% at 50% 50%, transparent 42%, rgba(0,0,0,0.78) 100%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'gradient',
  },
  // 4 — navy + teal, blueprint grid, mono labels, dominant data cards
  'data-motion': {
    layout: 'horizontal',
    bg: '#0B1622', text: '#E6F1F5', muted: 'rgba(230,241,245,0.58)',
    faint: 'rgba(230,241,245,0.34)', accent: '#2DD4BF', onAccent: '#0B1622',
    line: 'rgba(45,212,191,0.28)', cardBg: '#0E2233',
    margin: 64, panelTop: 410, panelHeight: 536, panelRadius: 10,
    panelBorder: '1.5px solid rgba(45,212,191,0.55)',
    panelShadow: '0 34px 80px rgba(0,0,0,0.6)',
    captionTop: 992, captionSize: 52, captionWeight: 600, captionMaxWords: 4,
    captionCard: false, assetTop: 1206, assetHeight: 470, assetCard: true,
    hookFont: SANS, hookSize: 76, hookWeight: 800, hookItalic: false,
    hookUpper: false, hookAlign: 'left', hookTop: 164,
    headerSize: 48, headerTop: 222,
    labelFont: MONO, labelWeight: 600, labelSpacing: 5,
    progressH: 5, footerBottom: 60, fadeDur: 14, riseDist: 30,
    pushEnd: 1.06, punch: 0.04, stroke: 3.2,
    frame: false, sideBar: false, grid: true, grain: false,
    glow: 'radial-gradient(ellipse 85% 50% at 50% 26%, rgba(45,212,191,0.10), transparent 65%)',
    quoteFont: SANS, quoteItalic: false, quoteUpper: false,
    lowerStyle: 'bar',
  },
  // 5 — bright cream, white rounded cards, coral accent, soft springs
  'clean-creator': {
    layout: 'horizontal',
    bg: '#FAF6EF', text: '#1F2430', muted: 'rgba(31,36,48,0.58)',
    faint: 'rgba(31,36,48,0.34)', accent: '#FF6B57', onAccent: '#FFFFFF',
    line: 'rgba(31,36,48,0.14)', cardBg: '#FFFFFF',
    margin: 56, panelTop: 436, panelHeight: 545, panelRadius: 28,
    panelBorder: '6px solid #FFFFFF',
    panelShadow: '0 28px 60px rgba(31,36,48,0.16)',
    captionTop: 1018, captionSize: 52, captionWeight: 600, captionMaxWords: 4,
    captionCard: true, assetTop: 1252, assetHeight: 420, assetCard: true,
    hookFont: SANS, hookSize: 80, hookWeight: 800, hookItalic: false,
    hookUpper: false, hookAlign: 'center', hookTop: 162,
    headerSize: 50, headerTop: 224,
    labelFont: SANS, labelWeight: 700, labelSpacing: 4,
    progressH: 6, footerBottom: 52, fadeDur: 16, riseDist: 24,
    pushEnd: 1.05, punch: 0.02, stroke: 4,
    frame: false, sideBar: false, grid: false, grain: false,
    glow: 'radial-gradient(ellipse 70% 38% at 85% 4%, rgba(255,107,87,0.16), transparent 65%), radial-gradient(ellipse 60% 34% at 8% 96%, rgba(255,180,120,0.20), transparent 65%)',
    quoteFont: SANS, quoteItalic: false, quoteUpper: false,
    lowerStyle: 'pill',
  },
  // 6 — vertical elegant: full-bleed 9:16 crop, serif hook, gold captions
  'vertical-elegant': {
    layout: 'vertical',
    bg: '#141311', text: '#F2EDE3', muted: 'rgba(242,237,227,0.72)',
    faint: 'rgba(242,237,227,0.45)', accent: '#C6A15B', onAccent: '#141311',
    line: 'rgba(242,237,227,0.28)', cardBg: 'rgba(20,19,17,0.72)',
    margin: 64, panelTop: 0, panelHeight: 1920, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1406, captionSize: 56, captionWeight: 500, captionMaxWords: 4,
    captionCard: false, assetTop: 1036, assetHeight: 316, assetCard: true,
    hookFont: SERIF, hookSize: 92, hookWeight: 500, hookItalic: false,
    hookUpper: false, hookAlign: 'center', hookTop: 158,
    headerSize: 46, headerTop: 150,
    labelFont: SANS, labelWeight: 500, labelSpacing: 6,
    progressH: 3, footerBottom: 64, fadeDur: 18, riseDist: 22,
    pushEnd: 1.07, punch: 0.02, stroke: 1.8,
    frame: true, sideBar: false, grid: false, grain: false,
    glow: 'linear-gradient(180deg, rgba(10,9,8,0.72) 0%, rgba(10,9,8,0) 30%), linear-gradient(0deg, rgba(10,9,8,0.82) 0%, rgba(10,9,8,0) 42%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'gradient',
  },
  // 7 — vertical bold: full-bleed, yellow hook bar, huge blocked captions
  'vertical-bold': {
    layout: 'vertical',
    bg: '#0A0A0A', text: '#FFFFFF', muted: 'rgba(255,255,255,0.78)',
    faint: 'rgba(255,255,255,0.5)', accent: '#FFD60A', onAccent: '#0A0A0A',
    line: 'rgba(255,255,255,0.3)', cardBg: 'rgba(8,8,8,0.82)',
    margin: 52, panelTop: 0, panelHeight: 1920, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1372, captionSize: 74, captionWeight: 800, captionMaxWords: 3,
    captionCard: false, assetTop: 1018, assetHeight: 322, assetCard: true,
    hookFont: SANS, hookSize: 82, hookWeight: 900, hookItalic: false,
    hookUpper: true, hookAlign: 'left', hookTop: 150,
    headerSize: 48, headerTop: 150,
    labelFont: SANS, labelWeight: 800, labelSpacing: 4,
    progressH: 8, footerBottom: 56, fadeDur: 10, riseDist: 36,
    pushEnd: 1.05, punch: 0.11, stroke: 5,
    frame: false, sideBar: true, grid: false, grain: false,
    glow: 'linear-gradient(180deg, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0) 28%), linear-gradient(0deg, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0) 46%)',
    quoteFont: SANS, quoteItalic: false, quoteUpper: true,
    lowerStyle: 'block',
  },
  // 8 — vertical cinematic: full-bleed warm film, grain, serif quotes
  'vertical-cinematic': {
    layout: 'vertical',
    bg: '#1A120B', text: '#F5E9D5', muted: 'rgba(245,233,213,0.74)',
    faint: 'rgba(245,233,213,0.46)', accent: '#D9A441', onAccent: '#1A120B',
    line: 'rgba(245,233,213,0.3)', cardBg: 'rgba(26,18,11,0.74)',
    margin: 64, panelTop: 0, panelHeight: 1920, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1418, captionSize: 54, captionWeight: 500, captionMaxWords: 4,
    captionCard: false, assetTop: 1052, assetHeight: 306, assetCard: true,
    hookFont: SERIF, hookSize: 86, hookWeight: 500, hookItalic: true,
    hookUpper: false, hookAlign: 'center', hookTop: 160,
    headerSize: 46, headerTop: 152,
    labelFont: SANS, labelWeight: 500, labelSpacing: 7,
    progressH: 3, footerBottom: 64, fadeDur: 30, riseDist: 14,
    pushEnd: 1.05, punch: 0.015, stroke: 2.2,
    frame: false, sideBar: false, grid: false, grain: true,
    glow: 'linear-gradient(180deg, rgba(18,10,4,0.74) 0%, rgba(18,10,4,0) 32%), linear-gradient(0deg, rgba(18,10,4,0.88) 0%, rgba(18,10,4,0) 46%), radial-gradient(ellipse 115% 88% at 50% 50%, transparent 46%, rgba(0,0,0,0.62) 100%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'gradient',
  },
  // 9 — vertical data: speaker full-bleed top, glass data card bottom
  'vertical-data': {
    layout: 'vertical',
    bg: '#0B1622', text: '#E6F1F5', muted: 'rgba(230,241,245,0.7)',
    faint: 'rgba(230,241,245,0.44)', accent: '#2DD4BF', onAccent: '#0B1622',
    line: 'rgba(45,212,191,0.34)', cardBg: 'rgba(14,34,51,0.94)',
    margin: 56, panelTop: 0, panelHeight: 1160, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1196, captionSize: 54, captionWeight: 600, captionMaxWords: 4,
    captionCard: false, assetTop: 1372, assetHeight: 404, assetCard: true,
    hookFont: SANS, hookSize: 74, hookWeight: 800, hookItalic: false,
    hookUpper: false, hookAlign: 'left', hookTop: 150,
    headerSize: 44, headerTop: 150,
    labelFont: MONO, labelWeight: 600, labelSpacing: 5,
    progressH: 5, footerBottom: 52, fadeDur: 14, riseDist: 26,
    pushEnd: 1.05, punch: 0.04, stroke: 3.2,
    frame: false, sideBar: false, grid: true, grain: false,
    glow: 'linear-gradient(180deg, rgba(5,14,24,0.7) 0%, rgba(5,14,24,0) 26%)',
    quoteFont: SANS, quoteItalic: false, quoteUpper: false,
    lowerStyle: 'bar',
  },
  // 10 — vertical creator: full-bleed, white caption bubble, coral pills
  'vertical-creator': {
    layout: 'vertical',
    bg: '#FAF6EF', text: '#1F2430', muted: 'rgba(31,36,48,0.62)',
    faint: 'rgba(31,36,48,0.4)', accent: '#FF6B57', onAccent: '#FFFFFF',
    line: 'rgba(31,36,48,0.16)', cardBg: 'rgba(255,255,255,0.96)',
    margin: 56, panelTop: 0, panelHeight: 1920, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1378, captionSize: 56, captionWeight: 600, captionMaxWords: 4,
    captionCard: true, assetTop: 1006, assetHeight: 326, assetCard: true,
    hookFont: SANS, hookSize: 76, hookWeight: 800, hookItalic: false,
    hookUpper: false, hookAlign: 'center', hookTop: 156,
    headerSize: 44, headerTop: 150,
    labelFont: SANS, labelWeight: 700, labelSpacing: 4,
    progressH: 6, footerBottom: 56, fadeDur: 16, riseDist: 22,
    pushEnd: 1.05, punch: 0.02, stroke: 4,
    frame: false, sideBar: false, grid: false, grain: false,
    glow: 'linear-gradient(180deg, rgba(255,246,235,0.55) 0%, rgba(255,246,235,0) 26%), linear-gradient(0deg, rgba(31,24,18,0.42) 0%, rgba(31,24,18,0) 34%)',
    quoteFont: SANS, quoteItalic: false, quoteUpper: false,
    lowerStyle: 'pill',
  },
  // 11 — simple-serif: quiet panel, small serif hook, one hairline,
  // no asset stage clutter (at most one small number/quote)
  'simple-serif': {
    layout: 'horizontal',
    bg: '#171512', text: '#EFE9DC', muted: 'rgba(239,233,220,0.52)',
    faint: 'rgba(239,233,220,0.30)', accent: '#B99B63', onAccent: '#171512',
    line: 'rgba(239,233,220,0.14)', cardBg: 'transparent',
    margin: 110, panelTop: 486, panelHeight: 484, panelRadius: 4,
    panelBorder: '1px solid rgba(239,233,220,0.14)',
    panelShadow: '0 24px 60px rgba(0,0,0,0.45)',
    captionTop: 1046, captionSize: 46, captionWeight: 500, captionMaxWords: 4,
    captionCard: false, assetTop: 1270, assetHeight: 300, assetCard: false,
    hookFont: SERIF, hookSize: 72, hookWeight: 500, hookItalic: false,
    hookUpper: false, hookAlign: 'center', hookTop: 210,
    headerSize: 44, headerTop: 238,
    labelFont: SANS, labelWeight: 500, labelSpacing: 7,
    progressH: 2, footerBottom: 84, fadeDur: 24, riseDist: 10,
    pushEnd: 1.03, punch: 0.005, stroke: 1.2,
    frame: false, sideBar: false, grid: false, grain: false,
    glow: 'radial-gradient(ellipse 80% 46% at 50% 28%, rgba(185,155,99,0.07), transparent 65%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'gradient',
  },
  // 12 — simple-light: bright cream, thin white card, sage accent
  'simple-light': {
    layout: 'horizontal',
    bg: '#F7F3EC', text: '#2B2B28', muted: 'rgba(43,43,40,0.54)',
    faint: 'rgba(43,43,40,0.32)', accent: '#7D8C6F', onAccent: '#FFFFFF',
    line: 'rgba(43,43,40,0.12)', cardBg: 'rgba(255,255,255,0.72)',
    margin: 84, panelTop: 462, panelHeight: 513, panelRadius: 18,
    panelBorder: '1px solid rgba(43,43,40,0.10)',
    panelShadow: '0 20px 48px rgba(43,43,40,0.10)',
    captionTop: 1036, captionSize: 47, captionWeight: 500, captionMaxWords: 4,
    captionCard: true, assetTop: 1264, assetHeight: 308, assetCard: true,
    hookFont: SANS, hookSize: 66, hookWeight: 600, hookItalic: false,
    hookUpper: false, hookAlign: 'left', hookTop: 216,
    headerSize: 42, headerTop: 248,
    labelFont: SANS, labelWeight: 600, labelSpacing: 6,
    progressH: 2, footerBottom: 80, fadeDur: 22, riseDist: 10,
    pushEnd: 1.03, punch: 0.005, stroke: 1.6,
    frame: false, sideBar: false, grid: false, grain: false,
    glow: 'radial-gradient(ellipse 70% 40% at 82% 4%, rgba(125,140,111,0.10), transparent 65%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'pill',
  },
  // 13 — simple-mono: black & white, one small dot of accent, hairlines
  'simple-mono': {
    layout: 'horizontal',
    bg: '#0E0E0E', text: '#F4F4F4', muted: 'rgba(244,244,244,0.52)',
    faint: 'rgba(244,244,244,0.30)', accent: '#F4F4F4', onAccent: '#0E0E0E',
    line: 'rgba(244,244,244,0.20)', cardBg: 'transparent',
    margin: 96, panelTop: 474, panelHeight: 500, panelRadius: 0,
    panelBorder: '1px solid rgba(244,244,244,0.22)',
    panelShadow: 'none',
    captionTop: 1040, captionSize: 46, captionWeight: 500, captionMaxWords: 4,
    captionCard: false, assetTop: 1268, assetHeight: 302, assetCard: false,
    hookFont: SANS, hookSize: 62, hookWeight: 500, hookItalic: false,
    hookUpper: false, hookAlign: 'left', hookTop: 224,
    headerSize: 42, headerTop: 252,
    labelFont: MONO, labelWeight: 500, labelSpacing: 8,
    progressH: 2, footerBottom: 82, fadeDur: 20, riseDist: 8,
    pushEnd: 1.02, punch: 0, stroke: 1.4,
    frame: true, sideBar: false, grid: false, grain: false,
    glow: 'none',
    quoteFont: SANS, quoteItalic: false, quoteUpper: false,
    lowerStyle: 'gradient',
  },
  // 14 — simple-vertical: full-frame crop, faint gradient, small
  // transparent caption pill, no icons
  'simple-vertical': {
    layout: 'vertical',
    bg: '#111110', text: '#F5F1E8', muted: 'rgba(245,241,232,0.70)',
    faint: 'rgba(245,241,232,0.44)', accent: '#C9B083', onAccent: '#111110',
    line: 'rgba(245,241,232,0.24)', cardBg: 'rgba(17,17,16,0.42)',
    margin: 72, panelTop: 0, panelHeight: 1920, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1448, captionSize: 47, captionWeight: 500, captionMaxWords: 4,
    captionCard: true, assetTop: 1136, assetHeight: 248, assetCard: false,
    hookFont: SERIF, hookSize: 64, hookWeight: 500, hookItalic: false,
    hookUpper: false, hookAlign: 'center', hookTop: 190,
    headerSize: 40, headerTop: 176,
    labelFont: SANS, labelWeight: 500, labelSpacing: 7,
    progressH: 2, footerBottom: 76, fadeDur: 24, riseDist: 10,
    pushEnd: 1.03, punch: 0.005, stroke: 1.2,
    frame: false, sideBar: false, grid: false, grain: false,
    glow: 'linear-gradient(180deg, rgba(8,8,8,0.52) 0%, rgba(8,8,8,0) 26%), linear-gradient(0deg, rgba(8,8,8,0.58) 0%, rgba(8,8,8,0) 34%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'gradient',
  },
  // 15 — simple-soft: full-frame crop, one thin glass card for the key
  // number/quote, calm captions on a soft pill
  'simple-soft': {
    layout: 'vertical',
    bg: '#DCE5DF', text: '#26312B', muted: 'rgba(38,49,43,0.58)',
    faint: 'rgba(38,49,43,0.36)', accent: '#6E8577', onAccent: '#FFFFFF',
    line: 'rgba(38,49,43,0.16)', cardBg: 'rgba(255,255,255,0.84)',
    margin: 68, panelTop: 0, panelHeight: 1920, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1436, captionSize: 47, captionWeight: 500, captionMaxWords: 4,
    captionCard: true, assetTop: 1096, assetHeight: 292, assetCard: true,
    hookFont: SERIF, hookSize: 64, hookWeight: 500, hookItalic: false,
    hookUpper: false, hookAlign: 'center', hookTop: 186,
    headerSize: 40, headerTop: 172,
    labelFont: SANS, labelWeight: 600, labelSpacing: 6,
    progressH: 2, footerBottom: 76, fadeDur: 24, riseDist: 10,
    pushEnd: 1.03, punch: 0.005, stroke: 1.6,
    frame: false, sideBar: false, grid: false, grain: false,
    glow: 'linear-gradient(180deg, rgba(246,248,245,0.66) 0%, rgba(246,248,245,0) 28%), linear-gradient(0deg, rgba(38,49,43,0.34) 0%, rgba(38,49,43,0) 32%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'pill',
  },
  // 16 — split-title (reference FYP): light title zone on top with a
  // giant red lowercase keyword + selection handles, speaker panel
  // below, small white caption pill, floating original icon cards.
  'split-title': {
    layout: 'horizontal',
    bg: '#ECEEF0', text: '#191B1E', muted: 'rgba(25,27,30,0.62)',
    faint: 'rgba(25,27,30,0.38)', accent: '#D92323', onAccent: '#FFFFFF',
    line: 'rgba(25,27,30,0.16)', cardBg: '#FFFFFF',
    margin: 56, panelTop: 780, panelHeight: 1140, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1608, captionSize: 40, captionWeight: 600, captionMaxWords: 4,
    captionCard: true, assetTop: 920, assetHeight: 260, assetCard: true,
    hookFont: SANS, hookSize: 168, hookWeight: 900, hookItalic: false,
    hookUpper: false, hookAlign: 'center', hookTop: 250,
    headerSize: 44, headerTop: 150,
    labelFont: SANS, labelWeight: 600, labelSpacing: 5,
    progressH: 6, footerBottom: 44, fadeDur: 12, riseDist: 26,
    pushEnd: 1.04, punch: 0.03, stroke: 3,
    frame: false, sideBar: false, grid: false, grain: false,
    glow: 'radial-gradient(ellipse 90% 42% at 50% 18%, rgba(255,255,255,0.9), transparent 65%)',
    quoteFont: SANS, quoteItalic: false, quoteUpper: false,
    lowerStyle: 'pill',
  },
  // 17 — kinetic-caption (reference FYP): full-frame speaker, 3-layer
  // kinetic captions (small sans / giant CAPS / serif italic), punch-in
  // on emphasis, dark motion-graphic scenes for lists/comparisons.
  'kinetic-caption': {
    layout: 'vertical',
    bg: '#101012', text: '#FFFFFF', muted: 'rgba(255,255,255,0.74)',
    faint: 'rgba(255,255,255,0.46)', accent: '#FFD60A', onAccent: '#101012',
    line: 'rgba(255,255,255,0.26)', cardBg: '#FFFFFF',
    margin: 64, panelTop: 0, panelHeight: 1920, panelRadius: 0,
    panelBorder: 'none', panelShadow: 'none',
    captionTop: 1140, captionSize: 46, captionWeight: 600, captionMaxWords: 4,
    captionCard: false, assetTop: 0, assetHeight: 1920, assetCard: false,
    hookFont: SANS, hookSize: 84, hookWeight: 900, hookItalic: false,
    hookUpper: true, hookAlign: 'center', hookTop: 168,
    headerSize: 44, headerTop: 150,
    labelFont: SANS, labelWeight: 700, labelSpacing: 7,
    progressH: 5, footerBottom: 56, fadeDur: 12, riseDist: 30,
    pushEnd: 1.06, punch: 0.09, stroke: 3.4,
    frame: false, sideBar: false, grid: false, grain: false,
    glow: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 24%), linear-gradient(0deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 40%)',
    quoteFont: SERIF, quoteItalic: true, quoteUpper: false,
    lowerStyle: 'block',
  },
};

const theme: Theme = THEMES[cfg.style] ?? THEMES['editorial-elegant'];
const styleId: StyleId = THEMES[cfg.style] ? cfg.style : 'editorial-elegant';
const isVertical = theme.layout === 'vertical';
const isSimple = SIMPLE_STYLES.includes(styleId);

/* ============================== Motion helpers ============================== */

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease =
  styleId === 'bold-authority' || styleId === 'vertical-bold'
    ? Easing.bezier(0.16, 1, 0.3, 1)
    : styleId === 'cinematic-story' || styleId === 'vertical-cinematic'
      ? Easing.bezier(0.4, 0, 0.2, 1)
      : Easing.bezier(0.22, 1, 0.36, 1);

const fadeIn = (frame: number, start: number, dur = theme.fadeDur) =>
  interpolate(frame, [start, start + Math.max(1, dur)], [0, 1], {...clamp, easing: ease});
const fadeWindow = (frame: number, a: number, b: number, dur = theme.fadeDur) => {
  const d = Math.min(dur, Math.max(1, (b - a) / 2));
  return Math.min(fadeIn(frame, a, d), 1 - fadeIn(frame, b - d, d));
};
const rise = (frame: number, start: number, dist = theme.riseDist, dur = 22) =>
  interpolate(frame, [start, start + dur], [dist, 0], {...clamp, easing: ease});
/** 0→1 progress of an asset's own entrance/count-up, eased per style. */
const assetProgress = (local: number, spanFrames: number) =>
  interpolate(local, [6, 6 + Math.max(20, spanFrames)], [0, 1], {...clamp, easing: ease});

/** Split "Dari nol, bisa." around its accent word for two-tone titles. */
const splitAccent = (text: string, accent: string): [string, string, string] => {
  if (!text) return ['', '', ''];
  if (!accent) return [text, '', ''];
  const i = text.toLowerCase().indexOf(accent.toLowerCase());
  if (i < 0) return [text, '', ''];
  return [text.slice(0, i), text.slice(i, i + accent.length), text.slice(i + accent.length)];
};

const Label: React.FC<{
  children: React.ReactNode;
  color?: string;
  size?: number;
  style?: React.CSSProperties;
}> = ({children, color, size = 23, style}) => (
  <div
    style={{
      fontFamily: theme.labelFont,
      fontSize: size,
      fontWeight: theme.labelWeight,
      letterSpacing: theme.labelSpacing,
      textTransform: 'uppercase',
      color: color ?? theme.accent,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Asset caption line under a graphic — serif italic on editorial styles,
 *  bold sans on authority/data/clean. */
const AssetTitle: React.FC<{title?: string; label?: string}> = ({title, label}) => {
  if (!title && !label) return null;
  const serif = ['editorial-elegant', 'cinematic-story', 'vertical-elegant', 'vertical-cinematic', 'simple-serif', 'simple-vertical', 'simple-soft'].includes(styleId);
  return (
    <div style={{textAlign: 'center', marginTop: 14}}>
      {title && (
        <div
          style={{
            fontFamily: serif ? SERIF : SANS,
            fontStyle: serif ? 'italic' : 'normal',
            fontWeight: serif ? 500 : styleId === 'bold-authority' ? 800 : 700,
            fontSize: serif ? 44 : 37,
            lineHeight: 1.2,
            color: theme.text,
            textTransform: styleId === 'bold-authority' || styleId === 'vertical-bold' ? 'uppercase' : 'none',
            padding: '0 24px',
          }}
        >
          {title}
        </div>
      )}
      {label && (
        <Label color={theme.muted} size={20} style={{marginTop: 16}}>
          {label}
        </Label>
      )}
    </div>
  );
};

/* ============================== Generic assets ==============================
   One renderer per type, driven entirely by config.assets. Colours, stroke
   weight and fill treatment follow the active style, so the same asset
   reads as hairline line-art (elegant), solid blocks (bold), a gauge card
   (data) or a friendly rounded graphic (clean). */

const filled = [
  'bold-authority', 'data-motion', 'clean-creator',
  'vertical-bold', 'vertical-data', 'vertical-creator',
].includes(styleId);

const DotsAsset: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  const items = (a.items?.length ? a.items : ['1', '2', '3', '4', '5']).slice(0, 8);
  const n = items.length;
  const W = 780;
  const step = n > 1 ? (W - 160) / (n - 1) : 0;
  const draw = assetProgress(local, 80);
  return (
    <div>
      <svg width={W} height="196" viewBox={`0 0 ${W} 196`} style={{display: 'block', margin: '0 auto'}}>
        <line x1="40" y1="88" x2={40 + (W - 80) * draw} y2="88" stroke={theme.line} strokeWidth={theme.stroke} />
        {items.map((it, i) => {
          const cx = n > 1 ? 80 + i * step : W / 2;
          const o = fadeIn(local, 12 + i * 14, 18);
          const r = interpolate(local, [12 + i * 14, 44 + i * 14], [4, 27], {...clamp, easing: ease});
          const hot = i === Math.floor(n / 2);
          const col = hot ? theme.accent : theme.text;
          const showLabel = !/^\d+$/.test(it) && it.length <= 14;
          return (
            <g key={i} opacity={o}>
              <circle
                cx={cx} cy="88" r={r}
                fill={filled ? (hot ? theme.accent : theme.text) : 'none'}
                fillOpacity={filled && !hot ? 0.25 : 1}
                stroke={col} strokeWidth={theme.stroke}
              />
              {!filled && <circle cx={cx} cy="88" r="3.5" fill={col} />}
              {showLabel && (
                <text x={cx} y="160" textAnchor="middle" fontFamily={SANS} fontSize="24" fill={theme.muted}>
                  {it}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <AssetTitle title={a.title} label={a.label} />
    </div>
  );
};

const StaircaseAsset: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  const items = (a.items?.length ? a.items : ['1', '2', '3', '4', '5', '6']).slice(0, 8);
  const steps = items.length;
  const W = 720;
  const H = 320;
  const w = (W - 60) / steps;
  const h = (H - 70) / steps;
  const pts: string[] = [`30,${H - 20}`];
  for (let i = 0; i < steps; i++) {
    pts.push(`${30 + i * w},${H - 20 - (i + 1) * h}`);
    pts.push(`${30 + (i + 1) * w},${H - 20 - (i + 1) * h}`);
  }
  const path = 'M' + pts.join(' L');
  const len = 1600;
  const draw = assetProgress(local, 90);
  return (
    <div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{display: 'block', margin: '0 auto'}}>
        {filled &&
          items.map((_, i) => {
            const o = fadeIn(local, 14 + i * 12, 16);
            return (
              <rect
                key={i}
                x={30 + i * w + 3}
                y={H - 20 - (i + 1) * h}
                width={w - 6}
                height={(i + 1) * h}
                rx={styleId === 'clean-creator' || styleId === 'vertical-creator' ? 10 : 3}
                fill={i === steps - 1 ? theme.accent : theme.text}
                opacity={o * (i === steps - 1 ? 1 : 0.22)}
              />
            );
          })}
        <path
          d={path} fill="none" stroke={theme.accent}
          strokeWidth={theme.stroke + 0.6} strokeLinejoin="round"
          strokeDasharray={len} strokeDashoffset={len * (1 - draw)}
        />
        {items.map((it, i) => (
          <text
            key={i}
            x={30 + i * w + w / 2}
            y={H - 20 - (i + 1) * h - 16}
            textAnchor="middle" fontFamily={SANS}
            fontSize={it.length > 3 ? 24 : 30}
            fontWeight={filled ? 700 : 400}
            fill={theme.text}
            opacity={fadeIn(local, 20 + i * 12, 16)}
          >
            {it}
          </text>
        ))}
        <circle cx={30 + steps * w} cy={H - 20 - steps * h} r="6" fill={theme.accent} opacity={fadeIn(local, 105, 16)} />
      </svg>
      <AssetTitle title={a.title} label={a.label} />
    </div>
  );
};

const ArcAsset: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  const max = a.max && a.max > 0 ? a.max : 100;
  const target = Math.min(a.value ?? max, max);
  const span = Math.min(210, Math.max(60, (a.to - a.from) * FPS * 0.8));
  const value = target * assetProgress(local, span);
  const frac = max > 0 ? value / max : 0;
  const cx = 360;
  const cy = 292;
  const r = 246;
  const angle = Math.PI * (1 - frac);
  const nx = cx + (r - 40) * Math.cos(angle);
  const ny = cy - (r - 40) * Math.sin(angle);
  const arcLen = Math.PI * r;
  const arcW = filled ? 17 : theme.stroke + 1;
  const serif = ['editorial-elegant', 'cinematic-story', 'vertical-elegant', 'vertical-cinematic', 'simple-serif', 'simple-vertical', 'simple-soft'].includes(styleId);
  return (
    <div>
      <svg width="720" height="348" viewBox="0 0 720 348" style={{display: 'block', margin: '0 auto'}}>
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={theme.line} strokeWidth={arcW} strokeLinecap="round" />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke={theme.accent} strokeWidth={arcW} strokeLinecap="round"
          strokeDasharray={arcLen} strokeDashoffset={arcLen * (1 - frac)}
        />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={theme.text} strokeWidth={filled ? 5 : 2} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={filled ? 11 : 6} fill={theme.text} />
        <text x={cx - r} y={cy + 44} textAnchor="middle" fontFamily={SANS} fontSize="26" fill={theme.muted}>0</text>
        <text x={cx + r} y={cy + 44} textAnchor="middle" fontFamily={SANS} fontSize="26" fill={theme.muted}>{max}</text>
        <text
          x={cx} y={cy - 64} textAnchor="middle"
          fontFamily={serif ? SERIF : SANS}
          fontWeight={serif ? 500 : 800}
          fontSize={serif ? 96 : 104}
          fill={theme.text}
        >
          {Math.round(value)}
          {a.unit ?? ''}
        </text>
      </svg>
      <AssetTitle title={a.title} label={a.label} />
    </div>
  );
};

const TimelineAsset: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  const items = (a.items?.length ? a.items : ['1', '2', '3', '4', '5', '6']).slice(0, 8);
  const n = items.length;
  const W = 780;
  const step = n > 1 ? (W - 120) / (n - 1) : 0;
  const draw = assetProgress(local, 95);
  return (
    <div style={{paddingTop: 26}}>
      <svg width={W} height="200" viewBox={`0 0 ${W} 200`} style={{display: 'block', margin: '0 auto'}}>
        <line x1="60" y1="92" x2={60 + (W - 120) * draw} y2="92" stroke={theme.accent} strokeWidth={theme.stroke + 0.6} strokeLinecap="round" />
        {items.map((it, i) => {
          const cx = n > 1 ? 60 + i * step : W / 2;
          const o = fadeIn(local, 14 + i * 15, 16);
          const last = i === n - 1;
          return (
            <g key={i} opacity={o}>
              {filled ? (
                <circle cx={cx} cy="92" r={last ? 15 : 10} fill={last ? theme.accent : theme.text} fillOpacity={last ? 1 : 0.35} />
              ) : (
                <line x1={cx} y1="74" x2={cx} y2="110" stroke={theme.text} strokeWidth={theme.stroke} />
              )}
              <text x={cx} y="156" textAnchor="middle" fontFamily={SANS} fontSize={it.length > 4 ? 22 : 26} fill={theme.muted}>
                {it}
              </text>
            </g>
          );
        })}
      </svg>
      <AssetTitle title={a.title} label={a.label} />
    </div>
  );
};

const BarsAsset: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  // items: "Label:80" carries its own value; plain labels get rising values.
  const rawItems = (a.items?.length ? a.items : ['A', 'B', 'C']).slice(0, 6);
  const parsed = rawItems.map((it, i) => {
    const m = it.match(/^(.*?)[\s:]+([\d.,]+)\s*%?$/);
    if (m && m[1]) return {label: m[1], value: parseFloat(m[2].replace(',', '.'))};
    if (/^[\d.,]+$/.test(it)) return {label: it, value: parseFloat(it.replace(',', '.'))};
    return {label: it, value: 35 + i * (60 / Math.max(1, rawItems.length - 1))};
  });
  const maxV = Math.max(a.max ?? 0, ...parsed.map((p) => p.value), 1);
  const W = 720;
  const H = 330;
  const base = H - 56;
  const slot = (W - 80) / parsed.length;
  const barW = Math.min(96, slot * 0.58);
  const p = assetProgress(local, 85);
  return (
    <div>
      {a.title && (
        <div style={{textAlign: 'center', marginBottom: 8}}>
          <Label size={21}>{a.title}</Label>
        </div>
      )}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{display: 'block', margin: '0 auto'}}>
        <line x1="30" y1={base} x2={W - 30} y2={base} stroke={theme.line} strokeWidth={theme.stroke} />
        {parsed.map((b, i) => {
          const bh = (base - 70) * (b.value / maxV) * p;
          const x = 40 + i * slot + (slot - barW) / 2;
          const hot = b.value === Math.max(...parsed.map((q) => q.value));
          return (
            <g key={i}>
              <rect
                x={x} y={base - bh} width={barW} height={Math.max(0, bh)}
                rx={styleId === 'clean-creator' || styleId === 'vertical-creator' ? 14 : 4}
                fill={hot ? theme.accent : theme.text}
                opacity={hot ? 1 : filled ? 0.3 : 0.55}
              />
              <text x={x + barW / 2} y={base - bh - 16} textAnchor="middle" fontFamily={SANS} fontSize="30" fontWeight="700" fill={theme.text}>
                {Math.round(b.value * p)}
                {a.unit ?? ''}
              </text>
              <text x={x + barW / 2} y={base + 40} textAnchor="middle" fontFamily={SANS} fontSize="24" fill={theme.muted}>
                {b.label.length > 12 ? b.label.slice(0, 12) + '…' : b.label}
              </text>
            </g>
          );
        })}
      </svg>
      {a.label && (
        <div style={{textAlign: 'center'}}>
          <Label color={theme.muted} size={20}>{a.label}</Label>
        </div>
      )}
    </div>
  );
};

const BigNumberAsset: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  const target = a.value ?? 0;
  const span = Math.min(150, Math.max(50, (a.to - a.from) * FPS * 0.55));
  const value = target * assetProgress(local, span);
  const shown = Number.isInteger(target) ? Math.round(value) : value.toFixed(1);
  const serif = ['editorial-elegant', 'cinematic-story', 'vertical-elegant', 'vertical-cinematic', 'simple-serif', 'simple-vertical', 'simple-soft'].includes(styleId);
  return (
    <div style={{textAlign: 'center', paddingTop: 18}}>
      {a.label && <Label size={21} style={{marginBottom: 10}}>{a.label}</Label>}
      <div
        style={{
          fontFamily: serif ? SERIF : SANS,
          fontWeight: serif ? 500 : 900,
          fontSize: 208,
          lineHeight: 1.02,
          color: theme.text,
          letterSpacing: serif ? 0 : -3,
        }}
      >
        {shown}
        <span style={{color: theme.accent, fontSize: 96}}>{a.unit ?? ''}</span>
      </div>
      <div style={{width: 120, height: filled ? 6 : 2, background: theme.accent, margin: '26px auto 0', borderRadius: 3}} />
      {a.title && (
        <div
          style={{
            fontFamily: serif ? SERIF : SANS,
            fontStyle: serif ? 'italic' : 'normal',
            fontWeight: serif ? 500 : 700,
            fontSize: serif ? 44 : 38,
            color: theme.text,
            marginTop: 26,
            padding: '0 30px',
            lineHeight: 1.2,
          }}
        >
          {a.title}
        </div>
      )}
    </div>
  );
};

const ChecklistAsset: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  const items = (a.items?.length ? a.items : [a.title ?? '']).filter(Boolean).slice(0, 5);
  return (
    <div style={{width: 700, margin: '0 auto'}}>
      {a.title && (
        <div style={{textAlign: 'center', marginBottom: 26}}>
          <Label size={21}>{a.title}</Label>
        </div>
      )}
      {items.map((it, i) => {
        const o = fadeIn(local, 12 + i * 20, 18);
        const x = interpolate(local, [12 + i * 20, 34 + i * 20], [36, 0], {...clamp, easing: ease});
        const checkDraw = interpolate(local, [22 + i * 20, 40 + i * 20], [0, 1], clamp);
        return (
          <div
            key={i}
            style={{
              display: 'flex', alignItems: 'center', gap: 24,
              opacity: o, transform: `translateX(${x}px)`,
              padding: '15px 6px',
              borderBottom: i < items.length - 1 ? `1px solid ${theme.line}` : 'none',
            }}
          >
            <svg width="52" height="52" viewBox="0 0 52 52" style={{flexShrink: 0}}>
              <circle
                cx="26" cy="26" r="23"
                fill={filled ? theme.accent : 'none'}
                stroke={theme.accent} strokeWidth={theme.stroke}
              />
              <path
                d="M15 27 L23 35 L38 18" fill="none"
                stroke={filled ? theme.onAccent : theme.accent}
                strokeWidth={filled ? 5 : 3} strokeLinecap="round" strokeLinejoin="round"
                strokeDasharray="34" strokeDashoffset={34 * (1 - checkDraw)}
              />
            </svg>
            <div
              style={{
                fontFamily: SANS,
                fontSize: it.length > 34 ? 34 : 41,
                fontWeight: styleId === 'bold-authority' || styleId === 'vertical-bold' ? 800 : 600,
                color: theme.text,
                lineHeight: 1.22,
                textTransform: styleId === 'bold-authority' || styleId === 'vertical-bold' ? 'uppercase' : 'none',
              }}
            >
              {it}
            </div>
          </div>
        );
      })}
      {a.label && (
        <div style={{textAlign: 'center', marginTop: 24}}>
          <Label color={theme.muted} size={20}>{a.label}</Label>
        </div>
      )}
    </div>
  );
};

const QuoteAsset: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  const text = a.title ?? '';
  const [before, accentPart, after] = splitAccent(text, cfg.endingAccent);
  const lineW = interpolate(local, [16, 52], [0, 180], {...clamp, easing: ease});
  const size = text.length > 42 ? 58 : text.length > 26 ? 72 : 92;
  return (
    <div style={{textAlign: 'center', paddingTop: 24}}>
      <div
        style={{
          fontFamily: theme.quoteFont,
          fontStyle: theme.quoteItalic ? 'italic' : 'normal',
          fontWeight: styleId === 'bold-authority' || styleId === 'vertical-bold' ? 900 : ['editorial-elegant', 'cinematic-story', 'vertical-elegant', 'vertical-cinematic', 'simple-serif', 'simple-vertical', 'simple-soft'].includes(styleId) ? 500 : 800,
          fontSize: size,
          lineHeight: 1.18,
          color: theme.text,
          textTransform: theme.quoteUpper ? 'uppercase' : 'none',
          padding: '0 36px',
        }}
      >
        {theme.quoteItalic ? '“' : ''}
        {before}
        {accentPart && <span style={{color: theme.accent}}>{accentPart}</span>}
        {after}
        {theme.quoteItalic ? '”' : ''}
      </div>
      <div style={{width: lineW, height: filled ? 6 : 2, background: theme.accent, margin: '40px auto 0', borderRadius: 3}} />
      {a.label && <Label color={theme.muted} size={20} style={{marginTop: 32}}>{a.label}</Label>}
    </div>
  );
};

const AssetGraphic: React.FC<{a: AssetConfig; frame: number}> = ({a, frame}) => {
  const local = frame - a.from * FPS;
  switch (a.type) {
    case 'dots': return <DotsAsset a={a} local={local} />;
    case 'staircase': return <StaircaseAsset a={a} local={local} />;
    case 'arc': return <ArcAsset a={a} local={local} />;
    case 'timeline': return <TimelineAsset a={a} local={local} />;
    case 'bars': return <BarsAsset a={a} local={local} />;
    case 'big-number': return <BigNumberAsset a={a} local={local} />;
    case 'checklist': return <ChecklistAsset a={a} local={local} />;
    case 'quote': return <QuoteAsset a={a} local={local} />;
    default: return <QuoteAsset a={a} local={local} />;
  }
};

/* ============================== Captions ============================== */

type Chunk = {words: Word[]; start: number; end: number};
const chunks: Chunk[] = [];
{
  let cur: Word[] = [];
  const flush = (last: Word, tail: number) => {
    if (cur.length) chunks.push({words: cur, start: cur[0].t, end: last.t + tail});
    cur = [];
  };
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const gap = next ? next.t - w.t : 0;
    if (cur.length >= theme.captionMaxWords || /[.!?]$/.test(w.w) || gap > 0.9) {
      flush(w, gap > 0.9 ? 0.8 : 0.55);
    }
  });
  if (cur.length) flush(cur[cur.length - 1], 0.8);
}

const captionWordStyle = (active: boolean, spoken: boolean, emph: boolean): React.CSSProperties => {
  const base: React.CSSProperties = {
    color: spoken ? theme.text : theme.faint,
    display: 'inline-block',
    borderRadius: 8,
  };
  switch (styleId) {
    case 'bold-authority':
    case 'vertical-bold':
      return {
        ...base,
        textTransform: emph ? 'uppercase' : 'none',
        ...(active
          ? {background: theme.accent, color: theme.onAccent, padding: '0 14px', transform: emph ? 'scale(1.07)' : 'scale(1.03)'}
          : emph && spoken
            ? {color: theme.accent}
            : {}),
      };
    case 'cinematic-story':
    case 'vertical-cinematic':
      return {
        ...base,
        ...(active
          ? {
              color: theme.accent,
              borderBottom: `2px solid ${theme.accent}`,
              paddingBottom: 3,
              ...(emph ? {fontFamily: SERIF, fontStyle: 'italic' as const} : {}),
            }
          : {}),
      };
    case 'data-motion':
    case 'vertical-data':
      return {
        ...base,
        ...(active
          ? {color: theme.accent, background: 'rgba(45,212,191,0.16)', padding: '0 10px', fontWeight: 800}
          : emph && spoken
            ? {color: theme.accent, fontWeight: 800}
            : {}),
      };
    case 'clean-creator':
    case 'vertical-creator':
      return {
        ...base,
        borderRadius: 999,
        ...(active
          ? emph
            ? {color: theme.accent, background: 'rgba(255,107,87,0.18)', padding: '0 16px', fontWeight: 800}
            : {color: theme.accent, fontWeight: 800}
          : emph && spoken
            ? {color: theme.accent}
            : {}),
      };
    case 'simple-serif':
    case 'simple-light':
    case 'simple-mono':
    case 'simple-vertical':
    case 'simple-soft':
      // Simple-elegant: active word only changes colour; no blocks,
      // no underlines, no scaling. Emphasis may turn serif italic.
      return {
        ...base,
        ...(active
          ? {
              color: theme.accent,
              ...(emph && styleId !== 'simple-mono' && styleId !== 'simple-light'
                ? {fontFamily: SERIF, fontStyle: 'italic' as const}
                : {}),
            }
          : {}),
      };
    default: // editorial-elegant
      return {
        ...base,
        borderBottom: active ? `2px solid ${theme.accent}` : '2px solid transparent',
        paddingBottom: 3,
        ...(active
          ? {
              color: theme.accent,
              ...(emph ? {fontFamily: SERIF, fontStyle: 'italic' as const} : {}),
            }
          : {}),
      };
  }
};

/* ============ Reference styles: split-title + kinetic-caption ============ */

/** Original SVG glyphs for floating icon cards / graphic scenes.
 *  Drawn here, never copied from a reference video. */
const IconGlyph: React.FC<{icon?: string; color?: string; size?: number}> = ({
  icon = 'check', color = '#191B1E', size = 120,
}) => {
  const common = {
    fill: 'none', stroke: color, strokeWidth: 7,
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 120 120">
      {icon === 'phone' && (
        <>
          <rect x="36" y="10" width="48" height="100" rx="12" {...common} />
          <line x1="50" y1="94" x2="70" y2="94" {...common} />
          <circle cx="60" cy="24" r="3.5" fill={color} />
        </>
      )}
      {icon === 'grid' && (
        <>
          <rect x="16" y="16" width="38" height="38" rx="7" {...common} />
          <rect x="66" y="16" width="38" height="38" rx="7" {...common} />
          <rect x="16" y="66" width="38" height="38" rx="7" {...common} />
          <rect x="66" y="66" width="38" height="38" rx="7" fill={color} />
        </>
      )}
      {icon === 'tag' && (
        <>
          <path d="M18 18 h44 l40 40 -44 44 -40 -40 z" {...common} />
          <circle cx="38" cy="38" r="7" fill={color} />
        </>
      )}
      {icon === 'person' && (
        <>
          <circle cx="60" cy="38" r="20" fill={color} />
          <path d="M22 104 c4 -26 20 -38 38 -38 s34 12 38 38 z" fill={color} />
        </>
      )}
      {icon === 'chart' && (
        <>
          <line x1="18" y1="104" x2="104" y2="104" {...common} />
          <rect x="28" y="66" width="16" height="38" fill={color} opacity="0.45" />
          <rect x="54" y="46" width="16" height="58" fill={color} opacity="0.7" />
          <rect x="80" y="24" width="16" height="80" fill={color} />
        </>
      )}
      {(icon === 'check' || !['phone', 'grid', 'tag', 'person', 'chart'].includes(icon)) && (
        <>
          <circle cx="60" cy="60" r="44" {...common} />
          <path d="M40 62 l14 14 l28 -32" {...common} strokeWidth={9} />
        </>
      )}
    </svg>
  );
};

const FONT_FACE = `
  @font-face { font-family: 'Inter'; src: url(${staticFile('fonts/Inter.ttf')}) format('truetype'); font-weight: 100 900; }
  @font-face { font-family: 'Playfair Display'; src: url(${staticFile('fonts/PlayfairDisplay.ttf')}) format('truetype'); font-weight: 400 900; }
  @font-face { font-family: 'Playfair Display'; src: url(${staticFile('fonts/PlayfairDisplay-Italic.ttf')}) format('truetype'); font-style: italic; font-weight: 400 900; }
`;

/** kinetic-caption 3-layer caption: small sans line, giant CAPS keyword,
 *  serif-italic insert — grouped from the current chunk, word by word. */
const KineticCaption: React.FC<{chunk: Chunk; t: number}> = ({chunk, t}) => {
  const italicSet = new Set(
    (cfg.kineticItalicWords ?? []).map((w) => w.toLowerCase()),
  );
  type Layer = 'small' | 'giant' | 'italic';
  const layerOf = (w: Word): Layer => {
    const bare = w.w.toLowerCase().replace(/[^\p{L}\p{N}.,%]/gu, '');
    if (isEmphasis(w.w)) return 'giant';
    if (italicSet.has(bare)) return 'italic';
    return 'small';
  };
  const groups: {layer: Layer; words: Word[]}[] = [];
  for (const w of chunk.words) {
    const layer = layerOf(w);
    const last = groups[groups.length - 1];
    if (last && last.layer === layer) last.words.push(w);
    else groups.push({layer, words: [w]});
  }
  const shadow = '0 4px 22px rgba(0,0,0,0.8)';
  return (
    <div style={{textAlign: 'center'}}>
      {groups.map((g, gi) => {
        const text = g.words.map((w) => w.w).join(' ');
        const firstT = g.words[0].t;
        const pop = interpolate(t, [firstT, firstT + 0.16], [0.92, 1], clamp);
        const fade = interpolate(t, [firstT - 0.05, firstT + 0.12], [0.25, 1], clamp);
        if (g.layer === 'giant') {
          const bare = text.replace(/[^\p{L}\p{N}.,% ]/gu, '');
          const size = bare.length <= 8 ? 124 : bare.length <= 13 ? 100 : 80;
          return (
            <div
              key={gi}
              style={{
                fontFamily: SANS, fontWeight: 900, fontSize: size,
                lineHeight: 1.04, textTransform: 'uppercase',
                color: /\d/.test(text) ? '#FFD60A' : '#FFFFFF',
                textShadow: shadow, opacity: fade,
                transform: `scale(${pop})`,
              }}
            >
              {bare}
            </div>
          );
        }
        if (g.layer === 'italic') {
          return (
            <div
              key={gi}
              style={{
                fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600,
                fontSize: 62, lineHeight: 1.12, color: '#FFD60A',
                textShadow: shadow, opacity: fade,
              }}
            >
              {text}
            </div>
          );
        }
        return (
          <div
            key={gi}
            style={{
              fontFamily: SANS, fontWeight: 600, fontSize: 46,
              lineHeight: 1.2, color: '#FFFFFF',
              textShadow: shadow, opacity: fade,
            }}
          >
            {g.words.map((w, i) => {
              const active =
                t >= w.t &&
                (chunk.words.indexOf(w) === chunk.words.length - 1 ||
                  t < chunk.words[chunk.words.indexOf(w) + 1].t);
              return (
                <span
                  key={i}
                  style={{
                    color: active ? '#FFD60A' : '#FFFFFF',
                    marginRight: i < g.words.length - 1 ? '0.26em' : 0,
                  }}
                >
                  {w.w}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

/** kinetic-caption dark motion-graphic scene: letter-spaced header,
 *  original illustration left, stacked white list cards right, or a
 *  two-column comparison card. Content comes from the asset config. */
const KineticGraphicScene: React.FC<{a: AssetConfig; local: number}> = ({a, local}) => {
  const items = a.items ?? [];
  const isCompare = a.type === 'bars' && items.length >= 2;
  const parsed = items.map((it) => {
    const [label, val] = it.split(':');
    return {label: (label ?? it).trim(), val: (val ?? '').trim()};
  });
  const header = (a.title || 'perhatikan').toUpperCase();
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 90% 60% at 50% 32%, #26262B 0%, #101012 70%)', zIndex: 3}}>
      {/* header label with accent rule */}
      <div style={{position: 'absolute', top: 150, left: 84, right: 84, display: 'flex', alignItems: 'center', gap: 22}}>
        <div style={{width: 54, height: 5, background: '#FFD60A', borderRadius: 3}} />
        <div style={{fontFamily: SANS, fontWeight: 700, fontSize: 27, letterSpacing: 7, color: 'rgba(255,255,255,0.88)'}}>
          {header}
        </div>
      </div>

      {isCompare ? (
        <>
          {/* original illustration, upper left */}
          <div style={{position: 'absolute', top: 300, left: 110, opacity: fadeIn(local, 4, 16)}}>
            <div style={{width: 300, height: 300, borderRadius: 999, background: 'rgba(255,214,10,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <IconGlyph icon={a.icon ?? 'chart'} color="#FFD60A" size={190} />
            </div>
          </div>
          {/* stacked summary cards, upper right */}
          <div style={{position: 'absolute', top: 330, right: 84, width: 470, display: 'flex', flexDirection: 'column', gap: 26}}>
            {parsed.slice(0, 2).map((it, i) => (
              <div
                key={i}
                style={{
                  background: '#FFFFFF', borderRadius: 26, padding: '30px 36px',
                  opacity: fadeIn(local, 14 + i * 16, 16),
                  transform: `translateY(${rise(local, 14 + i * 16, 34)}px)`,
                  boxShadow: '0 24px 54px rgba(0,0,0,0.45)',
                }}
              >
                <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 40, color: '#191B1E', textTransform: 'uppercase'}}>
                  {it.label}
                </div>
                <div style={{fontFamily: SANS, fontSize: 28, color: 'rgba(25,27,30,0.58)', marginTop: 4}}>
                  {it.val}{a.unit ?? ''} views
                </div>
              </div>
            ))}
          </div>
          {/* two-column comparison card */}
          <div style={{position: 'absolute', top: 1010, left: 84, right: 84, display: 'flex', gap: 30, opacity: fadeIn(local, 44, 18), transform: `translateY(${rise(local, 44, 40)}px)`}}>
            {parsed.slice(0, 2).map((it, i) => {
              const winner = a.compareWinner === i;
              const loser = a.compareWinner !== undefined && !winner;
              return (
                <div
                  key={i}
                  style={{
                    flex: 1, background: '#FFFFFF', borderRadius: 32,
                    padding: '44px 30px 38px', textAlign: 'center',
                    boxShadow: '0 28px 60px rgba(0,0,0,0.5)',
                    border: winner ? '5px solid #22C55E' : '5px solid transparent',
                  }}
                >
                  <IconGlyph icon={i === 0 ? 'chart' : 'grid'} color="#191B1E" size={104} />
                  <div style={{fontFamily: SANS, fontWeight: 900, fontSize: 52, color: '#191B1E', textTransform: 'uppercase', marginTop: 18}}>
                    {it.label}
                  </div>
                  <div style={{fontFamily: SANS, fontSize: 32, color: 'rgba(25,27,30,0.6)', marginTop: 6}}>
                    {it.val}{a.unit ?? ''} views
                  </div>
                  <div
                    style={{
                      width: 76, height: 76, borderRadius: 999, margin: '28px auto 0',
                      background: winner ? '#22C55E' : loser ? '#E5484D' : 'rgba(25,27,30,0.14)',
                      color: '#FFFFFF', fontFamily: SANS, fontWeight: 900,
                      fontSize: 44, lineHeight: '76px',
                    }}
                  >
                    {winner ? '✓' : loser ? '✕' : '·'}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div style={{position: 'absolute', top: 380, left: 110, opacity: fadeIn(local, 4, 16)}}>
            <div style={{width: 320, height: 320, borderRadius: 999, background: 'rgba(255,214,10,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <IconGlyph icon={a.icon ?? 'check'} color="#FFD60A" size={200} />
            </div>
          </div>
          <div style={{position: 'absolute', top: 400, right: 84, width: 500, display: 'flex', flexDirection: 'column', gap: 28}}>
            {(items.length ? items : [a.label || a.title || '']).slice(0, 4).map((it, i) => (
              <div
                key={i}
                style={{
                  background: '#FFFFFF', borderRadius: 26, padding: '32px 38px',
                  opacity: fadeIn(local, 14 + i * 18, 16),
                  transform: `translateY(${rise(local, 14 + i * 18, 36)}px)`,
                  boxShadow: '0 24px 54px rgba(0,0,0,0.45)',
                  fontFamily: SANS, fontWeight: 800, fontSize: 40, color: '#191B1E',
                }}
              >
                {it}
              </div>
            ))}
          </div>
        </>
      )}
    </AbsoluteFill>
  );
};

/* ============================== Main ============================== */

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")";

export const ClipEdit: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const dur = cfg.durationSec;

  const chunk = chunks.find((c) => t >= c.start - 0.08 && t < c.end + 0.25);
  const chunkOpacity = chunk
    ? Math.min(
        interpolate(t, [chunk.start - 0.08, chunk.start + 0.18], [0, 1], clamp),
        interpolate(t, [chunk.end, chunk.end + 0.25], [1, 0], clamp),
      )
    : 0;

  // Slow push-in + a punch bump on every emphasis word (bold style hits hard)
  const push = interpolate(t, [0, dur], [1, theme.pushEnd], {...clamp, easing: ease});
  let punch = 0;
  for (const w of words) {
    if (!isEmphasis(w.w)) continue;
    const d = Math.abs(t - w.t);
    if (d < 0.45) punch = Math.max(punch, theme.punch * (1 - d / 0.45));
  }
  // Crop toward the speaker during wide shots (config.crop.wideRanges)
  let wideF = 0;
  for (const [a, b] of cfg.crop.wideRanges) {
    const inF = a <= 0.01 ? 1 : interpolate(t, [a - 0.06, a + 0.06], [0, 1], clamp);
    const outF = b >= dur - 0.01 ? 1 : interpolate(t, [b - 0.06, b + 0.06], [1, 0], clamp);
    wideF = Math.max(wideF, Math.min(inF, outF));
  }
  const wideScale = 1 + ((cfg.crop.wideScale || 1) - 1) * wideF;
  const cropScale = isVertical ? Math.max(0.5, cfg.crop.scale ?? 1) : 1;
  const scale = push * (1 + punch) * wideScale * cropScale;
  // Vertical crop focus: object-position x selects which vertical slice of
  // the horizontal source fills the 9:16 frame. wideX retargets it during
  // wide two-shots (speaker far left/right), interpolated with wideF.
  const baseCropX = Math.min(1, Math.max(0, cfg.crop.x ?? 0.5));
  const wideCropX =
    cfg.crop.wideX === undefined ? baseCropX : Math.min(1, Math.max(0, cfg.crop.wideX));
  const cropX = baseCropX + (wideCropX - baseCropX) * wideF;
  const originY = (cfg.crop.origin || '').split(' ')[1] || (isVertical ? '38%' : '45%');
  const origin = isVertical
    ? `${Math.round(cropX * 100)}% ${originY}`
    : wideF > 0.5
      ? cfg.crop.origin
      : '50% 45%';

  const hookO = fadeWindow(frame, 0, 3.6 * FPS, 20);
  const headerO = fadeIn(frame, 3.3 * FPS, 22);
  const lowerStart = Math.min(2.6, dur * 0.12);
  const lowerEnd = Math.min(7.2, Math.max(lowerStart + 1.6, dur * 0.32));
  const lowerO = fadeWindow(frame, lowerStart * FPS, lowerEnd * FPS, 18);
  const endingText = cfg.endingQuote || cfg.hookTitle;
  const endStart = Math.max(0, dur - 1.5);
  const endO = endingText
    ? fadeIn(frame, endStart * FPS, styleId === 'cinematic-story' ? 36 : styleId === 'bold-authority' ? 14 : 26)
    : 0;
  const progress = Math.min(1, t / dur);

  const [hookBefore, hookAccentPart, hookAfter] = splitAccent(cfg.hookTitle, cfg.hookAccent);
  const [endBefore, endAccentPart, endAfter] = splitAccent(endingText, cfg.endingAccent || cfg.hookAccent);
  const accentSpan = (part: string) => (
    <span
      style={{
        color: theme.accent,
        fontStyle: ['editorial-elegant', 'cinematic-story', 'vertical-elegant', 'vertical-cinematic', 'simple-serif', 'simple-vertical', 'simple-soft'].includes(styleId)
          ? 'italic'
          : 'normal',
      }}
    >
      {part}
    </span>
  );

  const showChip = [
    'bold-authority', 'clean-creator', 'vertical-bold', 'vertical-creator',
  ].includes(styleId);

  /* ================= split-title (reference style 16) =================
     Light title zone on top: small context line, giant red lowercase
     keyword with selection handles, small sub-line. Speaker panel below
     (~55% of frame), small white caption pill inside the panel, one
     floating original icon card, brief white flash between segments. */
  if (styleId === 'split-title') {
    const curAsset =
      cfg.assets.find((a) => t >= a.from && t < a.to) ??
      [...cfg.assets].reverse().find((a) => t >= a.from) ??
      cfg.assets[0];
    const keyword = (
      curAsset?.keyword || cfg.hookAccent || 'penting'
    ).toLowerCase();
    const kwSize =
      keyword.length <= 6 ? 196 : keyword.length <= 9 ? 164 : keyword.length <= 12 ? 132 : 108;
    const segStart = curAsset ? curAsset.from : 0;
    const kwO = fadeIn(frame, segStart * FPS, 10);
    const kwRise = rise(frame, segStart * FPS, 34, 16);
    const contextTop = curAsset?.contextTop || cfg.showLabel || '';
    const contextBottom = curAsset?.contextBottom || curAsset?.label || '';
    // brief white flash at each segment boundary
    let flash = 0;
    for (const a of cfg.assets) {
      if (a.from <= 0.05) continue;
      const d = Math.abs(t - a.from);
      if (d < 0.09) flash = Math.max(flash, 0.38 * (1 - d / 0.09));
    }
    return (
      <AbsoluteFill style={{background: theme.bg, fontFamily: SANS, color: theme.text, overflow: 'hidden'}}>
        <style>{FONT_FACE}</style>
        <AbsoluteFill style={{background: theme.glow}} />
        <div style={{position: 'absolute', top: 0, left: 0, height: theme.progressH, width: `${progress * 100}%`, background: theme.accent, zIndex: 6}} />

        {/* title zone */}
        <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 780, zIndex: 2}}>
          {contextTop && (
            <div style={{position: 'absolute', top: 168, left: 80, right: 80, textAlign: 'center', fontSize: 40, fontWeight: 500, color: theme.muted, opacity: kwO}}>
              {contextTop}
            </div>
          )}
          <div
            style={{
              position: 'absolute', top: 248, left: 40, right: 40,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26,
              opacity: kwO, transform: `translateY(${kwRise}px)`,
            }}
          >
            <div style={{width: 20, height: 20, border: `4px solid ${theme.muted}`, flexShrink: 0}} />
            <div
              style={{
                fontWeight: 900, fontSize: kwSize, lineHeight: 1.02,
                letterSpacing: -3, color: theme.accent, textAlign: 'center',
                textShadow: '0 10px 34px rgba(217,35,35,0.28)',
              }}
            >
              {keyword}
            </div>
            <div style={{width: 20, height: 20, border: `4px solid ${theme.muted}`, flexShrink: 0}} />
          </div>
          {contextBottom && (
            <div style={{position: 'absolute', top: 248 + kwSize + 34, left: 80, right: 80, textAlign: 'center', fontSize: 38, fontWeight: 500, color: theme.muted, opacity: kwO}}>
              {contextBottom}
            </div>
          )}
          {cfg.footerCredit && (
            <div style={{position: 'absolute', bottom: 26, left: 80, right: 80, textAlign: 'center'}}>
              <Label color={theme.faint} size={18} style={{letterSpacing: 3}}>
                {cfg.footerCredit}
              </Label>
            </div>
          )}
        </div>

        {/* speaker panel below */}
        <div style={{position: 'absolute', top: 780, left: 0, width: 1080, height: 1140, overflow: 'hidden', background: '#000', zIndex: 1}}>
          <div style={{width: '100%', height: '100%', transform: `scale(${scale})`, transformOrigin: origin}}>
            <OffthreadVideo
              src={staticFile('clip.mp4')}
              style={{
                width: '100%', height: '100%', objectFit: 'cover',
                objectPosition: `${Math.round(cropX * 100)}% 50%`,
              }}
            />
          </div>
          <AbsoluteFill style={{background: 'linear-gradient(0deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 30%)', pointerEvents: 'none'}} />
        </div>

        {/* floating original icon card, beside the speaker */}
        {curAsset && (
          <div
            style={{
              position: 'absolute', top: 920, left: 52, width: 224, zIndex: 4,
              background: 'rgba(255,255,255,0.96)', borderRadius: 36,
              padding: '22px 18px 26px', textAlign: 'center',
              boxShadow: '0 26px 56px rgba(0,0,0,0.34)',
              opacity: kwO, transform: `translateY(${kwRise}px)`,
            }}
          >
            <div style={{fontSize: 21, fontWeight: 600, color: theme.muted, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10}}>
              {keyword}
            </div>
            <IconGlyph icon={curAsset.icon ?? 'check'} color="#191B1E" size={128} />
          </div>
        )}

        {/* speaker lower-third pill */}
        {cfg.speakerName && (
          <div style={{position: 'absolute', top: 1486, left: 52, zIndex: 5, opacity: lowerO, background: '#FFFFFF', borderRadius: 999, padding: '14px 32px', boxShadow: '0 16px 38px rgba(0,0,0,0.28)'}}>
            <span style={{fontWeight: 800, fontSize: 34, color: '#191B1E'}}>{cfg.speakerName}</span>
            {cfg.speakerRole && (
              <span style={{fontSize: 24, color: theme.muted, marginLeft: 14}}>{cfg.speakerRole}</span>
            )}
          </div>
        )}

        {/* caption pill, bottom centre of the panel */}
        <div
          style={{
            position: 'absolute', top: theme.captionTop, left: 0, right: 0,
            display: 'flex', justifyContent: 'center', opacity: chunkOpacity, zIndex: 5,
          }}
        >
          {chunk && (
            <div
              style={{
                background: 'rgba(255,255,255,0.96)', borderRadius: 999,
                padding: '20px 42px', boxShadow: '0 18px 42px rgba(0,0,0,0.3)',
                fontSize: theme.captionSize, fontWeight: theme.captionWeight,
                lineHeight: 1.25, color: theme.text, textAlign: 'center',
                maxWidth: 880,
              }}
            >
              {chunk.words.map((w, i) => {
                const active = t >= w.t && (i === chunk.words.length - 1 || t < chunk.words[i + 1].t);
                return (
                  <span
                    key={i}
                    style={{
                      color: active ? theme.accent : theme.text,
                      fontWeight: active ? 800 : theme.captionWeight,
                      marginRight: i < chunk.words.length - 1 ? '0.26em' : 0,
                    }}
                  >
                    {w.w}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* segment flash */}
        {flash > 0.01 && (
          <AbsoluteFill style={{background: '#FFFFFF', opacity: flash, zIndex: 7, pointerEvents: 'none'}} />
        )}

        {/* ending quote on the light title-zone ground */}
        {endingText && (
          <AbsoluteFill
            style={{
              background: theme.bg, opacity: endO, zIndex: 8,
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', textAlign: 'center', padding: '0 96px',
            }}
          >
            {cfg.showLabel && <Label style={{marginBottom: 44}}>{cfg.showLabel}</Label>}
            <div style={{fontWeight: 900, fontSize: endingText.length > 34 ? 74 : 94, lineHeight: 1.16, letterSpacing: -1}}>
              {endBefore}
              {endAccentPart && <span style={{color: theme.accent}}>{endAccentPart}</span>}
              {endAfter}
            </div>
            <div style={{width: 120, height: 6, background: theme.accent, margin: '52px auto 40px', borderRadius: 3}} />
            {cfg.footerCredit && (
              <Label color={theme.faint} size={18} style={{letterSpacing: 4}}>
                {cfg.footerCredit}
              </Label>
            )}
          </AbsoluteFill>
        )}

        <Audio src={staticFile('music.mp3')} volume={0.08} />
      </AbsoluteFill>
    );
  }

  /* ================= kinetic-caption (reference style 17) =================
     Full-frame vertical speaker, 3-layer kinetic captions in the middle
     of the frame, punch-in on emphasis, and dark motion-graphic scenes
     (stacked list cards / two-column comparison) when the clip names a
     list or a comparison. Video stays mounted under the scene so the
     speech audio never drops. */
  if (styleId === 'kinetic-caption') {
    const sceneAsset = cfg.assets.find(
      (a) =>
        (a.type === 'bars' || a.type === 'checklist') &&
        t >= a.from + 0.8 &&
        t < Math.min(a.to, a.from + 6.2),
    );
    const sceneLocal = sceneAsset ? frame - (sceneAsset.from + 0.8) * FPS : 0;
    return (
      <AbsoluteFill style={{background: theme.bg, fontFamily: SANS, color: theme.text, overflow: 'hidden'}}>
        <style>{FONT_FACE}</style>

        {/* full-bleed speaker */}
        <div style={{position: 'absolute', top: 0, left: 0, width: 1080, height: 1920, overflow: 'hidden', background: '#000'}}>
          <div style={{width: '100%', height: '100%', transform: `scale(${scale})`, transformOrigin: origin}}>
            <OffthreadVideo
              src={staticFile('clip.mp4')}
              style={{
                width: '100%', height: '100%', objectFit: 'cover',
                objectPosition: `${Math.round(cropX * 100)}% 50%`,
              }}
            />
          </div>
        </div>
        <AbsoluteFill style={{background: theme.glow, pointerEvents: 'none'}} />
        <div style={{position: 'absolute', top: 0, left: 0, height: theme.progressH, width: `${progress * 100}%`, background: theme.accent, zIndex: 6}} />

        {/* dark graphic scene over the speaker */}
        {sceneAsset && <KineticGraphicScene a={sceneAsset} local={sceneLocal} />}

        {/* top label */}
        {cfg.showLabel && !sceneAsset && (
          <div style={{position: 'absolute', top: 64, left: theme.margin, zIndex: 5, display: 'flex', alignItems: 'center', gap: 18}}>
            <div style={{width: 46, height: 5, background: theme.accent, borderRadius: 3}} />
            <Label color="rgba(255,255,255,0.9)" style={{textShadow: '0 3px 16px rgba(0,0,0,0.8)'}}>
              {cfg.showLabel}
            </Label>
          </div>
        )}

        {/* speaker lower-third */}
        {cfg.speakerName && !sceneAsset && (
          <div style={{position: 'absolute', top: 1560, left: theme.margin, zIndex: 5, opacity: lowerO}}>
            <div style={{background: 'rgba(0,0,0,0.62)', borderLeft: `8px solid ${theme.accent}`, padding: '16px 28px', display: 'inline-block'}}>
              <div style={{fontWeight: 900, fontSize: 42, textTransform: 'uppercase', lineHeight: 1.1}}>{cfg.speakerName}</div>
              {cfg.speakerRole && <div style={{fontSize: 24, color: 'rgba(255,255,255,0.78)', marginTop: 4}}>{cfg.speakerRole}</div>}
            </div>
          </div>
        )}

        {/* 3-layer kinetic captions, middle-lower frame */}
        <div
          style={{
            position: 'absolute',
            top: sceneAsset ? 1500 : theme.captionTop,
            left: 70, right: 150, minHeight: 300,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            opacity: chunkOpacity, zIndex: 5,
          }}
        >
          {chunk && <KineticCaption chunk={chunk} t={t} />}
        </div>

        {/* footer credit */}
        {cfg.footerCredit && (
          <div style={{position: 'absolute', bottom: theme.footerBottom, left: theme.margin, right: 150, zIndex: 5}}>
            <div style={{height: 1, background: theme.line, marginBottom: 18}} />
            <Label color="rgba(255,255,255,0.8)" size={19} style={{letterSpacing: 4, textShadow: '0 3px 16px rgba(0,0,0,0.8)'}}>
              {cfg.footerCredit}
            </Label>
          </div>
        )}

        {/* ending quote, dark ground, serif italic accent */}
        {endingText && (
          <AbsoluteFill
            style={{
              background: 'radial-gradient(ellipse 90% 60% at 50% 40%, #26262B 0%, #101012 72%)',
              opacity: endO, zIndex: 8,
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', textAlign: 'center', padding: '0 96px',
            }}
          >
            {cfg.showLabel && <Label style={{marginBottom: 44}}>{cfg.showLabel}</Label>}
            <div style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600, fontSize: endingText.length > 34 ? 74 : 94, lineHeight: 1.2}}>
              {endBefore}
              {endAccentPart && <span style={{color: theme.accent}}>{endAccentPart}</span>}
              {endAfter}
            </div>
            <div style={{width: 120, height: 6, background: theme.accent, margin: '52px auto 40px', borderRadius: 3}} />
            {cfg.footerCredit && (
              <Label color={theme.faint} size={18} style={{letterSpacing: 4}}>
                {cfg.footerCredit}
              </Label>
            )}
          </AbsoluteFill>
        )}

        <Audio src={staticFile('music.mp3')} volume={0.08} />
      </AbsoluteFill>
    );
  }

  /* ================= Vertical layout (full-bleed 9:16 crop) =================
     The source video is cover-cropped to fill the whole 1080x1920 frame
     (vertical-data: the top ~60%, with a data panel below). crop.x picks
     the horizontal slice so the speaker's face stays large and whole;
     captions sit in the lower third, clear of the face and of the
     platform UI (right action rail + bottom caption zone). */
  if (isVertical) {
    const isData = styleId === 'vertical-data';
    const isCreator = styleId === 'vertical-creator';
    const isBold = styleId === 'vertical-bold';
    const isSimpleSoft = styleId === 'simple-soft';
    const isSimpleVertical = styleId === 'simple-vertical';
    const rightMargin = isData ? theme.margin : 150;
    const videoHeight = isData ? theme.panelHeight : 1920;
    const captionShadow = isCreator || isData || isSimpleSoft ? 'none' : isSimpleVertical ? '0 2px 12px rgba(0,0,0,0.55)' : '0 3px 18px rgba(0,0,0,0.75)';
    const assetScale = isData ? 0.94 : isSimple ? 0.7 : 0.8;
    return (
      <AbsoluteFill style={{background: theme.bg, fontFamily: SANS, color: theme.text, overflow: 'hidden'}}>
        <style>{`
          @font-face { font-family: 'Inter'; src: url(${staticFile('fonts/Inter.ttf')}) format('truetype'); font-weight: 100 900; }
          @font-face { font-family: 'Playfair Display'; src: url(${staticFile('fonts/PlayfairDisplay.ttf')}) format('truetype'); font-weight: 400 900; }
          @font-face { font-family: 'Playfair Display'; src: url(${staticFile('fonts/PlayfairDisplay-Italic.ttf')}) format('truetype'); font-style: italic; font-weight: 400 900; }
        `}</style>

        {/* full-bleed cropped speaker */}
        <div style={{position: 'absolute', top: 0, left: 0, width: 1080, height: videoHeight, overflow: 'hidden', background: '#000'}}>
          <div style={{width: '100%', height: '100%', transform: `scale(${scale})`, transformOrigin: origin}}>
            <OffthreadVideo
              src={staticFile('clip.mp4')}
              style={{
                width: '100%', height: '100%', objectFit: 'cover',
                objectPosition: `${Math.round(cropX * 100)}% 50%`,
              }}
            />
          </div>
        </div>

        {/* data panel below the speaker */}
        {isData && (
          <div style={{position: 'absolute', top: videoHeight, left: 0, right: 0, bottom: 0, background: theme.bg}}>
            <AbsoluteFill
              style={{
                backgroundImage:
                  'linear-gradient(rgba(45,212,191,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.07) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />
            <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: theme.accent, opacity: 0.8}} />
          </div>
        )}

        {/* readability gradients / grain / frame / sidebar */}
        <AbsoluteFill style={{background: theme.glow, pointerEvents: 'none'}} />
        {theme.grain && (
          <AbsoluteFill style={{backgroundImage: GRAIN, opacity: 0.09, mixBlendMode: 'overlay', pointerEvents: 'none'}} />
        )}
        {theme.frame && (
          <div style={{position: 'absolute', inset: 30, border: `1px solid ${theme.line}`, pointerEvents: 'none', zIndex: 4}} />
        )}
        {theme.sideBar && (
          <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 12, background: theme.accent, zIndex: 4}} />
        )}

        {/* progress: bar, or dots for clean creator */}
        {isCreator ? (
          <div style={{position: 'absolute', top: 66, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 14, zIndex: 5}}>
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{
                  width: progress >= (i + 1) / 5 ? 34 : 14, height: 14, borderRadius: 999,
                  background: progress >= i / 5 ? theme.accent : 'rgba(255,255,255,0.75)',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
                }}
              />
            ))}
          </div>
        ) : (
          <div style={{position: 'absolute', top: 0, left: 0, height: theme.progressH, width: `${progress * 100}%`, background: theme.accent, zIndex: 5}} />
        )}

        {/* top label row */}
        {(cfg.showLabel || cfg.episodeLabel) && (
          <div
            style={{
              position: 'absolute', top: isCreator ? 104 : 62, left: theme.margin, right: theme.margin,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 5,
            }}
          >
            {cfg.showLabel &&
              (showChip ? (
                <div
                  style={{
                    background: theme.accent, color: theme.onAccent,
                    fontFamily: theme.labelFont, fontWeight: 800, fontSize: 23,
                    letterSpacing: 3, textTransform: 'uppercase', padding: '9px 20px',
                    borderRadius: isCreator ? 999 : 5,
                    boxShadow: '0 10px 26px rgba(0,0,0,0.3)',
                  }}
                >
                  {cfg.showLabel}
                </div>
              ) : (
                <Label style={{textShadow: captionShadow}}>
                  {isData ? `// ${cfg.showLabel}` : cfg.showLabel}
                </Label>
              ))}
            {cfg.episodeLabel && (
              <Label color={isCreator ? '#FFFFFF' : theme.muted} style={{textShadow: captionShadow}}>
                {cfg.episodeLabel}
              </Label>
            )}
          </div>
        )}

        {/* hook title over the top gradient, first ~3.6s */}
        {cfg.hookTitle && (
          <div
            style={{
              position: 'absolute', top: theme.hookTop, left: theme.margin, right: rightMargin,
              textAlign: theme.hookAlign, opacity: hookO, zIndex: 5,
              transform: `translateY(${rise(frame, 4, 30)}px)`,
              ...(isCreator
                ? {
                    background: 'rgba(255,255,255,0.96)', borderRadius: 32,
                    padding: '34px 40px', boxShadow: '0 24px 56px rgba(0,0,0,0.28)',
                  }
                : {}),
            }}
          >
            {isBold && <div style={{width: 132, height: 12, background: theme.accent, marginBottom: 24}} />}
            <div
              style={{
                fontFamily: theme.hookFont, fontSize: theme.hookSize, lineHeight: 1.1,
                fontWeight: theme.hookWeight,
                fontStyle: theme.hookItalic ? 'italic' : 'normal',
                textTransform: theme.hookUpper ? 'uppercase' : 'none',
                color: isCreator || isSimpleSoft ? theme.text : '#FFFFFF',
                textShadow: isCreator || isSimpleSoft ? 'none' : captionShadow,
              }}
            >
              {hookBefore}
              {hookAccentPart && accentSpan(hookAccentPart)}
              {hookAfter}
            </div>
            {cfg.hookSubtitle && (
              <div
                style={{
                  fontSize: 30, marginTop: 18, lineHeight: 1.35,
                  color: isCreator || isSimpleSoft ? theme.muted : 'rgba(255,255,255,0.82)',
                  textShadow: isCreator || isSimpleSoft ? 'none' : captionShadow,
                }}
              >
                {cfg.hookSubtitle}
              </div>
            )}
            {(styleId === 'vertical-elegant' || styleId === 'vertical-cinematic') && (
              <div style={{width: 110, height: 2, background: theme.accent, margin: '28px auto 0'}} />
            )}
          </div>
        )}

        {/* compact header after the hook */}
        {cfg.hookTitle && (
          <div
            style={{
              position: 'absolute', top: theme.headerTop, left: theme.margin, right: rightMargin,
              textAlign: theme.hookAlign, opacity: headerO, zIndex: 5,
              transform: `translateY(${rise(frame, 3.3 * FPS, 18)}px)`,
            }}
          >
            <span
              style={{
                display: 'inline-block',
                fontFamily: theme.hookFont, fontSize: theme.headerSize,
                fontWeight: theme.hookWeight,
                fontStyle: theme.hookItalic ? 'italic' : 'normal',
                textTransform: theme.hookUpper ? 'uppercase' : 'none',
                lineHeight: 1.12,
                color: isCreator || isSimpleSoft ? theme.text : '#FFFFFF',
                textShadow: isCreator || isSimpleSoft ? 'none' : captionShadow,
                ...(isCreator
                  ? {background: 'rgba(255,255,255,0.94)', borderRadius: 999, padding: '14px 34px', boxShadow: '0 16px 40px rgba(0,0,0,0.24)'}
                  : isBold
                    ? {background: 'rgba(0,0,0,0.55)', padding: '12px 22px', borderLeft: `8px solid ${theme.accent}`}
                    : {}),
              }}
            >
              {isData && <span style={{color: theme.accent}}>{'// '}</span>}
              {hookBefore}
              {hookAccentPart && accentSpan(hookAccentPart)}
              {hookAfter}
            </span>
          </div>
        )}

        {/* lower third, once, early — below the captions so it never
            collides with the floating asset card, off the face */}
        {cfg.speakerName && (
          <div
            style={{
              position: 'absolute',
              top: isData ? videoHeight - 190 : theme.captionTop + 104,
              left: theme.margin, opacity: lowerO, zIndex: 5, maxWidth: 760,
            }}
          >
            {theme.lowerStyle === 'block' ? (
              <div style={{background: theme.accent, color: theme.onAccent, padding: '16px 30px 14px 34px'}}>
                <div style={{fontSize: 42, fontWeight: 900, textTransform: 'uppercase', lineHeight: 1.1}}>{cfg.speakerName}</div>
                {cfg.speakerRole && <div style={{fontSize: 23, fontWeight: 600, marginTop: 4}}>{cfg.speakerRole}</div>}
              </div>
            ) : theme.lowerStyle === 'pill' ? (
              <div
                style={{
                  background: '#FFFFFF', borderRadius: 999, padding: '16px 34px 16px 26px',
                  display: 'flex', alignItems: 'center', gap: 18,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.25)',
                }}
              >
                <div style={{width: 18, height: 18, borderRadius: 999, background: theme.accent, flexShrink: 0}} />
                <div>
                  <div style={{fontSize: 36, fontWeight: 800, color: '#1F2430', lineHeight: 1.12}}>{cfg.speakerName}</div>
                  {cfg.speakerRole && <div style={{fontSize: 22, color: 'rgba(31,36,48,0.6)', marginTop: 2}}>{cfg.speakerRole}</div>}
                </div>
              </div>
            ) : theme.lowerStyle === 'bar' ? (
              <div style={{background: 'rgba(8,20,32,0.88)', borderLeft: `5px solid ${theme.accent}`, padding: '18px 28px'}}>
                <div style={{fontFamily: MONO, fontSize: 20, letterSpacing: 4, color: theme.accent, textTransform: 'uppercase', marginBottom: 6}}>Speaker</div>
                <div style={{fontSize: 40, fontWeight: 800, color: '#E6F1F5', lineHeight: 1.12}}>{cfg.speakerName}</div>
                {cfg.speakerRole && <div style={{fontSize: 23, color: 'rgba(230,241,245,0.72)', marginTop: 5}}>{cfg.speakerRole}</div>}
              </div>
            ) : (
              <div style={{textShadow: captionShadow}}>
                <div style={{width: 54, height: 2, background: theme.accent, marginBottom: 16}} />
                <div style={{fontFamily: SERIF, fontStyle: styleId === 'vertical-cinematic' ? 'italic' : 'normal', fontSize: 46, color: '#FFFFFF'}}>
                  {cfg.speakerName}
                </div>
                {cfg.speakerRole && (
                  <div style={{fontSize: 24, color: 'rgba(255,255,255,0.78)', marginTop: 6, letterSpacing: 1}}>{cfg.speakerRole}</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* floating asset stage — below the face, above the captions */}
        <div
          style={{
            position: 'absolute', top: theme.assetTop, left: theme.margin, right: rightMargin,
            height: theme.assetHeight, zIndex: 4,
          }}
        >
          {cfg.assets.map((a, i) => {
            const o = fadeWindow(frame, a.from * FPS, a.to * FPS, theme.fadeDur);
            if (o <= 0.01) return null;
            const local = frame - a.from * FPS;
            const springScale = isCreator
              ? 0.94 + 0.06 * spring({frame: Math.max(0, local), fps: FPS, config: {damping: 15, stiffness: 95, mass: 0.8}})
              : isBold
                ? 0.965 + 0.035 * o
                : 1;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute', inset: 0, opacity: o,
                  transform: `translateY(${interpolate(o, [0, 1], [theme.riseDist * 0.7, 0])}px)`,
                  background: isSimpleVertical ? 'transparent' : theme.cardBg,
                  border: isSimpleVertical
                    ? 'none'
                    : isBold
                      ? `2px solid ${theme.accent}`
                      : isData
                        ? `1.5px solid ${theme.line}`
                        : isCreator
                          ? 'none'
                          : `1px solid ${theme.line}`,
                  borderRadius: isCreator ? 30 : isSimpleSoft ? 24 : isData ? 16 : styleId === 'vertical-elegant' ? 18 : 8,
                  boxShadow: isSimpleVertical
                    ? 'none'
                    : isSimpleSoft
                      ? '0 18px 44px rgba(38,49,43,0.16)'
                      : '0 26px 60px rgba(0,0,0,0.42)',
                  padding: '18px 20px', boxSizing: 'border-box',
                  display: 'flex', flexDirection: 'column', justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                <div style={{transform: `scale(${assetScale * springScale})`, transformOrigin: 'center center'}}>
                  <AssetGraphic a={a} frame={frame} />
                </div>
              </div>
            );
          })}
        </div>

        {/* word-by-word captions, lower third, clear of face + platform UI */}
        <div
          style={{
            position: 'absolute', top: theme.captionTop, left: theme.margin, right: rightMargin,
            minHeight: isCreator ? 0 : 150,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            textAlign: 'center', opacity: chunkOpacity, zIndex: 5,
            ...(isCreator
              ? {
                  background: 'rgba(255,255,255,0.97)', borderRadius: 34,
                  padding: '30px 38px', boxShadow: '0 22px 50px rgba(0,0,0,0.3)',
                  boxSizing: 'border-box' as const,
                }
              : isSimple
                ? {
                    // small transparent/glass pill, nothing else
                    background: theme.cardBg, borderRadius: 999,
                    padding: '20px 36px',
                    boxShadow: isSimpleSoft
                      ? '0 14px 36px rgba(38,49,43,0.14)'
                      : '0 10px 30px rgba(0,0,0,0.22)',
                    boxSizing: 'border-box' as const,
                  }
                : {}),
          }}
        >
          {chunk && (
            <div
              style={{
                fontSize: theme.captionSize,
                lineHeight: isBold ? 1.28 : 1.32,
                fontWeight: theme.captionWeight,
                letterSpacing: 0.2,
                color: isCreator || isData || isSimpleSoft ? theme.text : '#FFFFFF',
                textShadow: captionShadow,
              }}
            >
              {chunk.words.map((w, i) => {
                const active = t >= w.t && (i === chunk.words.length - 1 || t < chunk.words[i + 1].t);
                const spoken = t >= w.t;
                const wordStyle = captionWordStyle(active, spoken, isEmphasis(w.w));
                return (
                  <span
                    key={i}
                    style={{
                      ...wordStyle,
                      // On full-bleed video, unspoken words stay readable white.
                      color:
                        !isCreator && !isData && !isSimpleSoft && !active && !isEmphasis(w.w)
                          ? spoken
                            ? '#FFFFFF'
                            : 'rgba(255,255,255,0.62)'
                          : wordStyle.color,
                      marginRight: i < chunk.words.length - 1 ? '0.26em' : 0,
                    }}
                  >
                    {w.w}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* footer credit, readable, above the platform caption zone */}
        {cfg.footerCredit && (
          <div
            style={{
              position: 'absolute', bottom: theme.footerBottom, left: theme.margin, right: rightMargin,
              textAlign: isData ? 'center' : 'left', zIndex: 5,
            }}
          >
            {isCreator ? (
              <span
                style={{
                  display: 'inline-block', background: 'rgba(255,255,255,0.94)',
                  borderRadius: 999, padding: '12px 28px',
                  boxShadow: '0 14px 34px rgba(0,0,0,0.24)',
                }}
              >
                <Label color={theme.muted} size={19} style={{letterSpacing: 3}}>
                  {cfg.footerCredit}
                </Label>
              </span>
            ) : (
              <>
                <div style={{height: 1, background: theme.line, marginBottom: 20}} />
                <Label color={isData || isSimpleSoft ? theme.muted : 'rgba(255,255,255,0.78)'} size={19} style={{letterSpacing: 4, textShadow: captionShadow}}>
                  {cfg.footerCredit}
                </Label>
              </>
            )}
          </div>
        )}

        {/* ending quote card, last ~1.5s */}
        {endingText && (
          <AbsoluteFill
            style={{
              background: theme.bg, opacity: endO, zIndex: 6,
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              textAlign: 'center', padding: '0 96px',
            }}
          >
            {theme.grid && (
              <AbsoluteFill
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(45,212,191,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.07) 1px, transparent 1px)',
                  backgroundSize: '48px 48px',
                }}
              />
            )}
            {theme.grain && (
              <AbsoluteFill style={{backgroundImage: GRAIN, opacity: 0.09, mixBlendMode: 'overlay'}} />
            )}
            {theme.frame && <div style={{position: 'absolute', inset: 30, border: `1px solid ${theme.line}`}} />}
            {theme.sideBar && <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 12, background: theme.accent}} />}
            <div
              style={
                isCreator
                  ? {
                      background: '#FFFFFF', borderRadius: 36, padding: '72px 64px',
                      boxShadow: '0 30px 70px rgba(31,36,48,0.14)', position: 'relative',
                    }
                  : {position: 'relative'}
              }
            >
              {(cfg.showLabel || cfg.episodeLabel) && (
                <Label style={{marginBottom: 44}}>
                  {[cfg.showLabel, cfg.episodeLabel].filter(Boolean).join(' · ')}
                </Label>
              )}
              <div
                style={{
                  fontFamily: theme.quoteFont,
                  fontStyle: theme.quoteItalic ? 'italic' : 'normal',
                  fontWeight: isBold ? 900 : isSimple || styleId === 'vertical-elegant' || styleId === 'vertical-cinematic' ? 500 : 800,
                  fontSize: endingText.length > 34 ? 72 : 92,
                  lineHeight: 1.22,
                  textTransform: theme.quoteUpper ? 'uppercase' : 'none',
                }}
              >
                {theme.quoteItalic ? '“' : ''}
                {endBefore}
                {endAccentPart && accentSpan(endAccentPart)}
                {endAfter}
                {theme.quoteItalic ? '”' : ''}
              </div>
              <div style={{width: 120, height: filled ? 7 : 2, background: theme.accent, margin: '52px auto 40px', borderRadius: 4}} />
              {cfg.speakerName && (
                <div
                  style={{
                    fontFamily: theme.quoteFont,
                    fontStyle: theme.quoteItalic ? 'italic' : 'normal',
                    fontSize: 34, color: theme.muted,
                  }}
                >
                  {cfg.speakerName}
                </div>
              )}
              {cfg.footerCredit && (
                <Label color={theme.faint} size={18} style={{letterSpacing: 4, marginTop: 84}}>
                  {cfg.footerCredit}
                </Label>
              )}
            </div>
          </AbsoluteFill>
        )}

        <Audio src={staticFile('music.mp3')} volume={isSimple ? 0.06 : isBold ? 0.08 : 0.1} />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: SANS, color: theme.text, overflow: 'hidden'}}>
      <style>{`
        @font-face { font-family: 'Inter'; src: url(${staticFile('fonts/Inter.ttf')}) format('truetype'); font-weight: 100 900; }
        @font-face { font-family: 'Playfair Display'; src: url(${staticFile('fonts/PlayfairDisplay.ttf')}) format('truetype'); font-weight: 400 900; }
        @font-face { font-family: 'Playfair Display'; src: url(${staticFile('fonts/PlayfairDisplay-Italic.ttf')}) format('truetype'); font-style: italic; font-weight: 400 900; }
      `}</style>

      {/* background treatment per style */}
      <AbsoluteFill style={{background: theme.glow}} />
      {theme.grid && (
        <AbsoluteFill
          style={{
            backgroundImage:
              'linear-gradient(rgba(45,212,191,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.07) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      )}
      {theme.grain && (
        <AbsoluteFill style={{backgroundImage: GRAIN, opacity: 0.09, mixBlendMode: 'overlay'}} />
      )}
      {theme.frame && (
        <div style={{position: 'absolute', inset: 34, border: `1px solid ${theme.line}`, pointerEvents: 'none'}} />
      )}
      {theme.sideBar && (
        <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 12, background: theme.accent}} />
      )}
      {/* progress bar */}
      <div
        style={{
          position: 'absolute', top: 0, left: 0, height: theme.progressH,
          width: `${progress * 100}%`, background: theme.accent,
          opacity: styleId === 'editorial-elegant' ? 0.85 : 1, zIndex: 5,
        }}
      />

      {/* top label row */}
      {(cfg.showLabel || cfg.episodeLabel) && (
        <>
          <div
            style={{
              position: 'absolute', top: 66, left: theme.margin, right: theme.margin,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}
          >
            {cfg.showLabel &&
              (showChip ? (
                <div
                  style={{
                    background: theme.accent, color: theme.onAccent,
                    fontFamily: theme.labelFont, fontWeight: 800, fontSize: 23,
                    letterSpacing: 3, textTransform: 'uppercase',
                    padding: '9px 20px',
                    borderRadius: styleId === 'clean-creator' ? 999 : 5,
                  }}
                >
                  {cfg.showLabel}
                </div>
              ) : (
                <Label>{styleId === 'data-motion' ? `// ${cfg.showLabel}` : cfg.showLabel}</Label>
              ))}
            {cfg.episodeLabel && <Label color={theme.muted}>{cfg.episodeLabel}</Label>}
          </div>
          <div
            style={{
              position: 'absolute', top: 122, left: theme.margin, right: theme.margin,
              height: 1, background: theme.line,
            }}
          />
        </>
      )}

      {/* hook title, first ~3.6s */}
      {cfg.hookTitle && (
        <div
          style={{
            position: 'absolute', top: theme.hookTop, left: theme.margin, right: theme.margin,
            textAlign: theme.hookAlign, opacity: hookO,
            transform: `translateY(${rise(frame, 4, 30)}px)`,
          }}
        >
          <div
            style={{
              fontFamily: theme.hookFont, fontSize: theme.hookSize,
              lineHeight: 1.1, fontWeight: theme.hookWeight,
              fontStyle: theme.hookItalic ? 'italic' : 'normal',
              textTransform: theme.hookUpper ? 'uppercase' : 'none',
              letterSpacing: styleId === 'bold-authority' ? -1 : 0,
            }}
          >
            {hookBefore}
            {hookAccentPart && accentSpan(hookAccentPart)}
            {hookAfter}
          </div>
          {cfg.hookSubtitle && (
            <div style={{fontSize: 30, color: theme.muted, marginTop: 20, fontWeight: 400, lineHeight: 1.35}}>
              {cfg.hookSubtitle}
            </div>
          )}
          {isSimple && (
            <div
              style={{
                width: 64, height: 2, background: theme.accent,
                marginTop: 26, opacity: 0.85,
                marginLeft: theme.hookAlign === 'center' ? 'auto' : 0,
                marginRight: theme.hookAlign === 'center' ? 'auto' : 0,
              }}
            />
          )}
          {(styleId === 'bold-authority' || styleId === 'data-motion' || styleId === 'clean-creator') && (
            <div
              style={{
                width: 120, height: 7, background: theme.accent, borderRadius: 4,
                marginTop: 26,
                marginLeft: theme.hookAlign === 'center' ? 'auto' : 0,
                marginRight: theme.hookAlign === 'center' ? 'auto' : 0,
              }}
            />
          )}
        </div>
      )}

      {/* compact header after the hook */}
      {cfg.hookTitle && (
        <div
          style={{
            position: 'absolute', top: theme.headerTop, left: theme.margin, right: theme.margin,
            textAlign: theme.hookAlign, opacity: headerO,
            transform: `translateY(${rise(frame, 3.3 * FPS, 18)}px)`,
          }}
        >
          <div
            style={{
              fontFamily: theme.hookFont, fontSize: theme.headerSize,
              fontWeight: theme.hookWeight,
              fontStyle: theme.hookItalic ? 'italic' : 'normal',
              textTransform: theme.hookUpper ? 'uppercase' : 'none',
              lineHeight: 1.12,
            }}
          >
            {styleId === 'data-motion' && <span style={{color: theme.accent}}>{'// '}</span>}
            {hookBefore}
            {hookAccentPart && accentSpan(hookAccentPart)}
            {hookAfter}
          </div>
        </div>
      )}

      {/* speaker panel */}
      <div
        style={{
          position: 'absolute', top: theme.panelTop, left: theme.margin,
          width: 1080 - theme.margin * 2, height: theme.panelHeight,
          borderRadius: theme.panelRadius, overflow: 'hidden',
          border: theme.panelBorder, boxShadow: theme.panelShadow, background: '#000',
          boxSizing: 'border-box',
        }}
      >
        <div style={{width: '100%', height: '100%', transform: `scale(${scale})`, transformOrigin: origin}}>
          <OffthreadVideo
            src={staticFile('clip.mp4')}
            style={{width: '100%', height: '100%', objectFit: 'cover'}}
          />
        </div>
        {styleId === 'cinematic-story' && (
          <AbsoluteFill style={{boxShadow: 'inset 0 0 180px rgba(0,0,0,0.65)', pointerEvents: 'none'}} />
        )}

        {/* lower third, once, early */}
        {cfg.speakerName && theme.lowerStyle === 'gradient' && (
          <div
            style={{
              position: 'absolute', left: 0, right: 0, bottom: 0,
              padding: '76px 42px 32px',
              background:
                styleId === 'cinematic-story'
                  ? 'linear-gradient(transparent, rgba(16,9,4,0.88))'
                  : 'linear-gradient(transparent, rgba(10,9,8,0.82))',
              opacity: lowerO, color: '#F2EDE3',
            }}
          >
            <div style={{width: 54, height: 2, background: theme.accent, marginBottom: 16}} />
            <div style={{fontFamily: SERIF, fontStyle: styleId === 'cinematic-story' ? 'italic' : 'normal', fontSize: 44}}>
              {cfg.speakerName}
            </div>
            {cfg.speakerRole && (
              <div style={{fontSize: 24, color: 'rgba(242,237,227,0.72)', marginTop: 6, letterSpacing: 1}}>
                {cfg.speakerRole}
              </div>
            )}
          </div>
        )}
        {cfg.speakerName && theme.lowerStyle === 'block' && (
          <div style={{position: 'absolute', left: 0, bottom: 44, opacity: lowerO, maxWidth: '88%'}}>
            <div style={{background: theme.accent, color: theme.onAccent, padding: '16px 30px 14px 36px'}}>
              <div style={{fontSize: 42, fontWeight: 900, textTransform: 'uppercase', lineHeight: 1.1}}>
                {cfg.speakerName}
              </div>
              {cfg.speakerRole && (
                <div style={{fontSize: 23, fontWeight: 600, marginTop: 4}}>{cfg.speakerRole}</div>
              )}
            </div>
          </div>
        )}
        {cfg.speakerName && theme.lowerStyle === 'bar' && (
          <div
            style={{
              position: 'absolute', left: 34, bottom: 34, opacity: lowerO,
              background: 'rgba(8,20,32,0.86)', borderLeft: `5px solid ${theme.accent}`,
              padding: '18px 28px', maxWidth: '86%',
            }}
          >
            <div style={{fontFamily: MONO, fontSize: 20, letterSpacing: 4, color: theme.accent, textTransform: 'uppercase', marginBottom: 6}}>
              Speaker
            </div>
            <div style={{fontSize: 40, fontWeight: 800, color: '#E6F1F5', lineHeight: 1.12}}>{cfg.speakerName}</div>
            {cfg.speakerRole && (
              <div style={{fontSize: 23, color: 'rgba(230,241,245,0.72)', marginTop: 5}}>{cfg.speakerRole}</div>
            )}
          </div>
        )}
        {cfg.speakerName && theme.lowerStyle === 'pill' && (
          <div
            style={{
              position: 'absolute', left: 30, bottom: 30, opacity: lowerO,
              background: '#FFFFFF', borderRadius: 999, padding: '16px 34px 16px 26px',
              display: 'flex', alignItems: 'center', gap: 18,
              boxShadow: '0 16px 40px rgba(0,0,0,0.25)', maxWidth: '90%',
            }}
          >
            <div style={{width: 18, height: 18, borderRadius: 999, background: theme.accent, flexShrink: 0}} />
            <div>
              <div style={{fontSize: 36, fontWeight: 800, color: '#1F2430', lineHeight: 1.12}}>{cfg.speakerName}</div>
              {cfg.speakerRole && (
                <div style={{fontSize: 22, color: 'rgba(31,36,48,0.6)', marginTop: 2}}>{cfg.speakerRole}</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* word-by-word captions, clear of face and platform UI */}
      <div
        style={{
          position: 'absolute', top: theme.captionTop, left: theme.margin, right: theme.margin,
          minHeight: theme.captionCard ? 0 : 150,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', opacity: chunkOpacity,
          ...(theme.captionCard
            ? isSimple
              ? {
                  background: theme.cardBg, borderRadius: 999,
                  padding: '20px 36px',
                  border: `1px solid ${theme.line}`,
                  boxShadow: '0 12px 32px rgba(43,43,40,0.08)',
                  boxSizing: 'border-box' as const,
                }
              : {
                  background: '#FFFFFF', borderRadius: 28, padding: '30px 40px',
                  boxShadow: '0 20px 46px rgba(31,36,48,0.13)', boxSizing: 'border-box' as const,
                }
            : {}),
        }}
      >
        {chunk && (
          <div
            style={{
              fontSize: theme.captionSize,
              lineHeight: styleId === 'bold-authority' ? 1.28 : 1.32,
              fontWeight: theme.captionWeight,
              letterSpacing: 0.2,
            }}
          >
            {chunk.words.map((w, i) => {
              const active = t >= w.t && (i === chunk.words.length - 1 || t < chunk.words[i + 1].t);
              const spoken = t >= w.t;
              return (
                <span
                  key={i}
                  style={{
                    ...captionWordStyle(active, spoken, isEmphasis(w.w)),
                    marginRight: i < chunk.words.length - 1 ? '0.26em' : 0,
                  }}
                >
                  {w.w}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* asset stage */}
      <div
        style={{position: 'absolute', top: theme.assetTop, left: theme.margin, right: theme.margin, height: theme.assetHeight}}
      >
        {cfg.assets.map((a, i) => {
          const o = fadeWindow(frame, a.from * FPS, a.to * FPS, theme.fadeDur);
          if (o <= 0.01) return null;
          const local = frame - a.from * FPS;
          const springScale =
            styleId === 'clean-creator'
              ? 0.94 + 0.06 * spring({frame: Math.max(0, local), fps: FPS, config: {damping: 15, stiffness: 95, mass: 0.8}})
              : styleId === 'bold-authority'
                ? 0.965 + 0.035 * o
                : 1;
          return (
            <div
              key={i}
              style={{
                position: 'absolute', inset: 0, opacity: o,
                transform: `translateY(${interpolate(o, [0, 1], [theme.riseDist * 0.7, 0])}px) scale(${springScale})`,
                ...(theme.assetCard
                  ? {
                      background: theme.cardBg,
                      border:
                        styleId === 'bold-authority'
                          ? `2px solid ${theme.accent}`
                          : styleId === 'data-motion' || isSimple
                            ? `1px solid ${theme.line}`
                            : 'none',
                      borderRadius: styleId === 'clean-creator' ? 28 : isSimple ? 20 : styleId === 'data-motion' ? 14 : 8,
                      boxShadow:
                        styleId === 'clean-creator'
                          ? '0 22px 50px rgba(31,36,48,0.12)'
                          : isSimple
                            ? '0 14px 36px rgba(43,43,40,0.08)'
                            : '0 26px 60px rgba(0,0,0,0.45)',
                      padding: '30px 26px',
                      boxSizing: 'border-box' as const,
                      display: 'flex', flexDirection: 'column' as const, justifyContent: 'center',
                    }
                  : {display: 'flex', flexDirection: 'column' as const, justifyContent: 'center'}),
              }}
            >
              <AssetGraphic a={a} frame={frame} />
            </div>
          );
        })}
      </div>

      {/* footer credit */}
      {cfg.footerCredit && (
        <div style={{position: 'absolute', bottom: theme.footerBottom, left: theme.margin, right: theme.margin, textAlign: 'center'}}>
          <div style={{height: 1, background: theme.line, marginBottom: 24}} />
          <Label color={theme.muted} size={19} style={{letterSpacing: 4}}>
            {cfg.footerCredit}
          </Label>
        </div>
      )}

      {/* ending quote card, last ~1.5s */}
      {endingText && (
        <AbsoluteFill
          style={{
            background: theme.bg, opacity: endO,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            textAlign: 'center', padding: '0 96px', zIndex: 6,
          }}
        >
          {theme.grid && (
            <AbsoluteFill
              style={{
                backgroundImage:
                  'linear-gradient(rgba(45,212,191,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.07) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />
          )}
          {theme.frame && (
            <div style={{position: 'absolute', inset: 34, border: `1px solid ${theme.line}`}} />
          )}
          <div
            style={
              styleId === 'clean-creator'
                ? {
                    background: '#FFFFFF', borderRadius: 36, padding: '72px 64px',
                    boxShadow: '0 30px 70px rgba(31,36,48,0.14)', position: 'relative',
                  }
                : {position: 'relative'}
            }
          >
            {(cfg.showLabel || cfg.episodeLabel) && (
              <Label style={{marginBottom: 44}}>
                {[cfg.showLabel, cfg.episodeLabel].filter(Boolean).join(' · ')}
              </Label>
            )}
            <div
              style={{
                fontFamily: theme.quoteFont,
                fontStyle: theme.quoteItalic ? 'italic' : 'normal',
                fontWeight:
                  styleId === 'bold-authority' ? 900
                  : isSimple || styleId === 'editorial-elegant' || styleId === 'cinematic-story' ? 500
                  : 800,
                fontSize: endingText.length > 34 ? 72 : 92,
                lineHeight: 1.22,
                textTransform: theme.quoteUpper ? 'uppercase' : 'none',
              }}
            >
              {theme.quoteItalic ? '“' : ''}
              {endBefore}
              {endAccentPart && accentSpan(endAccentPart)}
              {endAfter}
              {theme.quoteItalic ? '”' : ''}
            </div>
            <div
              style={{
                width: 120, height: filled ? 7 : 2, background: theme.accent,
                margin: '52px auto 40px', borderRadius: 4,
              }}
            />
            {cfg.speakerName && (
              <div
                style={{
                  fontFamily: theme.quoteFont,
                  fontStyle: theme.quoteItalic ? 'italic' : 'normal',
                  fontSize: 34, color: theme.muted,
                }}
              >
                {cfg.speakerName}
              </div>
            )}
            {cfg.footerCredit && (
              <Label color={theme.faint} size={18} style={{letterSpacing: 4, marginTop: 84}}>
                {cfg.footerCredit}
              </Label>
            )}
          </div>
        </AbsoluteFill>
      )}

      <Audio src={staticFile('music.mp3')} volume={isSimple ? 0.06 : styleId === 'bold-authority' ? 0.08 : 0.1} />
    </AbsoluteFill>
  );
};
