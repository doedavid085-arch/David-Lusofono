import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Compass,
  Ear,
  FileText,
  Globe2,
  Layers,
  MessageSquare,
  Mic,
  PenTool,
} from 'lucide-react';
import catVerbes from '../assets/images/cat_verbes_conjugaison_1798708159347.jpg';
import catGrammaire from '../assets/images/cat_grammaire_portugaise_1798708160608.jpg';
import catVocabulaire from '../assets/images/cat_vocabulaire_1798708160505.jpg';
import catExpressions from '../assets/images/cat_expressions_portugaises_1798708161058.jpg';
import catOral from '../assets/images/cat_comprehension_orale_1798708160532.jpg';
import catPrononciation from '../assets/images/cat_prononciation_1798708161005.jpg';
import lectureImg from '../assets/images/pedagogy_study_desk_1798641408562.jpg';
import cultureImg from '../assets/images/hero_lusofono_lisbon_1798615218252.jpg';

export type CategoryAccent = 'forest' | 'terracotta' | 'iris';

export interface CategoryMeta {
  key: string;
  image?: string;
  svgKind?: 'writing' | 'pro';
  accent: CategoryAccent;
  icon: React.ComponentType<{ className?: string }>;
  shortDesc: string;
}

function normalizeName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const META_LIST: CategoryMeta[] = [
  {
    key: 'verbes et conjugaison',
    image: catVerbes,
    accent: 'forest',
    icon: PenTool,
    shortDesc: 'Temps, modes et verbes irréguliers essentiels.',
  },
  {
    key: 'grammaire portugaise',
    image: catGrammaire,
    accent: 'iris',
    icon: Layers,
    shortDesc: 'Syntaxe, accords, prépositions et structures.',
  },
  {
    key: 'vocabulaire',
    image: catVocabulaire,
    accent: 'terracotta',
    icon: BookOpen,
    shortDesc: 'Lexique thématique du quotidien et précis.',
  },
  {
    key: 'expressions portugaises',
    image: catExpressions,
    accent: 'terracotta',
    icon: MessageSquare,
    shortDesc: 'Tournures idiomatiques PT-PT et PT-BR.',
  },
  {
    key: 'comprehension orale',
    image: catOral,
    accent: 'forest',
    icon: Ear,
    shortDesc: 'Écoute active d’accents lusophones variés.',
  },
  {
    key: 'prononciation',
    image: catPrononciation,
    accent: 'iris',
    icon: Mic,
    shortDesc: 'Phonétique, nasales et accentuation tonique.',
  },
  {
    key: 'lecture et comprehension ecrite',
    image: lectureImg,
    accent: 'forest',
    icon: FileText,
    shortDesc: 'Textes authentiques, articles et analyses.',
  },
  {
    key: 'production ecrite',
    svgKind: 'writing',
    accent: 'terracotta',
    icon: PenTool,
    shortDesc: 'Rédiger avec clarté, style et précision.',
  },
  {
    key: 'culture lusophone',
    image: cultureImg,
    accent: 'iris',
    icon: Globe2,
    shortDesc: 'Portugal, Brésil, histoire, arts et sociétés.',
  },
  {
    key: 'portugais professionnel et specialise',
    svgKind: 'pro',
    accent: 'forest',
    icon: Briefcase,
    shortDesc: 'Réunions, correspondance et métiers.',
  },
];

export function getCategoryMeta(name: string): CategoryMeta {
  const norm = normalizeName(name);
  const exact = META_LIST.find((m) => m.key === norm);
  if (exact) return exact;
  const partial = META_LIST.find((m) => norm.includes(m.key.split(' ')[0]));
  if (partial) return partial;
  return {
    key: norm,
    svgKind: 'pro',
    accent: 'forest',
    icon: Compass,
    shortDesc: 'Parcours thématique de portugais.',
  };
}

interface CategoryVisualProps {
  name: string;
  className?: string;
}

const WritingArtwork: React.FC = () => (
  <svg
    viewBox="0 0 400 300"
    className="w-full h-full object-cover"
    role="img"
    aria-label="Illustration Production écrite"
  >
    <rect width="400" height="300" fill="#F4F2EC" />
    <circle cx="320" cy="70" r="64" fill="#FDF3EC" />
    <rect x="88" y="42" width="184" height="218" rx="14" fill="#FDFCF9" stroke="#D7D3C9" strokeWidth="2" />
    <line x1="116" y1="88" x2="244" y2="88" stroke="#185138" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
    <line x1="116" y1="116" x2="228" y2="116" stroke="#A8A29E" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="116" y1="142" x2="242" y2="142" stroke="#A8A29E" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="116" y1="168" x2="196" y2="168" stroke="#A8A29E" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="116" y1="202" x2="236" y2="202" stroke="#635292" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
    <line x1="116" y1="228" x2="210" y2="228" stroke="#D6D3CB" strokeWidth="2.5" strokeLinecap="round" />
    <g transform="translate(216 142) rotate(-36)">
      <path d="M0 0 L18 -46 L36 0 L18 18 Z" fill="#D97736" />
      <rect x="11" y="-110" width="14" height="66" rx="4" fill="#185138" />
      <circle cx="18" cy="-12" r="3" fill="#FDFCF9" />
      <line x1="18" y1="-9" x2="18" y2="16" stroke="#FDFCF9" strokeWidth="1.6" />
    </g>
    <path d="M220 220 C248 228, 272 212, 294 224" fill="none" stroke="#185138" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="304" cy="226" r="4" fill="#635292" />
  </svg>
);

const ProArtwork: React.FC = () => (
  <svg
    viewBox="0 0 400 300"
    className="w-full h-full object-cover"
    role="img"
    aria-label="Illustration Portugais professionnel"
  >
    <rect width="400" height="300" fill="#F2F4F0" />
    <g opacity="0.28" stroke="#185138" strokeWidth="1">
      <line x1="40" y1="0" x2="40" y2="300" />
      <line x1="120" y1="0" x2="120" y2="300" />
      <line x1="200" y1="0" x2="200" y2="300" />
      <line x1="280" y1="0" x2="280" y2="300" />
      <line x1="360" y1="0" x2="360" y2="300" />
      <line x1="0" y1="60" x2="400" y2="60" />
      <line x1="0" y1="150" x2="400" y2="150" />
      <line x1="0" y1="240" x2="400" y2="240" />
    </g>
    <circle cx="292" cy="112" r="56" fill="#E6E1F3" opacity="0.7" />
    <rect x="86" y="104" width="228" height="142" rx="14" fill="#185138" />
    <path d="M158 104 V86 C158 76 166 68 176 68 H224 C234 68 242 76 242 86 V104" fill="none" stroke="#185138" strokeWidth="12" strokeLinecap="round" />
    <rect x="86" y="104" width="228" height="58" rx="14" fill="#236B4B" />
    <rect x="182" y="148" width="36" height="24" rx="5" fill="#D97736" />
    <path d="M116 218 L156 186 L194 202 L242 162 L284 182" fill="none" stroke="#F7F6F1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
    <circle cx="242" cy="162" r="5" fill="#D97736" />
    <circle cx="284" cy="182" r="4" fill="#9C8CC9" />
  </svg>
);

export const CategoryVisual: React.FC<CategoryVisualProps> = ({ name, className = '' }) => {
  const meta = getCategoryMeta(name);
  const [imgError, setImgError] = useState(false);
  const Icon = meta.icon;

  const fallbackBg =
    meta.accent === 'terracotta'
      ? 'from-terracotta-50 to-stone-100 dark:from-elevated-dark dark:to-surface-dark text-terracotta-600 dark:text-terracotta-400'
      : meta.accent === 'iris'
        ? 'from-iris-50 to-stone-100 dark:from-elevated-dark dark:to-surface-dark text-iris-600 dark:text-iris-400'
        : 'from-forest-50 to-stone-100 dark:from-elevated-dark dark:to-surface-dark text-forest-600 dark:text-emerald-400';

  if (meta.image && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#F4F2EC] dark:bg-elevated-dark ${className}`}>
        <img
          src={meta.image}
          alt={`Illustration ${name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  if (meta.svgKind === 'writing' && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#F4F2EC] dark:bg-elevated-dark ${className}`}>
        <WritingArtwork />
      </div>
    );
  }

  if (meta.svgKind === 'pro' && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#F2F4F0] dark:bg-elevated-dark ${className}`}>
        <ProArtwork />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${fallbackBg} flex items-center justify-center ${className}`}
    >
      <Icon className="w-10 h-10 opacity-80" />
    </div>
  );
};
