import { PriorityItem } from '../types/workspace';

export const SAMPLE_PRIORITIES: PriorityItem[] = [
  {
    id: 'sample-1',
    text: 'Review lecture notes & outline weekly goals',
    area: 'Coursework',
    note: 'Example task',
    tag: 'STUDY',
    done: false,
    createdAt: '',
  },
  {
    id: 'sample-2',
    text: 'Draft component structure for personal project',
    area: 'Web dev',
    note: 'Example task',
    tag: 'BUILD',
    done: false,
    createdAt: '',
  },
  {
    id: 'sample-3',
    text: 'Take an evening break or read 20 pages',
    area: 'Hobbies',
    note: 'Example task',
    tag: 'LIFE',
    done: false,
    createdAt: '',
  },
];

export interface SampleUpcomingItem {
  id: string;
  dayOffset: number;
  title: string;
  area: string;
  tone: 'green' | 'lavender' | 'peach';
}

export interface SampleCourseCard {
  id: string;
  code: string;
  name: string;
  description: string;
  tagLabel: string;
  tagTone: 'green' | 'lavender' | 'peach';
  accentColor: string;
}

export const SAMPLE_COURSES: SampleCourseCard[] = [
  {
    id: 'sample-course-1',
    code: 'EXAMPLE 01',
    name: 'Data structures',
    description: 'Trees, graphs, dynamic programming notes and practice sets.',
    tagLabel: 'ACADEMICS',
    tagTone: 'green',
    accentColor: '#3B6E4C',
  },
  {
    id: 'sample-course-2',
    code: 'EXAMPLE 02',
    name: 'Computer systems',
    description: 'Architecture, memory, concurrency labs and reading links.',
    tagLabel: 'SYSTEMS',
    tagTone: 'lavender',
    accentColor: '#5B4B9E',
  },
  {
    id: 'sample-course-3',
    code: 'EXAMPLE 03',
    name: 'Mathematics',
    description: 'Probability, linear algebra summaries and problem sheets.',
    tagLabel: 'THEORY',
    tagTone: 'peach',
    accentColor: '#B85D32',
  },
];

export interface SampleWebDevProject {
  id: string;
  name: string;
  description: string;
  statusLabel: string;
  tagTone: 'green' | 'lavender' | 'peach';
  stack: string[];
}

export const SAMPLE_WEBDEV_PROJECTS: SampleWebDevProject[] = [
  {
    id: 'sample-proj-1',
    name: 'Portfolio concept',
    description: 'Clean personal site layout with project case studies and writing.',
    statusLabel: 'IDEA',
    tagTone: 'lavender',
    stack: ['React', 'Tailwind'],
  },
  {
    id: 'sample-proj-2',
    name: 'Dashboard experiment',
    description: 'Interactive UI playground for state management and offline sync.',
    statusLabel: 'IN PROGRESS',
    tagTone: 'green',
    stack: ['TypeScript', 'Vite'],
  },
  {
    id: 'sample-proj-3',
    name: 'Learning sandbox',
    description: 'Small prototypes to test APIs, CSS layouts, and micro-tools.',
    statusLabel: 'EXPLORING',
    tagTone: 'peach',
    stack: ['Node', 'CSS'],
  },
];

export interface SampleHobbyCategory {
  id: string;
  name: string;
  emoji: string;
  description: string;
  tagLabel: string;
  tagTone: 'green' | 'lavender' | 'peach';
  accentColor: string;
}

export const SAMPLE_HOBBY_CATEGORIES: SampleHobbyCategory[] = [
  {
    id: 'sample-hob-1',
    name: 'Things to explore',
    emoji: '✨',
    description: 'Articles, playlists, and curious rabbit holes to revisit later.',
    tagLabel: 'CURIOSITY',
    tagTone: 'peach',
    accentColor: '#C97B57',
  },
  {
    id: 'sample-hob-2',
    name: 'Creative corner',
    emoji: '🎨',
    description: 'Sketches, photography ideas, and side experiments.',
    tagLabel: 'CREATE',
    tagTone: 'lavender',
    accentColor: '#7A68B8',
  },
  {
    id: 'sample-hob-3',
    name: 'Time to unwind',
    emoji: '🎧',
    description: 'Books, games, fitness routines, and screen-free breaks.',
    tagLabel: 'RECHARGE',
    tagTone: 'green',
    accentColor: '#528A65',
  },
];

export const SAMPLE_UPCOMING_ITEMS: SampleUpcomingItem[] = [
  {
    id: 'sample-ev-1',
    dayOffset: 1,
    title: 'Sample assignment checkpoint',
    area: 'Coursework · Deadline',
    tone: 'green',
  },
  {
    id: 'sample-ev-2',
    dayOffset: 3,
    title: 'Sample project build block',
    area: 'Web development · Focus',
    tone: 'lavender',
  },
  {
    id: 'sample-ev-3',
    dayOffset: 5,
    title: 'Sample weekend recharge',
    area: 'Hobbies · Personal',
    tone: 'peach',
  },
];
