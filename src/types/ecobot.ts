export type PageId = 'scan' | 'guide' | 'log' | 'rewards' | 'about';

export type MaterialKey = 'paper' | 'plastic' | 'leaf' | 'metal';

export interface MaterialInfo {
  key: MaterialKey;
  name: string;
  binLabel: string;
  color: string;
  goesIn: string[];
  keepOut: string[];
  tips: string[];
}

export interface Prediction {
  className: string;
  probability: number;
}

export interface LogEntry {
  n: string;
  t: number;
}

export type GuideCategory = 'paper' | 'plastic' | 'leaf' | 'metal' | 'special';

export interface GuideItem {
  item: string;
  verdict: string;
  category: GuideCategory;
  note: string;
}

export interface RankTier {
  name: string;
  minPoints: number;
}

export interface RewardTier {
  name: string;
  pointsRequired: number;
}
